"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import ResourceCard from "@/app/resources/ResourceCard";
import ResourceLeadModal from "@/app/resources/ResourceLeadModal";
import {
  followResourceLeadAction,
  postResourceLeadAction,
  readLeadIdFromCookie,
} from "@/lib/resources-lead-client";
import ResourceMemberSwingCard from "@/app/resources/ResourceMemberSwingCard";
import {
  getResourceDefinition,
  getResourcesForHub,
  RESOURCE_SECTION_LABELS,
  type ResourceDefinition,
  type ResourceSection,
} from "@/lib/resources-shared";
import type {
  ResourceHubMemberOverride,
  ResourceHubMemberSwingCard,
} from "@/lib/resources-hub-member-shared";
import { ARTICLES_INDEX_PATH } from "@/lib/articles-shared";

type ResourcesHubProps = {
  isLoggedIn: boolean;
  memberOverrides?: Record<string, ResourceHubMemberOverride>;
  memberSwingCard?: ResourceHubMemberSwingCard | null;
};

const SECTION_ORDER: ResourceSection[] = [
  "START_HERE",
  "COACHING",
  "WORKOUT_STARTERS",
  "PROGRAMS_AND_GUIDES",
];

export default function ResourcesHub({
  isLoggedIn,
  memberOverrides = {},
  memberSwingCard = null,
}: ResourcesHubProps) {
  const [leadResource, setLeadResource] = useState<ResourceDefinition | null>(null);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const cards = getResourcesForHub();
  const bookCallResource = getResourceDefinition("book-a-call");

  const cardsBySection = useMemo(() => {
    const grouped = new Map<ResourceSection, ResourceDefinition[]>();
    for (const section of SECTION_ORDER) {
      grouped.set(section, []);
    }
    for (const resource of cards) {
      const list = grouped.get(resource.section) ?? [];
      list.push(resource);
      grouped.set(resource.section, list);
    }
    return grouped;
  }, [cards]);

  const runLeadAction = async (resource: ResourceDefinition, leadId?: string) => {
    setBusySlug(resource.slug);
    try {
      const result = await postResourceLeadAction({
        resourceSlug: resource.slug,
        ...(leadId ? { leadId } : {}),
      });
      followResourceLeadAction(result);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to continue.");
    } finally {
      setBusySlug(null);
    }
  };

  const handleAction = async (resource: ResourceDefinition) => {
    if (isLoggedIn) {
      await runLeadAction(resource);
      return;
    }

    const leadId = readLeadIdFromCookie();
    if (leadId) {
      await runLeadAction(resource, leadId);
      return;
    }

    setLeadResource(resource);
  };

  return (
    <>
      <div className="space-y-10">
        {SECTION_ORDER.map((section) => {
          const sectionCards = cardsBySection.get(section) ?? [];
          if (section !== "START_HERE" && sectionCards.length === 0) {
            return null;
          }

          return (
            <section key={section}>
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[#52B788]">
                {RESOURCE_SECTION_LABELS[section]}
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {section === "START_HERE" ? (
                  <article className="flex h-full flex-col rounded-2xl border border-[#1e2d45] bg-[#0A1628] p-5 shadow-lg shadow-black/20">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#52B788]/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#52B788]">
                        Free
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-semibold leading-snug text-white">Blog</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-300">
                      Drills, plans, and advice from Coach Broc
                    </p>
                    <Link
                      href={ARTICLES_INDEX_PATH}
                      className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#2D6A4F] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#52B788] hover:text-[#0A1628]"
                    >
                      Read the Blog
                    </Link>
                  </article>
                ) : null}

                {sectionCards.map((resource, index) => {
                  if (resource.slug === "free-swing-analysis" && memberSwingCard) {
                    return (
                      <div key={resource.slug} className="scroll-mt-24">
                        <ResourceMemberSwingCard card={memberSwingCard} />
                      </div>
                    );
                  }

                  const memberOverride = memberOverrides[resource.slug];
                  return (
                    <div
                      key={resource.slug}
                      id={
                        section === "WORKOUT_STARTERS" && index === 0
                          ? "workout-starters"
                          : undefined
                      }
                      className={`scroll-mt-24 ${busySlug === resource.slug ? "opacity-70" : ""}`}
                    >
                      <ResourceCard
                        resource={resource}
                        onAction={handleAction}
                        memberOverride={memberOverride}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {bookCallResource ? (
        <div className="mt-10 rounded-2xl border border-[#1e2d45] bg-[#0A1628] p-6 text-center shadow-lg shadow-black/20 sm:p-8">
          <p className="text-lg font-semibold text-white sm:text-xl">
            Not sure where to start? Book a call with Coach Broc
          </p>
          <p className="mt-2 text-sm text-zinc-400">
            A short conversation to figure out what fits your player.
          </p>
          <button
            type="button"
            onClick={() => void handleAction(bookCallResource)}
            disabled={busySlug === bookCallResource.slug}
            className="mt-5 inline-flex min-h-[48px] w-full max-w-md items-center justify-center rounded-full bg-[#2D6A4F] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#52B788] hover:text-[#0A1628] disabled:opacity-70 sm:w-auto"
          >
            {bookCallResource.buttonLabel}
          </button>
        </div>
      ) : null}

      {leadResource ? (
        <ResourceLeadModal resource={leadResource} onClose={() => setLeadResource(null)} />
      ) : null}
    </>
  );
}
