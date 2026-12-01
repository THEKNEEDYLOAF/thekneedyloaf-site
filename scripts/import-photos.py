#!/usr/bin/env python3
"""Copy bakery photos into images/ using the names menu.json expects.

Looks in /agent/uploads by default, matching the hashed upload filenames.
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "images"

NAMES = {
    "01-cheesy-loaf-crumb": "cheesy-loaf-crumb.jpg",
    "02-loaf-crumb-golden": "loaf-crumb-golden.jpg",
    "03-bagels": "bagels.jpg",
    "04-pepperoni-loaf": "pepperoni-loaf.jpg",
    "05-rolls": "rolls.jpg",
    "06-cranberry-pecan": "cranberry-pecan.jpg",
    "07-cookies": "cookies.jpg",
    "08-scored-loaf": "scored-loaf.jpg",
    "09-two-loaves": "two-loaves.jpg",
    "10-jalapeno-cheddar": "jalapeno-cheddar.jpg",
    "11-sundried-tomato": "sundried-tomato.jpg",
    "12-pumpkin-loaf": "pumpkin-loaf.jpg",
    "13-plain-crumb": "plain-crumb.jpg",
}


def main() -> int:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/agent/uploads")
    if not source.is_dir():
        print(f"No photo folder at {source}")
        return 1
    DEST.mkdir(parents=True, exist_ok=True)
    copied = 0
    for prefix, filename in NAMES.items():
        matches = sorted(source.glob(prefix + "*"))
        if not matches:
            print(f"Missing {prefix}")
            continue
        shutil.copyfile(matches[0], DEST / filename)
        print(f"{matches[0].name} -> images/{filename}")
        copied += 1
    print(f"Copied {copied} of {len(NAMES)}")
    return 0 if copied else 1


if __name__ == "__main__":
    raise SystemExit(main())
