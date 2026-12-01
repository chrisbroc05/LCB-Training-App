import {
  allDrillLibraryVideos,
  getDrillLibraryVideoId,
  type DrillLibraryVideoItem,
} from "@/lib/drill-library-videos";

export const GAME_READY_RESOURCE_SLUG = "game-ready-hitter";
export const GAME_READY_PATH = "/game-ready";
export const GAME_READY_GUIDE_PATH = "/game-ready/guide";
export const GAME_READY_TITLE = "Game-Ready Hitter: The At-Bat Plan";
export const GAME_READY_PRICE_DISPLAY = "$19";
export const GAME_READY_STRIPE_PRICE_ENV = "STRIPE_PRICE_RES_GAME_READY";
export const GAME_READY_PDF_FILE_KEY = "resources/game-ready/LCB_Game_Ready_Hitter.pdf";
export const GAME_READY_PDF_FILENAME = "LCB_Game_Ready_Hitter.pdf";
export const GAME_READY_HERO_IMAGE_PATH = "/images/game-ready-hero.jpg";
export const GAME_READY_OG_IMAGE_PATH = "/images/game-ready-og.png";
export const GAME_READY_LEAD_SOURCE = "game";

export const GAME_READY_VIDEO_TITLES = [
  "Approach by count",
  "The mental side to hitting with two strikes",
] as const;

function normalizeTitle(title: string) {
  return title.trim().toLowerCase();
}

const drillByTitle = new Map(
  allDrillLibraryVideos.map((video) => [normalizeTitle(video.title), video]),
);

export function resolveGameReadyVideoByTitle(title: string): DrillLibraryVideoItem | null {
  return drillByTitle.get(normalizeTitle(title)) ?? null;
}

export function resolveGameReadyVimeoId(title: string): string | null {
  const video = resolveGameReadyVideoByTitle(title);
  return video ? getDrillLibraryVideoId(video) : null;
}

export function isGameReadyResourceSlug(slug: string) {
  return slug === GAME_READY_RESOURCE_SLUG;
}

export function buildGameReadyGuidePath(token?: string | null) {
  if (!token?.trim()) {
    return GAME_READY_GUIDE_PATH;
  }
  return `${GAME_READY_GUIDE_PATH}?token=${encodeURIComponent(token.trim())}`;
}

export type GameReadyTable = {
  headers: string[];
  rows: string[][];
};

export type GameReadyBlock =
  | { type: "paragraph"; text: string }
  | { type: "bullets"; items: string[] }
  | { type: "numbered"; items: string[] }
  | { type: "table"; table: GameReadyTable }
  | { type: "videos"; titles: string[] }
  | { type: "fillIn"; text: string };

export type GameReadySection = {
  id: string;
  title: string;
  blocks: GameReadyBlock[];
};

export const GAME_READY_NAV_CHIPS = [
  { id: "start-here", label: "1 Start here" },
  { id: "why-it-happens", label: "2 Why it happens" },
  { id: "reset", label: "3 The reset" },
  { id: "at-bat-plan", label: "4 Count plan" },
  { id: "on-deck", label: "5 On-deck" },
  { id: "seven-day", label: "6 7-day plan" },
  { id: "after-at-bat", label: "7 After the at-bat" },
] as const;

export const GAME_READY_BRAND = {
  navy: "#0D1929",
  royal: "#145AAA",
  green: "#6DA614",
  amber: "#D97706",
  red: "#DC2626",
} as const;

export const GAME_READY_SECTIONS: GameReadySection[] = [
  {
    id: "start-here",
    title: "Start here",
    blocks: [
      {
        type: "paragraph",
        text: "You rake in the cage. Then the game starts and it all goes away. If that's you, this plan is for you.",
      },
      {
        type: "paragraph",
        text: "I see it every season, in baseball and softball, from 10U all the way to varsity. It's almost never the swing. It's what happens in your head once the game is real. The good news: that's a skill, and you can train it just like your swing.",
      },
      {
        type: "paragraph",
        text: "What's inside:",
      },
      {
        type: "bullets",
        items: [
          "Why it happens, so you stop blaming your swing",
          "The 30-second reset for when your mind gets loud",
          "An at-bat plan for every count",
          "A simple on-deck routine",
          "A 7-day plan to make practice feel like a game",
          "What to do after every at-bat, plus a printable at-bat journal",
        ],
      },
      {
        type: "paragraph",
        text: "How to use it: read it once, all the way through. Then do the 7-day plan, one day at a time. Bring the reset and your at-bat plan into your next game. Fill out the journal after every game.",
      },
      {
        type: "paragraph",
        text: "Work Hard. Be Memorable.\nCoach Broc",
      },
    ],
  },
  {
    id: "why-it-happens",
    title: "Why it happens",
    blocks: [
      {
        type: "paragraph",
        text: "In the cage, you're relaxed. Nobody's watching. The pitches come in the same speed and the same spot. If you miss one, another one is coming in two seconds.",
      },
      {
        type: "paragraph",
        text: "In a game, everything changes:",
      },
      {
        type: "bullets",
        items: [
          "One pitch at a time, and every one counts. No do-overs.",
          "The pitcher changes speed and location. The cage never does that.",
          "Your mind gets louder. The pitcher. The score. Who's watching. Your last at-bat.",
        ],
      },
      {
        type: "paragraph",
        text: "A loud mind does two things. It makes you tight, so your swing gets long and slow. And it makes you late to decide, so you take good pitches and chase bad ones.",
      },
      {
        type: "paragraph",
        text: "So the fix isn't another hundred swings in the cage. It's three things:",
      },
      {
        type: "numbered",
        items: [
          "A way to quiet your mind fast (the reset)",
          "A plan before every pitch, so you're not deciding late (your at-bat plan)",
          "Practice that feels more like a game (the 7-day plan)",
        ],
      },
    ],
  },
  {
    id: "reset",
    title: "The 30-second reset",
    blocks: [
      {
        type: "paragraph",
        text: "Use this in the on-deck circle, before you step in, or any time your mind starts racing. It takes 30 seconds.",
      },
      {
        type: "numbered",
        items: [
          'Breathe. In through your nose for 4 seconds. Out through your mouth for 6 seconds. Do it twice. The long breath out is what slows your heart rate down.',
          "See it. Picture one pitch, right down the middle, and see yourself driving it hard up the middle. Just one pitch. Make it clear.",
          'One word. Pick one word and say it to yourself as you step in. "Easy." "Attack." "Drive." Whatever works for you. One word, not a list of swing thoughts.',
        ],
      },
      {
        type: "paragraph",
        text: "That's it. Now you're not thinking. You're hitting.",
      },
      {
        type: "paragraph",
        text: "Practice it before you need it. Do the reset before every round in the cage this week, so it's automatic by your next game.",
      },
      {
        type: "fillIn",
        text: "Pick your word now: ____________________",
      },
    ],
  },
  {
    id: "at-bat-plan",
    title: "Your at-bat plan by count",
    blocks: [
      {
        type: "paragraph",
        text: "Most hitters who struggle in games are deciding too late. They walk up hoping for a good pitch instead of knowing what they're looking for. Decide before the pitch, not during it.",
      },
      {
        type: "table",
        table: {
          headers: ["Count", "Your mindset", "What to do"],
          rows: [
            [
              "0-0 and 1-0",
              "Be ready to hit",
              "Look for your pitch in your zone. If you get it, swing. Don't give away the best pitch you'll see.",
            ],
            [
              "Ahead (2-0, 2-1, 3-1)",
              "Hunt",
              "Look for one pitch in one spot. Only swing if you get it. This is your count to do damage.",
            ],
            ["Even (1-1)", "Stay aggressive", "Same as 0-0. Your pitch, you swing."],
            [
              "Behind (0-1, 1-2)",
              "Compete",
              "Widen your zone a little. Stay through the middle of the field.",
            ],
            [
              "Two strikes",
              "Battle",
              "Choke up a little, widen your stance if it helps, and protect the plate. Put it in play. A hard ground ball beats a strikeout.",
            ],
          ],
        },
      },
      {
        type: "paragraph",
        text: "Two-strike rule: anything close, you swing. Don't let the umpire decide your at-bat.",
      },
      {
        type: "videos",
        titles: [...GAME_READY_VIDEO_TITLES],
      },
      {
        type: "paragraph",
        text: "Find your pitch. Know where you hit the ball hardest (up, middle, in, or away). That's what you hunt when you're ahead.",
      },
      {
        type: "fillIn",
        text: "My best pitch to hit is: ____________________",
      },
    ],
  },
  {
    id: "on-deck",
    title: "Your on-deck routine",
    blocks: [
      {
        type: "paragraph",
        text: "The on-deck circle is where your at-bat starts. Use it, don't just stand there.",
      },
      {
        type: "numbered",
        items: [
          "Time the pitcher. Take your stride and load with each pitch he or she throws. Get your timing before you ever step in.",
          "Watch the release. Find where the ball comes out of the hand, so you see it early.",
          "Do the reset. Breathe, see it, pick your word.",
          "Know your plan. What's the situation? What pitch are you hunting on the first pitch?",
        ],
      },
      {
        type: "paragraph",
        text: "Same routine every at-bat. When everything else feels different in a game, your routine feels the same.",
      },
    ],
  },
  {
    id: "seven-day",
    title: "The 7-day plan: make practice feel like a game",
    blocks: [
      {
        type: "paragraph",
        text: "One focus a day, about 20 to 30 minutes. Do the 30-second reset before every round. Anyone tossing stays behind a screen.",
      },
      {
        type: "table",
        table: {
          headers: ["Day", "Drill", "How to do it", "What you're training"],
          rows: [
            [
              "1",
              "Reset rounds off the tee",
              "5 rounds of 5 swings. Full reset before every round. Step out between rounds like a real at-bat.",
              "Making the reset automatic",
            ],
            [
              "2",
              "Random location front toss",
              "Tosser mixes inside, middle, and outside without telling you. Inside goes pull side, middle goes up the middle, outside goes the other way.",
              "Reacting to the pitch instead of guessing",
            ],
            [
              "3",
              "Count game",
              "Partner calls a count before each toss. Ahead: only swing at your pitch. Two strikes: swing at anything close.",
              "Deciding before the pitch",
            ],
            [
              "4",
              "Two-strike battle",
              "Every round starts with two strikes. Choke up, put it in play. Goal: 8 of 10 in play.",
              "Competing when you're behind",
            ],
            [
              "5",
              "Speed changes",
              "Tosser mixes firm tosses and slow ones. Stay back and adjust.",
              "Timing the way pitchers actually pitch",
            ],
            [
              "6",
              "Pressure at-bats",
              "Make up game situations (runner on third, less than two outs). One swing per situation, keep score. Do your on-deck routine before each one.",
              "Hitting when it counts",
            ],
            [
              "7",
              "Full at-bats",
              "Live pitching, a machine, or front toss with real counts. Full routine every at-bat. Fill out your at-bat journal after.",
              "Putting it all together",
            ],
          ],
        },
      },
      {
        type: "paragraph",
        text: 'Use the two videos from the at-bat plan section on Day 3 ("Approach by count") and Day 4 ("The mental side to hitting with two strikes").',
      },
      {
        type: "paragraph",
        text: "After day 7, keep one of these in every practice. Day 3 and Day 4 are the two I'd never skip.",
      },
    ],
  },
  {
    id: "after-at-bat",
    title: "After the at-bat",
    blocks: [
      {
        type: "paragraph",
        text: "What you do after an at-bat decides how you feel walking up for the next one.",
      },
      {
        type: "paragraph",
        text: 'The 10-second flush. Walking back to the dugout, ask yourself one question: "Did I have a plan, and did I stick to it?" If yes, that was a good at-bat, even if you made an out. Then let it go. Wipe it off, take a breath, and move on.',
      },
      {
        type: "paragraph",
        text: "Judge the at-bat, not the result. A hard line drive caught is a win. A bloop single on a bad swing is not. Hitters who only judge results ride the roller coaster. Hitters who judge their plan get better.",
      },
      {
        type: "paragraph",
        text: "Your printable at-bat journal is on the last page of the PDF.",
      },
    ],
  },
  {
    id: "whats-next",
    title: "What's next",
    blocks: [
      {
        type: "paragraph",
        text: "This plan gives you the tools. The next step is knowing what to fix in your own swing and having someone in your corner every week.",
      },
      {
        type: "paragraph",
        text: "Send me a game at-bat. Upload a video in the LCB app and I'll take a look at your swing and your approach.",
      },
      {
        type: "paragraph",
        text: "Want a plan built just for you? In my 12-Week Coaching Program, you get a daily plan in the app, a weekly video breakdown from me, and direct messaging with me all 12 weeks. Lessons are one day a week. What happens the other six? See how it works at lcbtraining.com/program.",
      },
      {
        type: "paragraph",
        text: "Work Hard. Be Memorable.\nCoach Broc",
      },
    ],
  },
];

export const GAME_READY_JOURNAL = {
  title: "At-bat journal",
  intro:
    "Fill this out after every game. It takes 2 minutes. After a few games, you'll see patterns you can't see in the moment.",
  gameLine: "Game: __________  Date: __________",
  table: {
    headers: [
      "At-bat",
      "Count when it ended",
      "Pitch I swung at (or took)",
      "Result",
      "Did I have a plan? (Y/N)",
      "Did I stick to it? (Y/N)",
    ],
    rows: [
      ["1", "", "", "", "", ""],
      ["2", "", "", "", "", ""],
      ["3", "", "", "", "", ""],
      ["4", "", "", "", "", ""],
    ],
  } satisfies GameReadyTable,
  bestAtBatPrompt: "My best at-bat today and why:",
  nextFocusPrompt: "One thing to work on before next game:",
};
