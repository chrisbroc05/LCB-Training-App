"use client";

import Link from "next/link";
import GameReadyVimeoEmbed from "@/app/game-ready/GameReadyVimeoEmbed";
import {
  GAME_READY_JOURNAL,
  GAME_READY_PATH,
  GAME_READY_SECTIONS,
  GAME_READY_TITLE,
  type GameReadyBlock,
  type GameReadySection,
  type GameReadyTable,
} from "@/lib/game-ready-shared";

type GameReadyGuidePageClientProps = {
  accessToken: string;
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

function SectionTable({ table }: { table: GameReadyTable }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-[#243049]">
      <table className="min-w-full text-left text-sm text-zinc-300">
        <thead className="bg-[#0d1c31] text-xs uppercase tracking-wide text-[#52B788]">
          <tr>
            {table.headers.map((header) => (
              <th key={header} className="px-3 py-2 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.join("|")} className="border-t border-[#243049]">
              {row.map((cell, index) => (
                <td key={`${row[0]}-${index}`} className="px-3 py-2 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BlockView({ block }: { block: GameReadyBlock }) {
  if (block.type === "paragraph") {
    return <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-zinc-300">{block.text}</p>;
  }
  if (block.type === "bullets") {
    return (
      <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-zinc-300">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  if (block.type === "numbered") {
    return (
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-zinc-300">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
    );
  }
  if (block.type === "table") {
    return <SectionTable table={block.table} />;
  }
  if (block.type === "fillIn") {
    return <p className="mt-4 text-sm italic text-zinc-400">{block.text}</p>;
  }
  return (
    <>
      {block.titles.map((videoTitle) => (
        <div key={videoTitle} className="mt-6 rounded-2xl border border-[#18243a] bg-[#0b1324]/80 p-4 sm:p-5">
          <h3 className="text-base font-semibold text-white">{videoTitle}</h3>
          <div className="mt-4">
            <GameReadyVimeoEmbed videoTitle={videoTitle} />
          </div>
        </div>
      ))}
    </>
  );
}

function GameReadySectionBlock({ section }: { section: GameReadySection }) {
  return (
    <section id={section.id} className="mt-10 scroll-mt-24">
      <h2 className="text-lg font-semibold text-white">{section.title}</h2>
      {section.blocks.map((block, index) => (
        <BlockView key={`${section.id}-${index}`} block={block} />
      ))}
    </section>
  );
}

export default function GameReadyGuidePageClient({ accessToken }: GameReadyGuidePageClientProps) {
  const openHref = buildGameReadyDownloadHref(accessToken, false);
  const downloadHref = buildGameReadyDownloadHref(accessToken, true);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#52B788]">Game-Ready Hitter</p>
      <h1 className="mt-3 text-3xl font-semibold leading-tight text-white">{GAME_READY_TITLE}</h1>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href={openHref}
          className="inline-flex min-h-[48px] items-center rounded-full bg-[#2D6A4F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#52B788]"
        >
          Open PDF
        </Link>
        <Link
          href={downloadHref}
          className="inline-flex min-h-[48px] items-center rounded-full border border-[#2b3650] px-5 py-3 text-sm font-semibold text-zinc-200 hover:border-[#52B788]"
        >
          Download PDF
        </Link>
        <Link
          href={GAME_READY_PATH}
          className="inline-flex min-h-[48px] items-center rounded-full border border-[#2b3650] px-5 py-3 text-sm font-semibold text-zinc-200 hover:border-[#52B788]"
        >
          About this plan
        </Link>
      </div>

      <p className="mt-6 text-sm text-zinc-400">
        The printable at-bat journal is on its own page in the PDF ({GAME_READY_JOURNAL.title}).
      </p>

      {GAME_READY_SECTIONS.map((section) => (
        <GameReadySectionBlock key={section.id} section={section} />
      ))}
    </div>
  );
}
