"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import GameReadyVimeoEmbed from "@/app/game-ready/GameReadyVimeoEmbed";
import {
  countGameReadyDaysDone,
  emptyGameReadyProgress,
  normalizeGameReadyDaysDone,
  type GameReadyProgressState,
} from "@/lib/game-ready-progress-shared";
import {
  GAME_READY_BRAND,
  GAME_READY_NAV_CHIPS,
  GAME_READY_SECTIONS,
  GAME_READY_TITLE,
  GAME_READY_VIDEO_TITLES,
} from "@/lib/game-ready-shared";

type GameReadyGuidePageClientProps = {
  accessToken: string;
  initialProgress: GameReadyProgressState;
  canSaveProgress: boolean;
  swingCtaHref: string;
  isLoggedIn: boolean;
};

function buildGameReadyDownloadHref(accessToken: string, download: boolean) {
  const params = new URLSearchParams();
  params.set("token", accessToken);
  if (download) {
    params.set("download", "1");
  } else {
    params.set("inline", "1");
  }
  return `/api/game-ready/download?${params.toString()}`;
}

function Signature() {
  return (
    <div className="mt-6">
      <p className="text-sm font-semibold italic text-zinc-200">Work Hard. Be Memorable.</p>
      <p className="mt-1 text-sm text-zinc-400">Coach Broc</p>
    </div>
  );
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mt-4 rounded-xl border border-[#1e2d45] bg-[#6DA614]/10 px-4 py-3 text-sm leading-relaxed text-zinc-200"
      style={{ borderLeftWidth: 4, borderLeftColor: GAME_READY_BRAND.green }}
    >
      {children}
    </div>
  );
}

function SectionShell({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-10 scroll-mt-28">
      <div className="flex items-start gap-3">
        <span
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
          style={{ backgroundColor: GAME_READY_BRAND.royal }}
        >
          {number}
        </span>
        <h2 className="text-xl font-semibold leading-tight text-white">{title}</h2>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ProgressField({
  label,
  value,
  canSave,
  onChange,
  onBlurSave,
}: {
  label: string;
  value: string;
  canSave: boolean;
  onChange: (value: string) => void;
  onBlurSave: () => void;
}) {
  return (
    <label className="mt-4 block">
      <span className="text-sm font-semibold text-zinc-200">{label}</span>
      <input
        type="text"
        value={value}
        readOnly={!canSave}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlurSave}
        placeholder={canSave ? "Type here" : "Log in to save"}
        className="mt-2 w-full rounded-xl border border-[#2b3650] bg-[#0b1324] px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-[#6DA614] disabled:opacity-80"
      />
      {!canSave ? (
        <span className="mt-1 block text-xs text-zinc-500">Log in to save your progress</span>
      ) : null}
    </label>
  );
}

const COUNT_CARD_STYLES: Array<{ accent: string; label: string }> = [
  { accent: GAME_READY_BRAND.green, label: "Be ready" },
  { accent: GAME_READY_BRAND.green, label: "Hunt" },
  { accent: GAME_READY_BRAND.royal, label: "Stay aggressive" },
  { accent: GAME_READY_BRAND.amber, label: "Compete" },
  { accent: GAME_READY_BRAND.red, label: "Two strikes" },
];

export default function GameReadyGuidePageClient({
  accessToken,
  initialProgress,
  canSaveProgress,
  swingCtaHref,
  isLoggedIn,
}: GameReadyGuidePageClientProps) {
  const openHref = buildGameReadyDownloadHref(accessToken, false);
  const downloadHref = buildGameReadyDownloadHref(accessToken, true);
  const [progress, setProgress] = useState<GameReadyProgressState>(
    initialProgress ?? emptyGameReadyProgress(),
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const daysDoneCount = useMemo(() => countGameReadyDaysDone(progress.daysDone), [progress.daysDone]);

  useEffect(() => {
    setProgress({
      pickYourWord: initialProgress.pickYourWord,
      bestPitch: initialProgress.bestPitch,
      daysDone: normalizeGameReadyDaysDone(initialProgress.daysDone),
    });
  }, [initialProgress]);

  const saveProgress = async (patch: Partial<GameReadyProgressState>) => {
    if (!canSaveProgress) {
      return;
    }
    setSaveError(null);
    try {
      const response = await fetch("/api/game-ready/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        progress?: GameReadyProgressState;
      };
      if (!response.ok || !data.progress) {
        throw new Error(data.error ?? "Unable to save.");
      }
      setProgress({
        pickYourWord: data.progress.pickYourWord,
        bestPitch: data.progress.bestPitch,
        daysDone: normalizeGameReadyDaysDone(data.progress.daysDone),
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save.");
    }
  };

  const toggleDay = async (index: number) => {
    if (!canSaveProgress) {
      return;
    }
    const next = normalizeGameReadyDaysDone(progress.daysDone);
    next[index] = !next[index];
    setProgress((prev) => ({ ...prev, daysDone: next }));
    await saveProgress({ daysDone: next });
  };

  const startHere = GAME_READY_SECTIONS.find((s) => s.id === "start-here");
  const why = GAME_READY_SECTIONS.find((s) => s.id === "why-it-happens");
  const reset = GAME_READY_SECTIONS.find((s) => s.id === "reset");
  const countPlan = GAME_READY_SECTIONS.find((s) => s.id === "at-bat-plan");
  const onDeck = GAME_READY_SECTIONS.find((s) => s.id === "on-deck");
  const sevenDay = GAME_READY_SECTIONS.find((s) => s.id === "seven-day");
  const after = GAME_READY_SECTIONS.find((s) => s.id === "after-at-bat");
  const whatsNext = GAME_READY_SECTIONS.find((s) => s.id === "whats-next");

  const whatsInside =
    startHere?.blocks.find((b) => b.type === "bullets")?.type === "bullets"
      ? startHere.blocks.find((b) => b.type === "bullets")
      : null;
  const insideItems = whatsInside && whatsInside.type === "bullets" ? whatsInside.items : [];

  const whyBullets =
    why?.blocks.find((b) => b.type === "bullets" && b.items[0]?.includes("One pitch"))?.type ===
    "bullets"
      ? (why.blocks.find((b) => b.type === "bullets") as { type: "bullets"; items: string[] }).items
      : [];
  const whyFixes =
    why?.blocks.find((b) => b.type === "numbered")?.type === "numbered"
      ? (why.blocks.find((b) => b.type === "numbered") as { type: "numbered"; items: string[] }).items
      : [];

  const countRows =
    countPlan?.blocks.find((b) => b.type === "table")?.type === "table"
      ? (countPlan.blocks.find((b) => b.type === "table") as {
          type: "table";
          table: { rows: string[][] };
        }).table.rows
      : [];

  const onDeckSteps =
    onDeck?.blocks.find((b) => b.type === "numbered")?.type === "numbered"
      ? (onDeck.blocks.find((b) => b.type === "numbered") as { type: "numbered"; items: string[] })
          .items
      : [];

  const sevenDayRows =
    sevenDay?.blocks.find((b) => b.type === "table")?.type === "table"
      ? (sevenDay.blocks.find((b) => b.type === "table") as {
          type: "table";
          table: { rows: string[][] };
        }).table.rows
      : [];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:pt-10">
      <header
        className="overflow-hidden rounded-3xl border border-[#18243a] px-5 py-6 sm:px-8 sm:py-8"
        style={{ backgroundColor: GAME_READY_BRAND.navy }}
      >
        <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: GAME_READY_BRAND.green }}>
          Game-Ready Hitter
        </p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight text-white sm:text-4xl">
          {GAME_READY_TITLE.split(": ")[0]}
        </h1>
        <p className="mt-2 text-base text-zinc-300">The At-Bat Plan</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={openHref}
            className="inline-flex min-h-[48px] items-center rounded-full px-5 py-3 text-sm font-semibold text-white"
            style={{ backgroundColor: GAME_READY_BRAND.green }}
          >
            Open PDF
          </Link>
          <Link
            href={downloadHref}
            className="inline-flex min-h-[48px] items-center rounded-full border border-[#2b3650] px-5 py-3 text-sm font-semibold text-zinc-100 hover:border-[#6DA614]"
          >
            Download PDF
          </Link>
        </div>
      </header>

      <nav className="sticky top-0 z-20 -mx-4 mt-4 border-b border-[#18243a] bg-[#070d18]/95 px-4 py-3 backdrop-blur">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {GAME_READY_NAV_CHIPS.map((chip) => (
            <a
              key={chip.id}
              href={`#${chip.id}`}
              className="shrink-0 rounded-full border border-[#2b3650] bg-[#0b1324] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-[#6DA614]"
            >
              {chip.label}
            </a>
          ))}
        </div>
      </nav>

      {!isLoggedIn ? (
        <p className="mt-4 rounded-xl border border-[#2b3650] bg-[#0b1324] px-4 py-3 text-sm text-zinc-300">
          Log in to save your progress.{" "}
          <Link href="/auth" className="font-semibold underline" style={{ color: GAME_READY_BRAND.green }}>
            Log in
          </Link>
        </p>
      ) : null}
      {saveError ? <p className="mt-3 text-sm text-red-300">{saveError}</p> : null}

      <SectionShell id="start-here" number={1} title="Start here">
        <p className="text-sm leading-relaxed text-zinc-300">
          You rake in the cage. Then the game starts and it all goes away. If that&apos;s you, this plan is for
          you.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          I see it every season, in baseball and softball, from 10U all the way to varsity. It&apos;s almost
          never the swing. It&apos;s what happens in your head once the game is real. The good news: that&apos;s
          a skill, and you can train it just like your swing.
        </p>
        <p className="mt-5 text-sm font-semibold text-white">What&apos;s inside:</p>
        <ul className="mt-3 space-y-2">
          {insideItems.map((item) => (
            <li key={item} className="flex gap-2 text-sm text-zinc-300">
              <span style={{ color: GAME_READY_BRAND.green }}>{"\u2713"}</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          How to use it: read it once, all the way through. Then do the 7-day plan, one day at a time. Bring
          the reset and your at-bat plan into your next game. Fill out the journal after every game.
        </p>
        <Signature />
      </SectionShell>

      <SectionShell id="why-it-happens" number={2} title="Why it happens">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#1e2d45] bg-[#0b1324] p-4" style={{ borderTopColor: GAME_READY_BRAND.green, borderTopWidth: 3 }}>
            <p className="text-sm font-semibold text-white">In the cage</p>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              In the cage, you&apos;re relaxed. Nobody&apos;s watching. The pitches come in the same speed and
              the same spot. If you miss one, another one is coming in two seconds.
            </p>
          </div>
          <div className="rounded-2xl border border-[#1e2d45] bg-[#0b1324] p-4" style={{ borderTopColor: GAME_READY_BRAND.red, borderTopWidth: 3 }}>
            <p className="text-sm font-semibold text-white">In a game</p>
            <ul className="mt-2 space-y-2 text-sm text-zinc-300">
              {whyBullets.map((item) => (
                <li key={item} className="flex gap-2">
                  <span style={{ color: GAME_READY_BRAND.green }}>{"\u2713"}</span>
                  <span>{item.replace(/\*\*/g, "")}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          A loud mind does two things. It makes you tight, so your swing gets long and slow. And it makes you
          late to decide, so you take good pitches and chase bad ones.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          So the fix isn&apos;t another hundred swings in the cage. It&apos;s three things:
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-zinc-300">
          {whyFixes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </SectionShell>

      <SectionShell id="reset" number={3} title="The 30-second reset">
        <p className="text-sm leading-relaxed text-zinc-300">
          Use this in the on-deck circle, before you step in, or any time your mind starts racing. It takes 30
          seconds.
        </p>
        <div className="mt-4 grid gap-3">
          {[
            {
              n: "1",
              title: "Breathe",
              body: "In through your nose for 4 seconds. Out through your mouth for 6 seconds. Do it twice. The long breath out is what slows your heart rate down.",
              badge: "In 4 / Out 6",
            },
            {
              n: "2",
              title: "See it",
              body: "Picture one pitch, right down the middle, and see yourself driving it hard up the middle. Just one pitch. Make it clear.",
            },
            {
              n: "3",
              title: "One word",
              body: 'Pick one word and say it to yourself as you step in. "Easy." "Attack." "Drive." Whatever works for you. One word, not a list of swing thoughts.',
            },
          ].map((step) => (
            <div key={step.n} className="rounded-2xl border border-[#1e2d45] bg-[#0b1324] p-4">
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full text-lg font-bold text-white"
                  style={{ backgroundColor: GAME_READY_BRAND.royal }}
                >
                  {step.n}
                </span>
                <div>
                  <p className="text-base font-semibold text-white">{step.title}</p>
                  {step.badge ? (
                    <p className="text-xs font-semibold" style={{ color: GAME_READY_BRAND.green }}>
                      {step.badge}
                    </p>
                  ) : null}
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-zinc-300">{step.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          That&apos;s it. Now you&apos;re not thinking. You&apos;re hitting.
        </p>
        <Callout>
          Practice it before you need it. Do the reset before every round in the cage this week, so it&apos;s
          automatic by your next game.
        </Callout>
        <ProgressField
          label="Pick your word now:"
          value={progress.pickYourWord}
          canSave={canSaveProgress}
          onChange={(value) => setProgress((prev) => ({ ...prev, pickYourWord: value }))}
          onBlurSave={() => void saveProgress({ pickYourWord: progress.pickYourWord })}
        />
      </SectionShell>

      <SectionShell id="at-bat-plan" number={4} title="Your at-bat plan by count">
        <p className="text-sm leading-relaxed text-zinc-300">
          Most hitters who struggle in games are deciding too late. They walk up hoping for a good pitch instead
          of knowing what they&apos;re looking for. Decide before the pitch, not during it.
        </p>
        <div className="mt-4 space-y-3">
          {countRows.map((row, index) => {
            const style = COUNT_CARD_STYLES[index] ?? COUNT_CARD_STYLES[0];
            return (
              <div
                key={row[0]}
                className="rounded-2xl border border-[#1e2d45] bg-[#0b1324] p-4"
                style={{ borderLeftWidth: 4, borderLeftColor: style.accent }}
              >
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: style.accent }}>
                  {style.label}
                </p>
                <p className="mt-1 text-sm font-semibold text-white">{row[0]}</p>
                <p className="mt-1 text-sm text-zinc-200">{row[1]}</p>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">{row[2]}</p>
              </div>
            );
          })}
        </div>
        <Callout>Two-strike rule: anything close, you swing. Don&apos;t let the umpire decide your at-bat.</Callout>
        <div className="mt-5 space-y-4">
          {GAME_READY_VIDEO_TITLES.map((videoTitle) => (
            <div key={videoTitle} className="rounded-2xl border border-[#18243a] bg-[#0b1324] p-4">
              <h3 className="text-base font-semibold text-white">{videoTitle}</h3>
              <div className="mt-3">
                <GameReadyVimeoEmbed videoTitle={videoTitle} />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          Find your pitch. Know where you hit the ball hardest (up, middle, in, or away). That&apos;s what you
          hunt when you&apos;re ahead.
        </p>
        <ProgressField
          label="My best pitch to hit is:"
          value={progress.bestPitch}
          canSave={canSaveProgress}
          onChange={(value) => setProgress((prev) => ({ ...prev, bestPitch: value }))}
          onBlurSave={() => void saveProgress({ bestPitch: progress.bestPitch })}
        />
      </SectionShell>

      <SectionShell id="on-deck" number={5} title="Your on-deck routine">
        <p className="text-sm leading-relaxed text-zinc-300">
          The on-deck circle is where your at-bat starts. Use it, don&apos;t just stand there.
        </p>
        <ol className="relative mt-5 space-y-4 border-l border-[#2b3650] pl-5">
          {onDeckSteps.map((step, index) => {
            const [lead, ...rest] = step.split(". ");
            const title = lead;
            const body = rest.join(". ");
            return (
              <li key={step} className="relative">
                <span
                  className="absolute -left-[1.55rem] top-0 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: GAME_READY_BRAND.royal }}
                >
                  {index + 1}
                </span>
                <p className="text-sm font-semibold text-white">{title}.</p>
                {body ? <p className="mt-1 text-sm leading-relaxed text-zinc-300">{body}</p> : null}
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          Same routine every at-bat. When everything else feels different in a game, your routine feels the same.
        </p>
      </SectionShell>

      <SectionShell id="seven-day" number={6} title="The 7-day plan: make practice feel like a game">
        <p className="text-sm leading-relaxed text-zinc-300">
          One focus a day, about 20 to 30 minutes. Do the 30-second reset before every round. Anyone tossing
          stays behind a screen.
        </p>
        <div className="mt-4 rounded-2xl border border-[#1e2d45] bg-[#0b1324] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-white">
              {daysDoneCount} of 7 days done
            </p>
            {!canSaveProgress ? (
              <p className="text-xs text-zinc-500">Log in to save your progress</p>
            ) : null}
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#18243a]">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${(daysDoneCount / 7) * 100}%`,
                backgroundColor: GAME_READY_BRAND.green,
              }}
            />
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {sevenDayRows.map((row, index) => {
            const done = Boolean(progress.daysDone[index]);
            return (
              <div key={row[0]} className="rounded-2xl border border-[#1e2d45] bg-[#0b1324] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide" style={{ color: GAME_READY_BRAND.green }}>
                      Day {row[0]}
                    </p>
                    <p className="mt-1 text-base font-semibold text-white">{row[1]}</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-zinc-200">
                    <input
                      type="checkbox"
                      checked={done}
                      disabled={!canSaveProgress}
                      onChange={() => void toggleDay(index)}
                      className="h-4 w-4 accent-[#6DA614]"
                    />
                    Done
                  </label>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">{row[2]}</p>
                <p className="mt-2 text-xs text-zinc-400">What you&apos;re training: {row[3]}</p>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          Use the two videos from the at-bat plan section on Day 3 (&quot;Approach by count&quot;) and Day 4
          (&quot;The mental side to hitting with two strikes&quot;).
        </p>
        <Callout>After day 7, keep one of these in every practice. Day 3 and Day 4 are the two I&apos;d never skip.</Callout>
      </SectionShell>

      <SectionShell id="after-at-bat" number={7} title="After the at-bat">
        <p className="text-sm leading-relaxed text-zinc-300">
          What you do after an at-bat decides how you feel walking up for the next one.
        </p>
        <blockquote
          className="mt-5 rounded-2xl border border-[#1e2d45] bg-[#0b1324] px-5 py-4 text-lg font-semibold leading-snug text-white"
          style={{ borderLeftWidth: 4, borderLeftColor: GAME_READY_BRAND.royal }}
        >
          Did I have a plan, and did I stick to it?
        </blockquote>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          The 10-second flush. Walking back to the dugout, ask yourself that one question. If yes, that was a
          good at-bat, even if you made an out. Then let it go. Wipe it off, take a breath, and move on.
        </p>
        <Callout>
          Judge the at-bat, not the result. A hard line drive caught is a win. A bloop single on a bad swing is
          not. Hitters who only judge results ride the roller coaster. Hitters who judge their plan get better.
        </Callout>
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#1e2d45] bg-[#0b1324] p-4">
          <p className="flex-1 text-sm text-zinc-300">
            Your printable at-bat journal is on the last page of the PDF.
          </p>
          <Link
            href={downloadHref}
            className="inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: GAME_READY_BRAND.green }}
          >
            Download PDF
          </Link>
        </div>
      </SectionShell>

      <section id="whats-next" className="mt-10 scroll-mt-28">
        <div
          className="rounded-3xl border border-[#18243a] px-5 py-6 sm:px-8"
          style={{ backgroundColor: GAME_READY_BRAND.navy }}
        >
          <h2 className="text-xl font-semibold text-white">What&apos;s next</h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-300">
            This plan gives you the tools. The next step is knowing what to fix in your own swing and having
            someone in your corner every week.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link
              href={swingCtaHref}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full px-5 py-3 text-sm font-semibold text-white"
              style={{ backgroundColor: GAME_READY_BRAND.green }}
            >
              Send me a game at-bat
            </Link>
            <Link
              href="/program"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#2b3650] px-5 py-3 text-sm font-semibold text-zinc-100 hover:border-[#6DA614]"
            >
              See the 12-Week Program
            </Link>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-zinc-400">
            Want a plan built just for you? In my 12-Week Coaching Program, you get a daily plan in the app, a
            weekly video breakdown from me, and direct messaging with me all 12 weeks.
          </p>
          <Signature />
        </div>
      </section>
    </div>
  );
}
