#!/usr/bin/env python3
"""One-off: create sandbox one-time Stripe prices and merge into local .env."""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

REQUIRED_ACCOUNT = "acct_1Th6ShL5cHzuQyqZ"
ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = ROOT / ".env"

PRODUCTS: list[tuple[str, int, str]] = [
    ("The Next Level Playbook", 5900, "STRIPE_BASIC_PRICE_ID"),
    ("12-Week Coaching Program", 59900, "TWELVE_WEEK_PROGRAM_PRICE_ID"),
    ("Online Remote Session", 6000, "STRIPE_REMOTE_PRICE_ID"),
    ("Strength: 4-Week Starter", 1000, "STRIPE_PRICE_RES_STRENGTH"),
    ("Speed and Agility: 4-Week Starter", 1000, "STRIPE_PRICE_RES_SPEED"),
    ("Mobility: 4-Week Starter", 1000, "STRIPE_PRICE_RES_MOBILITY"),
    ("Back and Arm Strength: 4-Week Starter", 1000, "STRIPE_PRICE_RES_BACK_ARM"),
    ("4-Week Starter Bundle", 2500, "STRIPE_PRICE_RES_STARTER_BUNDLE"),
    ("Stay Closed: Fix Your Front Shoulder", 1900, "STRIPE_PRICE_RES_FIXIT_SHOULDER"),
    ("Hit the Brakes: Stop Drifting, Stay Stacked", 1900, "STRIPE_PRICE_RES_FIXIT_BRAKES"),
    ("Game-Ready Hitter: The At-Bat Plan", 1900, "STRIPE_PRICE_RES_GAME_READY"),
    ("College Baseball Recruiting Guide", 1900, "STRIPE_PRICE_RES_RECRUITING"),
    ("Mental Game Workbook", 1000, "STRIPE_PRICE_RES_MENTAL"),
]


def stripe_json(args: list[str]) -> dict:
    result = subprocess.run(
        ["stripe", *args],
        capture_output=True,
        text=True,
        check=False,
    )
    combined = (result.stdout or "") + (result.stderr or "")
    if result.returncode != 0:
        raise RuntimeError(f"stripe {' '.join(args)} failed: {combined[:500]}")
    # CLI may prefix a human line before JSON
    start = combined.find("{")
    if start < 0:
        raise RuntimeError(f"No JSON in stripe output: {combined[:300]}")
    obj, _end = json.JSONDecoder().raw_decode(combined[start:])
    return obj


def confirm_account() -> None:
    listed = subprocess.run(
        ["stripe", "config", "--list"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    match = re.search(r"account_id\s*=\s*'([^']+)'", listed)
    if not match or match.group(1) != REQUIRED_ACCOUNT:
        raise SystemExit(
            f"Refusing to create prices: expected {REQUIRED_ACCOUNT}, got {match.group(1) if match else 'unknown'}",
        )


def create_onetime_price(name: str, unit_amount: int) -> str:
    product = stripe_json(["products", "create", "-d", f"name={name}"])
    price = stripe_json(
        [
            "prices",
            "create",
            "-d",
            f"product={product['id']}",
            "-d",
            f"unit_amount={unit_amount}",
            "-d",
            "currency=usd",
            "-d",
            "tax_behavior=inclusive",
        ],
    )
    if price.get("livemode"):
        raise RuntimeError(f"Refusing live price for {name}")
    if price.get("tax_behavior") != "inclusive":
        raise RuntimeError(f"Expected tax_behavior inclusive for {name}")
    return price["id"]


def merge_env(updates: dict[str, str]) -> None:
    text = ENV_PATH.read_text(encoding="utf-8")
    for key, val in updates.items():
        line = f'{key}="{val}"'
        pattern = re.compile(rf"^{re.escape(key)}=.*$", re.M)
        if pattern.search(text):
            text = pattern.sub(line, text)
        else:
            if not text.endswith("\n"):
                text += "\n"
            text += line + "\n"
    ENV_PATH.write_text(text, encoding="utf-8")


def main() -> None:
    confirm_account()
    updates: dict[str, str] = {}
    for name, amount, env_key in PRODUCTS:
        price_id = create_onetime_price(name, amount)
        updates[env_key] = price_id
        print(f"Created {env_key} ({name})", file=sys.stderr)
    merge_env(updates)
    print(f"Updated {len(updates)} variables in {ENV_PATH}", file=sys.stderr)


if __name__ == "__main__":
    main()
