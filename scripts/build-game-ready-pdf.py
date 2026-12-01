#!/usr/bin/env python3
"""Build Game-Ready Hitter PDF from content/game-ready-hitter.md (journal on its own page)."""

from __future__ import annotations

import re
import sys
from io import BytesIO
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    Flowable,
    KeepTogether,
    ListFlowable,
    ListItem,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(SCRIPTS_DIR))

from create_bio import LIGHT_GREEN, NAVY, WHITE, get_logo_or_fallback  # noqa: E402

CONTENT_PATH = ROOT / "content" / "game-ready-hitter.md"
OUTPUT_PATH = ROOT / "private" / "resources" / "game-ready" / "LCB_Game_Ready_Hitter.pdf"
GUIDE_URL = "https://www.lcbtraining.com/game-ready/guide"
GUIDE_LINK_LABEL = "lcbtraining.com/game-ready/guide"

TEXT_DARK = colors.HexColor("#0A1628")
GRID = colors.HexColor("#CBD5E1")
HEADER_BG = colors.HexColor("#E8F5EE")
BRAND_NAVY = colors.HexColor("#0D1929")
BRAND_ROYAL = colors.HexColor("#145AAA")
BRAND_GREEN = colors.HexColor("#6DA614")
BRAND_AMBER = colors.HexColor("#D97706")
BRAND_RED = colors.HexColor("#DC2626")
CALLOUT_BG = colors.HexColor("#F3F8EC")
COUNT_ROW_COLORS = [BRAND_GREEN, BRAND_GREEN, BRAND_ROYAL, BRAND_AMBER, BRAND_RED]
CONTENT_WIDTH = letter[0] - 1.3 * inch

COUNT_TABLE_WIDTHS = [CONTENT_WIDTH * 0.22, CONTENT_WIDTH * 0.18, CONTENT_WIDTH * 0.60]
SEVEN_DAY_TABLE_WIDTHS = [
    CONTENT_WIDTH * 0.07,
    CONTENT_WIDTH * 0.20,
    CONTENT_WIDTH * 0.48,
    CONTENT_WIDTH * 0.25,
]
JOURNAL_TABLE_WIDTHS = [
    CONTENT_WIDTH * 0.10,
    CONTENT_WIDTH * 0.14,
    CONTENT_WIDTH * 0.28,
    CONTENT_WIDTH * 0.18,
    CONTENT_WIDTH * 0.15,
    CONTENT_WIDTH * 0.15,
]


class UnderlineBlank(Flowable):
    """Label plus a drawn fill-in line (no underscore characters)."""

    def __init__(self, label: str, style: ParagraphStyle, width: float, gap: float = 8) -> None:
        super().__init__()
        self.label = Paragraph(md_inline(label), style)
        self.width = width
        self.gap = gap
        self._label_width = 0.0
        self._label_height = 0.0

    def wrap(self, availWidth, availHeight):
        self.width = min(self.width, availWidth)
        w, h = self.label.wrap(self.width, availHeight)
        self._label_width = w
        self._label_height = h
        self.height = h + 10
        return self.width, self.height

    def draw(self):
        self.label.drawOn(self.canv, 0, 10)
        y = 2
        self.canv.setStrokeColor(TEXT_DARK)
        self.canv.setLineWidth(0.8)
        start = min(self._label_width + self.gap, self.width - 24)
        self.canv.line(start, y, self.width, y)


class WritingLines(Flowable):
    """Horizontal lines for handwritten journal answers."""

    def __init__(self, width: float, count: int = 3, spacing: float = 18) -> None:
        super().__init__()
        self.width = width
        self.count = count
        self.spacing = spacing

    def wrap(self, availWidth, availHeight):
        self.width = min(self.width, availWidth)
        self.height = self.spacing * self.count
        return self.width, self.height

    def draw(self):
        self.canv.setStrokeColor(GRID)
        self.canv.setLineWidth(0.7)
        for i in range(self.count):
            y = self.height - (i + 1) * self.spacing + 4
            self.canv.line(0, y, self.width, y)


def esc(text: str) -> str:
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


def md_inline(text: str) -> str:
    """Convert inline markdown to ReportLab rich text. No raw ** / ### / [ ] left behind."""
    s = text.strip()
    # Links first: [label](url) -> clickable label
    s = re.sub(
        r"\[([^\]]+)\]\(([^)]+)\)",
        lambda m: f'<link href="{esc(m.group(2))}" color="#2D6A4F"><u>{esc(m.group(1))}</u></link>',
        s,
    )
    # Bold: **text**
    s = re.sub(r"\*\*([^*]+)\*\*", lambda m: f"<b>{esc(m.group(1))}</b>", s)
    # Italic: *text* (after bold so we don't eat **)
    s = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", lambda m: f"<i>{esc(m.group(1))}</i>", s)
    # Escape remaining raw text segments that are not already tags
    # md_inline already esc'd link/bold contents; escape leftovers that aren't markup.
    # Safer pass: rebuild by escaping non-tag chunks.
    parts: list[str] = []
    i = 0
    while i < len(s):
        if s[i] == "<":
            end = s.find(">", i)
            if end == -1:
                parts.append(esc(s[i:]))
                break
            parts.append(s[i : end + 1])
            i = end + 1
        else:
            next_tag = s.find("<", i)
            chunk = s[i:] if next_tag == -1 else s[i:next_tag]
            # Already escaped inside tags; escape raw chunk but avoid double-escaping &amp;
            # Chunk may contain already-escaped entities from link/bold - re-escape carefully.
            # Since we only esc'd inside replacements, raw chunk still has &, <, >
            # but also may contain &amp; from previous - for raw markdown source this is fine.
            raw = chunk.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"')
            parts.append(esc(raw))
            i = len(s) if next_tag == -1 else next_tag
    return "".join(parts)


def para(text: str, style: ParagraphStyle) -> Paragraph:
    return Paragraph(md_inline(text), style)


def styles() -> dict[str, ParagraphStyle]:
    return {
        "cover_title": ParagraphStyle(
            "cover_title",
            fontName="Helvetica-Bold",
            fontSize=22,
            leading=26,
            alignment=TA_CENTER,
            textColor=WHITE,
        ),
        "cover_sub": ParagraphStyle(
            "cover_sub",
            fontName="Helvetica",
            fontSize=12,
            leading=16,
            alignment=TA_CENTER,
            textColor=colors.HexColor("#D1D5DB"),
        ),
        "h2": ParagraphStyle(
            "h2",
            fontName="Helvetica-Bold",
            fontSize=14,
            leading=18,
            textColor=TEXT_DARK,
            spaceBefore=4,
            spaceAfter=6,
            keepWithNext=True,
        ),
        "h3": ParagraphStyle(
            "h3",
            fontName="Helvetica-Bold",
            fontSize=11.5,
            leading=15,
            textColor=TEXT_DARK,
            spaceBefore=8,
            spaceAfter=4,
            keepWithNext=True,
        ),
        "body": ParagraphStyle(
            "body",
            fontName="Helvetica",
            fontSize=10.5,
            leading=14,
            textColor=TEXT_DARK,
            spaceAfter=6,
            alignment=TA_LEFT,
        ),
        "list": ParagraphStyle(
            "list",
            fontName="Helvetica",
            fontSize=10.5,
            leading=14,
            leftIndent=12,
            textColor=TEXT_DARK,
            spaceAfter=2,
        ),
        "table_header": ParagraphStyle(
            "table_header",
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=11,
            textColor=TEXT_DARK,
        ),
        "table_cell": ParagraphStyle(
            "table_cell",
            fontName="Helvetica",
            fontSize=9,
            leading=11,
            textColor=TEXT_DARK,
        ),
        "journal_title": ParagraphStyle(
            "journal_title",
            fontName="Helvetica-Bold",
            fontSize=16,
            leading=20,
            textColor=TEXT_DARK,
            spaceAfter=8,
            keepWithNext=True,
        ),
        "fill_label": ParagraphStyle(
            "fill_label",
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=14,
            textColor=TEXT_DARK,
        ),
    }


def draw_cover_background(canvas, _doc) -> None:
    canvas.saveState()
    canvas.setFillColor(NAVY)
    canvas.rect(0, 0, letter[0], letter[1], fill=1, stroke=0)
    canvas.restoreState()


def draw_content_page_frame(canvas, doc) -> None:
    canvas.saveState()
    canvas.setFillColor(WHITE)
    canvas.rect(0, 0, letter[0], letter[1], fill=1, stroke=0)
    bar_h = 0.42 * inch
    top = letter[1] - 0.38 * inch
    canvas.setFillColor(NAVY)
    canvas.rect(0.55 * inch, top - bar_h, letter[0] - 1.1 * inch, bar_h, fill=1, stroke=0)
    canvas.setFillColor(LIGHT_GREEN)
    canvas.setFont("Helvetica-Bold", 9)
    canvas.drawString(0.7 * inch, top - bar_h + 11, "LCB TRAINING")
    canvas.setFillColor(colors.HexColor("#D1D5DB"))
    canvas.setFont("Helvetica-Oblique", 8)
    canvas.drawRightString(letter[0] - 0.7 * inch, top - bar_h + 11, "Work Hard. Be Memorable.")
    canvas.restoreState()


def parse_sections(text: str) -> list[tuple[str, list[str]]]:
    sections: list[tuple[str, list[str]]] = []
    current_title: str | None = None
    current_lines: list[str] = []

    for raw in text.splitlines():
        line = raw.rstrip()
        if line.startswith("# "):
            continue
        if line.startswith("## "):
            if current_title is not None:
                sections.append((current_title, current_lines))
            current_title = line[3:].strip()
            current_lines = []
            continue
        if current_title is not None:
            current_lines.append(line)

    if current_title is not None:
        sections.append((current_title, current_lines))
    return sections


def is_table_separator(line: str) -> bool:
    return bool(re.match(r"^\|\s*[-:]+(\s*\|\s*[-:]+)+\s*\|?\s*$", line.strip()))


def parse_table_row(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip("|").split("|")]


def table_col_widths(header: list[str]) -> list[float]:
    joined = " | ".join(h.lower() for h in header)
    if "count" in joined and "mindset" in joined:
        return COUNT_TABLE_WIDTHS
    if "day" in joined and "drill" in joined:
        return SEVEN_DAY_TABLE_WIDTHS
    n = max(len(header), 1)
    return [CONTENT_WIDTH / n] * n


def build_markdown_table(rows: list[list[str]]) -> Table:
    st = styles()
    header = rows[0]
    widths = table_col_widths(header)
    is_count = "count" in " | ".join(h.lower() for h in header) and "mindset" in " | ".join(
        h.lower() for h in header
    )
    data: list[list[Paragraph]] = []
    for r_i, row in enumerate(rows):
        style = st["table_header"] if r_i == 0 else st["table_cell"]
        # Pad short rows
        cells = list(row) + [""] * max(0, len(header) - len(row))
        data.append([Paragraph(md_inline(cell or " "), style) for cell in cells[: len(header)]])

    table = Table(data, colWidths=widths, repeatRows=1)
    style_cmds: list = [
        ("BACKGROUND", (0, 0), (-1, 0), HEADER_BG),
        ("GRID", (0, 0), (-1, -1), 0.4, GRID),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]
    if is_count:
        for r_i in range(1, len(rows)):
            color = COUNT_ROW_COLORS[min(r_i - 1, len(COUNT_ROW_COLORS) - 1)]
            style_cmds.append(("LINEBEFORE", (0, r_i), (0, r_i), 3, color))
    table.setStyle(TableStyle(style_cmds))
    return table


def build_callout(text: str) -> KeepTogether:
    st = styles()
    inner = Table(
        [[Paragraph(md_inline(text), st["body"])]],
        colWidths=[CONTENT_WIDTH - 0.1 * inch],
    )
    inner.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), CALLOUT_BG),
                ("BOX", (0, 0), (-1, -1), 0.4, GRID),
                ("LINEBEFORE", (0, 0), (0, -1), 3.5, BRAND_GREEN),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return KeepTogether([inner, Spacer(1, 0.08 * inch)])


def build_reset_step_cards(items: list[str]) -> KeepTogether:
    st = styles()
    cards: list = []
    titles = ["Breathe", "See it", "One word"]
    for idx, text in enumerate(items[:3]):
        title = titles[idx] if idx < len(titles) else f"Step {idx + 1}"
        # Strip leading "Breathe." style lead-in already in text
        body = text
        for prefix in ("Breathe.", "See it.", "One word."):
            if body.startswith(f"**{prefix}**"):
                body = body[len(prefix) + 4 :].strip()
            elif body.startswith(prefix):
                body = body[len(prefix) :].strip()
        badge = "In 4 / Out 6" if idx == 0 else ""
        header = f"<b>{idx + 1}. {esc(title)}</b>"
        if badge:
            header += f' &nbsp;&nbsp;<font color="#6DA614"><b>{esc(badge)}</b></font>'
        card = Table(
            [
                [Paragraph(header, st["body"])],
                [Paragraph(md_inline(body), st["body"])],
            ],
            colWidths=[CONTENT_WIDTH],
        )
        card.setStyle(
            TableStyle(
                [
                    ("BOX", (0, 0), (-1, -1), 0.4, GRID),
                    ("LINEBEFORE", (0, 0), (0, -1), 3, BRAND_ROYAL),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ("BACKGROUND", (0, 0), (-1, -1), colors.white),
                ]
            )
        )
        cards.append(card)
        cards.append(Spacer(1, 0.08 * inch))
    return KeepTogether(cards)


def is_fill_in_line(text: str) -> bool:
    lowered = text.lower()
    return (
        "pick your word now" in lowered
        or "my best pitch to hit is" in lowered
        or bool(re.search(r"_+", text))
    ) and ("pick your word" in lowered or "best pitch" in lowered or text.rstrip().endswith(":"))


def clean_fill_label(text: str) -> str:
    return re.sub(r"[:\s_]+$", "", text.strip()).strip() + ":"


def build_video_watch_block() -> KeepTogether:
    st = styles()
    link = (
        f'Watch both videos in the app: '
        f'<link href="{esc(GUIDE_URL)}" color="#2D6A4F"><u>{esc(GUIDE_LINK_LABEL)}</u></link>'
    )
    return KeepTogether(
        [
            Paragraph(link, st["body"]),
            Spacer(1, 0.06 * inch),
        ]
    )


def flush_list(items: list[tuple[str, str]], story: list) -> None:
    """items: (kind, text) where kind is 'ul' or 'ol'."""
    if not items:
        return
    st = styles()
    kind = items[0][0]
    if kind == "ul":
        # Plain bullet paragraphs avoid ListFlowable numbering quirks.
        block: list = []
        for _k, text in items:
            block.append(Paragraph(f"\u2022 {md_inline(text)}", st["list"]))
            block.append(Spacer(1, 3))
        block.append(Spacer(1, 4))
        story.append(KeepTogether(block))
        return

    flow_items = [
        ListItem(Paragraph(md_inline(text), st["list"]), leftIndent=12, bulletColor=TEXT_DARK)
        for _k, text in items
    ]
    story.append(
        KeepTogether(
            [
                ListFlowable(
                    flow_items,
                    bulletType="1",
                    start="1",
                    leftIndent=18,
                    bulletFontName="Helvetica",
                    bulletFontSize=10.5,
                    spaceBefore=2,
                    spaceAfter=6,
                )
            ]
        )
    )


CALLOUT_PREFIXES = (
    "practice it before you need it",
    "two-strike rule",
    "judge the at-bat, not the result",
    "after day 7, keep one of these",
)


def is_callout_line(text: str) -> bool:
    lowered = re.sub(r"\*\*", "", text).strip().lower()
    return any(lowered.startswith(prefix) for prefix in CALLOUT_PREFIXES)


def section_to_story(title: str, lines: list[str]) -> list:
    # Skip the dedicated journal markdown section; final page owns that.
    if title.lower().startswith("at-bat journal"):
        return []

    st = styles()
    blocks: list = []
    pending_list: list[tuple[str, str]] = []
    i = 0
    is_reset_section = "30-second reset" in title.lower()

    def end_list() -> None:
        nonlocal pending_list
        if not pending_list:
            return
        if is_reset_section and pending_list[0][0] == "ol":
            blocks.append(build_reset_step_cards([text for _k, text in pending_list]))
        else:
            flush_list(pending_list, blocks)
        pending_list = []

    while i < len(lines):
        raw = lines[i]
        stripped = raw.strip()

        # Skip the inline journal subsection in After the at-bat
        if stripped.startswith("### ") and "journal" in stripped.lower():
            end_list()
            # Consume until next ##-level content ends (rest of this section after ###)
            # Replace whole subsection with one line.
            i += 1
            while i < len(lines):
                nxt = lines[i].strip()
                # stop only at end; everything under ### journal is skipped
                i += 1
            blocks.append(
                para("Your printable at-bat journal is on the last page.", st["body"])
            )
            break

        if not stripped:
            end_list()
            blocks.append(Spacer(1, 0.08 * inch))
            i += 1
            continue

        if stripped.startswith("### "):
            end_list()
            blocks.append(para(stripped[4:].strip(), st["h3"]))
            i += 1
            continue

        if stripped.startswith("|"):
            end_list()
            table_rows: list[list[str]] = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                if is_table_separator(lines[i]):
                    i += 1
                    continue
                table_rows.append(parse_table_row(lines[i]))
                i += 1
            if table_rows:
                blocks.append(KeepTogether([build_markdown_table(table_rows), Spacer(1, 0.08 * inch)]))
            continue

        # Video embeds live in the web guide only; PDF points to the app.
        if (
            "[VIDEO EMBEDS GO HERE]" in stripped
            or stripped.lower().startswith("**watch:**")
            or stripped.lower().startswith("watch:")
        ):
            end_list()
            blocks.append(build_video_watch_block())
            i += 1
            continue

        ul = stripped.startswith("- ")
        ol_match = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if ul or ol_match:
            kind = "ol" if ol_match else "ul"
            text = ol_match.group(2) if ol_match else stripped[2:]
            if pending_list and pending_list[0][0] != kind:
                end_list()
            pending_list.append((kind, text))
            i += 1
            continue

        end_list()

        # Fill-in blanks with drawn line
        if is_fill_in_line(stripped) or (
            stripped.startswith("**")
            and ("pick your word now" in stripped.lower() or "my best pitch to hit is" in stripped.lower())
        ):
            label = clean_fill_label(re.sub(r"\*\*", "", stripped))
            blocks.append(KeepTogether([UnderlineBlank(label, st["fill_label"], CONTENT_WIDTH), Spacer(1, 0.1 * inch)]))
            i += 1
            continue

        if is_callout_line(stripped):
            blocks.append(build_callout(stripped))
            i += 1
            continue

        blocks.append(para(stripped, st["body"]))
        i += 1

    end_list()

    # Keep heading with the first content block when possible
    heading = para(title, st["h2"])
    if not blocks:
        return [heading, Spacer(1, 0.12 * inch)]

    first = blocks[0]
    rest = blocks[1:]
    story: list = [KeepTogether([heading, first])]
    story.extend(rest)
    story.append(Spacer(1, 0.14 * inch))
    return story


def build_journal_page() -> list:
    st = styles()
    headers = ["At-bat", "Count", "Pitch", "Result", "Plan?", "Stuck to it?"]
    header_row = [Paragraph(md_inline(h), st["table_header"]) for h in headers]
    rows = [header_row]
    for n in range(1, 7):
        rows.append(
            [
                Paragraph(str(n), st["table_cell"]),
                Paragraph(" ", st["table_cell"]),
                Paragraph(" ", st["table_cell"]),
                Paragraph(" ", st["table_cell"]),
                Paragraph(" ", st["table_cell"]),
                Paragraph(" ", st["table_cell"]),
            ]
        )

    table = Table(rows, colWidths=JOURNAL_TABLE_WIDTHS, rowHeights=[22] + [36] * 6)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), HEADER_BG),
                ("GRID", (0, 0), (-1, -1), 0.4, GRID),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("ALIGN", (0, 1), (0, -1), "CENTER"),
            ]
        )
    )

    game_date = Table(
        [
            [
                Paragraph("<b>Game:</b>", st["body"]),
                UnderlineBlank("", st["body"], 2.4 * inch, gap=0),
                Paragraph("<b>Date:</b>", st["body"]),
                UnderlineBlank("", st["body"], 2.0 * inch, gap=0),
            ]
        ],
        colWidths=[0.55 * inch, 2.6 * inch, 0.5 * inch, 2.2 * inch],
    )
    game_date.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )

    return [
        para("At-bat journal", st["journal_title"]),
        para(
            "Fill this out after every game. It takes 2 minutes. After a few games, "
            "you'll see patterns you can't see in the moment.",
            st["body"],
        ),
        Spacer(1, 0.1 * inch),
        game_date,
        Spacer(1, 0.14 * inch),
        table,
        Spacer(1, 0.18 * inch),
        para("My best at-bat today and why:", st["fill_label"]),
        WritingLines(CONTENT_WIDTH, count=3, spacing=18),
        Spacer(1, 0.12 * inch),
        para("One thing to work on before next game:", st["fill_label"]),
        WritingLines(CONTENT_WIDTH, count=3, spacing=18),
    ]


def build_pdf() -> None:
    text = CONTENT_PATH.read_text(encoding="utf-8")
    sections = parse_sections(text)

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=0.65 * inch,
        rightMargin=0.65 * inch,
        topMargin=0.95 * inch,
        bottomMargin=0.65 * inch,
    )
    st = styles()
    logo = get_logo_or_fallback(ROOT)
    story: list = []
    if logo:
        story.append(Spacer(1, 1.0 * inch))
        story.append(logo)
        story.append(Spacer(1, 0.35 * inch))
    story.append(para("Game-Ready Hitter", st["cover_title"]))
    story.append(Spacer(1, 0.1 * inch))
    story.append(para("The At-Bat Plan", st["cover_sub"]))
    story.append(Spacer(1, 0.2 * inch))
    story.append(para("Reset, plan, practice, and compete when the game is real.", st["cover_sub"]))
    story.append(Spacer(1, 0.25 * inch))
    cover_link = (
        f'Videos and updates: '
        f'<link href="{esc(GUIDE_URL)}" color="#52B788"><u>{esc(GUIDE_LINK_LABEL)}</u></link>'
    )
    story.append(Paragraph(cover_link, st["cover_sub"]))
    story.append(PageBreak())

    for title, lines in sections:
        story.extend(section_to_story(title, lines))

    story.append(PageBreak())
    story.extend(build_journal_page())
    doc.build(story, onFirstPage=draw_cover_background, onLaterPages=draw_content_page_frame)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_bytes(buffer.getvalue())
    print(f"Wrote {OUTPUT_PATH}")


if __name__ == "__main__":
    build_pdf()
