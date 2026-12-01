#!/usr/bin/env python3
"""Write qr/qrcode.png and qr/qrcode.svg for The Kneedy Loaf.

Uses high error correction (H) and a 4-module quiet zone.
The live site URL is not known yet, so the default is a placeholder on the
reserved .example domain. Re-run this once the public address exists:

    python3 scripts/generate-qr.py https://your-real-address.example
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_URL = "https://thekneedyloaf.example/placeholder-replace-with-live-site-url"


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate the site QR code.")
    parser.add_argument(
        "url",
        nargs="?",
        default=DEFAULT_URL,
        help="Address the QR code should open. Defaults to a placeholder.",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=ROOT / "qr",
        help="Output directory (default: qr/ next to the site).",
    )
    args = parser.parse_args()
    url = args.url.strip()
    if not url:
        print("Provide a URL.", file=sys.stderr)
        return 1

    try:
        import segno
    except ImportError:
        print("Install segno first: python3 -m pip install segno", file=sys.stderr)
        return 1

    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    qr = segno.make(url, error="h")
    png_path = out / "qrcode.png"
    svg_path = out / "qrcode.svg"
    # Dark brown on white scans reliably. border=4 is the quiet zone.
    qr.save(png_path, scale=12, border=4, dark="#1A120C", light="#FFFFFF")
    qr.save(
        svg_path,
        border=4,
        dark="#1A120C",
        light="#FFFFFF",
        xmldecl=False,
        svgns=True,
    )
    (out / "ENCODED-URL.txt").write_text(url + "\n", encoding="utf-8")
    print(f"Wrote {png_path}")
    print(f"Wrote {svg_path}")
    if url == DEFAULT_URL or ".example" in url or "placeholder" in url:
        print("This is still a placeholder. Re-run with the live site URL before printing.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
