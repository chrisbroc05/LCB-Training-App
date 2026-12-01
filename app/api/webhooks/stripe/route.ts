import { NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { isDatabaseTier } from "@/lib/membership";
import { getStripe } from "@/lib/stripe";
import { sendCoachNewProgramPlayerPushForUser } from "@/lib/coach-push-instant";
import { getPlaybookSubmissionResetData } from "@/lib/coaching-submissions";
import { ensureProgramEnrollmentForUser } from "@/lib/program-enrollment";
import { getTwelveWeekProgramEndDate } from "@/lib/twelve-week-program";
import { markLeadAsBuyer } from "@/lib/leads-server";
import { ensureGameReadyBuyerAccount } from "@/lib/game-ready-guest-account-server";
import { isGameReadyResourceSlug } from "@/lib/game-ready-shared";
import { sendResourcePurchaseReceiptEmail } from "@/lib/resource-emails-server";
import { getResourceDefinition } from "@/lib/resources-shared";
import {
  sendPaymentFailedEmail,
  sendPlaybookPurchaseConfirmationEmail,
  sendRemoteSessionPurchaseConfirmationEmail,
} from "@/lib/notifications";
import { processStripeChargeRefund } from "@/lib/stripe-refund-server";
import { confirmParentConsentFromPayment } from "@/lib/legal-server";
import { sendTwelveWeekProgramWelcomeIfNeeded } from "@/lib/membership-welcome-email-server";
import {
  applyMembershipSubscriptionFromStripe,
  claimStripeWebhookEvent,
  handleMembershipInvoicePaymentFailed,
  recordMembershipSubscriptionInvoice,
} from "@/lib/membership-subscription-server";
import { isPhase2MembershipPriceId } from "@/lib/stripe-membership-prices-server";
import { subscriptionStatusGrantsAccess } from "@/lib/membership-subscription-shared";
import { parseMembershipLevelFromMetadata } from "@/lib/membership-subscription-shared";
import { grantExtraReviewCreditFromCheckout } from "@/lib/extra-review-server";
import { getInvoiceLinePriceId, getStripeInvoiceSubscriptionId } from "@/lib/stripe-invoice-shared";
import {
  fulfillClinicCheckoutSession,
  releaseClinicCheckoutSession,
} from "@/lib/clinics-fulfill-server";
import { CLINIC_PURCHASE_TYPE } from "@/lib/clinics-shared";

function mapPriceIdToTier(priceId?: string | null) {
  if (!priceId) {
    return null;
  }

  if (priceId === process.env.TWELVE_WEEK_PROGRAM_PRICE_ID) {
    return "TWELVE_WEEK";
  }

  if (
    priceId === process.env.STRIPE_BASIC_PRICE_ID ||
    priceId === process.env.STRIPE_BASIC_ANNUAL_PRICE_ID
  ) {
    return "BASIC";
  }

  if (
    priceId === process.env.STRIPE_MEMORABLE_PRICE_ID ||
    priceId === process.env.STRIPE_MEMORABLE_ANNUAL_PRICE_ID ||
    priceId === process.env.STRIPE_PRO_PRICE_ID ||
    priceId === process.env.STRIPE_PRO_ANNUAL_PRICE_ID
  ) {
    return "MEMORABLE";
  }

  if (
    priceId === process.env.STRIPE_ELITE_PRICE_ID ||
    priceId === process.env.STRIPE_ELITE_ANNUAL_PRICE_ID
  ) {
    return "ELITE";
  }

  return null;
}

function getSubscriptionPeriodEnd(subscription: Stripe.Subscription) {
  const itemPeriodEnds = subscription.items.data
    .map((item) => item.current_period_end)
    .filter((value): value is number => typeof value === "number");

  if (!itemPeriodEnds.length) {
    return null;
  }

  return new Date(Math.max(...itemPeriodEnds) * 1000);
}

export async function POST(request: Request) {
  const stripeSignature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripeSignature || !webhookSecret) {
    return NextResponse.json({ error: "Webhook configuration error." }, { status: 400 });
  }

  const payload = await request.text();
  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(payload, stripeSignature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  const shouldProcess = await claimStripeWebhookEvent(event.id, event.type);
  if (!shouldProcess) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (event.type === "checkout.session.completed") {
    const checkoutSession = event.data.object as Stripe.Checkout.Session;
    const purchaseTypeEarly = checkoutSession.metadata?.purchaseType?.trim();

    if (purchaseTypeEarly === CLINIC_PURCHASE_TYPE) {
      if (checkoutSession.payment_status === "paid") {
        try {
          await fulfillClinicCheckoutSession(checkoutSession);
        } catch (error) {
          console.error("Failed to fulfill clinic checkout session", error);
          return NextResponse.json({ error: "Clinic fulfill failed." }, { status: 500 });
        }
      }
      return NextResponse.json({ received: true, purchaseType: CLINIC_PURCHASE_TYPE });
    }

    const userId = checkoutSession.metadata?.userId ?? checkoutSession.client_reference_id;
    const membershipTier = checkoutSession.metadata?.membershipTier;
    const stripeCustomerId =
      typeof checkoutSession.customer === "string" ? checkoutSession.customer : null;
    const stripeSubscriptionId =
      typeof checkoutSession.subscription === "string" ? checkoutSession.subscription : null;

    if (
      checkoutSession.payment_status === "paid" &&
      userId &&
      membershipTier &&
      isDatabaseTier(membershipTier)
    ) {
      if (checkoutSession.mode === "payment" && membershipTier === "BASIC") {
        const basicBuyer = await prisma.user.findUnique({
          where: { id: userId },
          select: {
            email: true,
            name: true,
            membershipTier: true,
            membershipSubscription: {
              select: {
                status: true,
                currentPeriodEnd: true,
                pastDueGraceEndsAt: true,
              },
            },
          },
        });

        const now = new Date();
        const keepPhase2Subscription = Boolean(
          basicBuyer?.membershipSubscription &&
            subscriptionStatusGrantsAccess(basicBuyer.membershipSubscription.status, {
              now,
              currentPeriodEnd: basicBuyer.membershipSubscription.currentPeriodEnd,
              pastDueGraceEndsAt: basicBuyer.membershipSubscription.pastDueGraceEndsAt,
            }),
        );

        const playbookPurchaseData = {
          membershipTier: "BASIC" as const,
          pendingCheckoutTier: null,
          ...(basicBuyer?.membershipTier === "BASIC" ? {} : getPlaybookSubmissionResetData()),
        };

        if (keepPhase2Subscription) {
          await prisma.user.updateMany({
            where: { id: userId },
            data: {
              ...playbookPurchaseData,
              stripeCustomerId: stripeCustomerId ?? undefined,
            },
          });
        } else {
          await prisma.user.updateMany({
            where: { id: userId },
            data: {
              ...playbookPurchaseData,
              subscriptionStatus: "NONE",
              stripeCustomerId,
              stripeSubscriptionId: null,
              stripePriceId: process.env.STRIPE_BASIC_PRICE_ID ?? null,
              subscriptionCurrentPeriodEnd: null,
              subscriptionCancelAtPeriodEnd: false,
            },
          });
        }

        if (basicBuyer?.email && basicBuyer.membershipTier !== "BASIC") {
          const firstName = basicBuyer.name?.trim().split(/\s+/)[0] || "there";
          try {
            await sendPlaybookPurchaseConfirmationEmail({
              userId,
              toEmail: basicBuyer.email,
              firstName,
            });
          } catch (error) {
            console.error("Failed to send Playbook purchase confirmation email", error);
          }
        }
        await confirmParentConsentFromPayment(userId);
      } else if (checkoutSession.mode === "payment" && membershipTier === "TWELVE_WEEK") {
        const startedAt = new Date();
        const existingUser = await prisma.user.findUnique({
          where: { id: userId },
          select: { membershipTier: true },
        });
        const isNewTwelveWeekPurchase = existingUser?.membershipTier !== "TWELVE_WEEK";
        const tierBeforeProgram =
          existingUser?.membershipTier &&
          existingUser.membershipTier !== "TWELVE_WEEK"
            ? existingUser.membershipTier
            : null;

        await prisma.user.updateMany({
          where: { id: userId },
          data: {
            membershipTier: "TWELVE_WEEK",
            membershipTierBeforeProgram: tierBeforeProgram,
            pendingCheckoutTier: null,
            subscriptionStatus: "NONE",
            stripeCustomerId,
            stripeSubscriptionId: null,
            stripePriceId: process.env.TWELVE_WEEK_PROGRAM_PRICE_ID ?? null,
            subscriptionCurrentPeriodEnd: null,
            subscriptionCancelAtPeriodEnd: false,
            twelveWeekProgramStartedAt: startedAt,
            twelveWeekProgramEndsAt: getTwelveWeekProgramEndDate(startedAt),
          },
        });
        await ensureProgramEnrollmentForUser(userId);
        if (isNewTwelveWeekPurchase) {
          try {
            await sendTwelveWeekProgramWelcomeIfNeeded({ userId });
          } catch (error) {
            console.error("Failed to send 12-Week program welcome email", error);
          }
        }
        void sendCoachNewProgramPlayerPushForUser(userId);
        await confirmParentConsentFromPayment(userId);
      } else if (checkoutSession.mode === "subscription") {
        const checkoutKind = checkoutSession.metadata?.checkoutKind;
        const membershipLevel = parseMembershipLevelFromMetadata(
          checkoutSession.metadata?.membershipLevel,
        );
        if (checkoutKind === "membership_level" && membershipLevel && userId) {
          await prisma.user.updateMany({
            where: { id: userId },
            data: {
              pendingCheckoutLevel: null,
              stripeCustomerId,
            },
          });
          if (stripeSubscriptionId) {
            const stripeSubscription = await getStripe().subscriptions.retrieve(stripeSubscriptionId);
            await applyMembershipSubscriptionFromStripe({
              userId,
              subscription: stripeSubscription,
              organizationId: checkoutSession.metadata?.organizationId ?? null,
              orgJoinedAtSnapshot: checkoutSession.metadata?.orgJoinedAt
                ? new Date(checkoutSession.metadata.orgJoinedAt)
                : null,
            });
          }
          await confirmParentConsentFromPayment(userId);
        } else {
          await prisma.user.updateMany({
            where: { id: userId },
            data: {
              membershipTier,
              pendingCheckoutTier: null,
              subscriptionStatus: "ACTIVE",
              stripeCustomerId,
              stripeSubscriptionId,
              subscriptionCancelAtPeriodEnd: false,
            },
          });
        }
      }
    }

    if (checkoutSession.payment_status === "paid") {
      const purchaseType = checkoutSession.metadata?.purchaseType;
      const resourceSlug = checkoutSession.metadata?.resourceSlug;
      const metadataUserId = checkoutSession.metadata?.userId?.trim() || null;
      const metadataLeadId = checkoutSession.metadata?.leadId?.trim() || null;
      const buyerEmail =
        checkoutSession.customer_details?.email?.toLowerCase() ??
        checkoutSession.customer_email?.toLowerCase() ??
        checkoutSession.metadata?.email?.toLowerCase() ??
        null;

      if (
        checkoutSession.metadata?.checkoutKind === "extra_review" &&
        metadataUserId &&
        checkoutSession.id
      ) {
        try {
          await grantExtraReviewCreditFromCheckout({
            userId: metadataUserId,
            stripeCheckoutSessionId: checkoutSession.id,
          });
        } catch (error) {
          console.error("Failed to grant extra review credit", error);
        }
      }

      if (purchaseType === "resource" && resourceSlug && checkoutSession.id) {
        const resource = getResourceDefinition(resourceSlug);
        if (resource?.type === "PAID_DOWNLOAD") {
          const existing = await prisma.resourcePurchase.findUnique({
            where: { stripeSessionId: checkoutSession.id },
            select: { id: true },
          });
          if (!existing) {
            const amountCents = checkoutSession.amount_total ?? null;
            let linkedUserId: string | null = null;
            if (metadataUserId) {
              const user = await prisma.user.findUnique({
                where: { id: metadataUserId },
                select: { id: true },
              });
              linkedUserId = user?.id ?? null;
            }
            let setPasswordUrl: string | null = null;
            if (
              buyerEmail &&
              isGameReadyResourceSlug(resourceSlug) &&
              !linkedUserId
            ) {
              const lead = metadataLeadId
                ? await prisma.lead.findUnique({
                    where: { id: metadataLeadId },
                    select: { firstName: true },
                  })
                : null;
              const guestFirstName = lead?.firstName?.trim() || "there";
              try {
                const account = await ensureGameReadyBuyerAccount({
                  buyerEmail,
                  firstName: guestFirstName,
                });
                linkedUserId = account.userId;
                setPasswordUrl = account.setPasswordUrl;
              } catch (error) {
                console.error("Failed to provision Game-Ready guest account", error);
              }
            }

            const purchase = await prisma.resourcePurchase.create({
              data: {
                email: buyerEmail ?? "",
                userId: linkedUserId,
                resourceSlug,
                stripeSessionId: checkoutSession.id,
                amountCents,
              },
            });

            if (buyerEmail) {
              await markLeadAsBuyer(buyerEmail);
              const user = linkedUserId
                ? await prisma.user.findUnique({
                    where: { id: linkedUserId },
                    select: { name: true },
                  })
                : null;
              const lead = metadataLeadId
                ? await prisma.lead.findUnique({
                    where: { id: metadataLeadId },
                    select: { firstName: true },
                  })
                : null;
              const firstName =
                lead?.firstName?.trim() ||
                user?.name?.trim().split(/\s+/)[0] ||
                "there";
              try {
                await sendResourcePurchaseReceiptEmail({
                  toEmail: buyerEmail,
                  firstName,
                  resourceSlug,
                  purchaseId: purchase.id,
                  setPasswordUrl,
                });
              } catch (error) {
                console.error("Failed to send resource purchase receipt email", error);
              }
            }
          }
        }
      }

      if (purchaseType === "remote_session" && checkoutSession.id) {
        const existing = await prisma.remoteSessionPurchase.findUnique({
          where: { stripeSessionId: checkoutSession.id },
          select: { id: true },
        });
        if (!existing) {
          let remoteUserId: string | null = null;
          if (metadataUserId) {
            const user = await prisma.user.findUnique({
              where: { id: metadataUserId },
              select: { id: true },
            });
            remoteUserId = user?.id ?? null;
          }
          await prisma.remoteSessionPurchase.create({
            data: {
              email: buyerEmail ?? "",
              userId: remoteUserId,
              stripeSessionId: checkoutSession.id,
              amountCents: checkoutSession.amount_total ?? null,
            },
          });

          if (buyerEmail) {
            const user = remoteUserId
              ? await prisma.user.findUnique({
                  where: { id: remoteUserId },
                  select: { name: true },
                })
              : null;
            const lead = metadataLeadId
              ? await prisma.lead.findUnique({
                  where: { id: metadataLeadId },
                  select: { firstName: true },
                })
              : null;
            const firstName =
              lead?.firstName?.trim() ||
              user?.name?.trim().split(/\s+/)[0] ||
              "there";
            try {
              await sendRemoteSessionPurchaseConfirmationEmail({
                toEmail: buyerEmail,
                firstName,
              });
            } catch (error) {
              console.error("Failed to send remote session confirmation email", error);
            }
          }
        }
      }
    }
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const subscription = event.data.object as Stripe.Subscription;
    const stripeCustomerId =
      typeof subscription.customer === "string" ? subscription.customer : undefined;
    const stripeSubscriptionId = subscription.id;
    const stripePriceId = subscription.items.data[0]?.price.id;
    if (isPhase2MembershipPriceId(stripePriceId)) {
      const userIdMeta = subscription.metadata?.userId?.trim();
      let userId = userIdMeta || null;
      if (!userId) {
        const linked = await prisma.user.findFirst({
          where: {
            OR: [
              { stripeSubscriptionId: subscription.id },
              ...(stripeCustomerId ? [{ stripeCustomerId }] : []),
            ],
          },
          select: { id: true },
        });
        userId = linked?.id ?? null;
      }
      if (userId) {
        await applyMembershipSubscriptionFromStripe({
          userId,
          subscription,
          forceDeleted: event.type === "customer.subscription.deleted",
        });
      }
      return NextResponse.json({ received: true });
    }

    const mappedTier = mapPriceIdToTier(stripePriceId);
    const currentPeriodEnd = getSubscriptionPeriodEnd(subscription);
    const cancelAtPeriodEnd = subscription.cancel_at_period_end;
    const status =
      event.type === "customer.subscription.deleted" || subscription.status === "canceled"
        ? "CANCELED"
        : cancelAtPeriodEnd
          ? "CANCEL_AT_PERIOD_END"
          : "ACTIVE";

    const data: {
      stripeCustomerId?: string;
      stripeSubscriptionId: string | null;
      stripePriceId?: string | null;
      subscriptionCurrentPeriodEnd: Date | null;
      subscriptionCancelAtPeriodEnd: boolean;
      subscriptionStatus: "ACTIVE" | "CANCEL_AT_PERIOD_END" | "CANCELED" | "NONE";
      membershipTier?: "BASIC" | "TWELVE_WEEK" | "MEMORABLE" | "ELITE";
    } = {
      stripeSubscriptionId,
      subscriptionCurrentPeriodEnd: currentPeriodEnd,
      subscriptionCancelAtPeriodEnd: cancelAtPeriodEnd,
      subscriptionStatus: status,
    };

    if (stripeCustomerId) {
      data.stripeCustomerId = stripeCustomerId;
    }

    if (stripePriceId) {
      data.stripePriceId = stripePriceId;
    }

    if (mappedTier && mappedTier !== "TWELVE_WEEK" && status !== "CANCELED") {
      data.membershipTier = mappedTier;
    }

    if (status === "CANCELED") {
      data.membershipTier = "BASIC";
      data.subscriptionStatus = "NONE";
      data.stripeSubscriptionId = null;
      data.subscriptionCurrentPeriodEnd = null;
      data.subscriptionCancelAtPeriodEnd = false;
      data.stripePriceId = null;
    }

    await prisma.user.updateMany({
      where: {
        OR: [
          { stripeSubscriptionId },
          ...(stripeCustomerId ? [{ stripeCustomerId }] : []),
        ],
      },
      data,
    });
  }

  if (event.type === "checkout.session.expired") {
    const checkoutSession = event.data.object as Stripe.Checkout.Session;
    const purchaseType = checkoutSession.metadata?.purchaseType?.trim();
    if (purchaseType === CLINIC_PURCHASE_TYPE) {
      try {
        await releaseClinicCheckoutSession(checkoutSession);
      } catch (error) {
        console.error("Failed to release expired clinic checkout session", error);
      }
    }
  }

  if (event.type === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;

    try {
      await processStripeChargeRefund(charge);
    } catch (error) {
      console.error("Failed to process Stripe charge refund", error);
    }
  }

  if (event.type === "invoice.paid") {
    const invoice = event.data.object as Stripe.Invoice;
    const stripeSubscriptionId = getStripeInvoiceSubscriptionId(invoice);
    const linePriceId = getInvoiceLinePriceId(invoice.lines?.data[0]);
    if (isPhase2MembershipPriceId(linePriceId) || stripeSubscriptionId) {
      await recordMembershipSubscriptionInvoice({ invoice, subscriptionId: stripeSubscriptionId });
      const { runPendingCommissionFeeResolution } = await import(
        "@/lib/membership-payment-stripe-fee-server"
      );
      await runPendingCommissionFeeResolution({ limit: 10 });
      if (stripeSubscriptionId) {
        const subRow = await prisma.membershipSubscription.findFirst({
          where: { stripeSubscriptionId },
        });
        if (subRow) {
          const stripeSubscription = await getStripe().subscriptions.retrieve(stripeSubscriptionId);
          await applyMembershipSubscriptionFromStripe({
            userId: subRow.userId,
            subscription: stripeSubscription,
          });
        }
      }
    }
  }

  if (event.type === "invoice.payment_failed") {
    const invoice = event.data.object as Stripe.Invoice;
    const stripeCustomerId = typeof invoice.customer === "string" ? invoice.customer : null;
    const stripeSubscriptionId =
      typeof (invoice as { subscription?: unknown }).subscription === "string"
        ? ((invoice as { subscription?: string }).subscription ?? null)
        : null;

    const linePriceId = getInvoiceLinePriceId(invoice.lines?.data[0]);
    if (isPhase2MembershipPriceId(linePriceId) && stripeSubscriptionId) {
      await handleMembershipInvoicePaymentFailed({ invoice, subscriptionId: stripeSubscriptionId });
    }

    if (stripeCustomerId || stripeSubscriptionId) {
      const user = await prisma.user.findFirst({
        where: {
          OR: [
            ...(stripeCustomerId ? [{ stripeCustomerId }] : []),
            ...(stripeSubscriptionId ? [{ stripeSubscriptionId }] : []),
          ],
        },
        select: {
          email: true,
          name: true,
        },
      });

      if (user?.email) {
        try {
          await sendPaymentFailedEmail({
            toEmail: user.email,
            displayName: user.name ?? user.email,
            amountDueCents: invoice.amount_due,
            currency: invoice.currency,
            invoiceUrl: invoice.hosted_invoice_url,
          });
        } catch (error) {
          console.error("Failed to send payment failed email", error);
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
