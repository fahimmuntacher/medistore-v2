"""Draws the made-up sample prescriptions and records what the demo reader says about each.

    python scripts/make_samples.py [handwriting-font.ttf]

Run it only to change the samples: new image bytes mean new hashes, so commit the
images and samples.json together.
"""

import hashlib
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT.parent / "web" / "public" / "samples" / "prescriptions"
READINGS = ROOT / "medistore_ai" / "samples" / "samples.json"
INK = (28, 42, 92)
PRINT = (40, 48, 52)

# written: what is on the paper. name/strength/confidence: what the reader makes of it,
# including the kind of slips a real model makes on handwriting.
SAMPLES = [
    {
        "file": "fever-and-cold.png",
        "patient": "Sample Patient A, 29 years",
        "lines": [
            ("Tab. Napa 500 mg", "1 + 1 + 1, after food, 5 days", "Napa", "500 mg", "tablet", 0.97),
            ("Tab. Alatrol 10 mg", "0 + 0 + 1, 7 days", "Alatrol", "10 mg", "tablet", 0.95),
            ("Antazol 0.1% nasal drops", "2 drops, twice daily", "Antazol", "0.1%", "drops", 0.91),
        ],
    },
    {
        "file": "blood-pressure.png",
        "patient": "Sample Patient B, 58 years",
        "lines": [
            ("Tab. Amdocal 5 mg", "0 + 0 + 1, continue", "Amdocl", "5mg", "tablet", 0.84),
            ("Tab. Osartil 50 mg", "1 + 0 + 0, continue", "Osartil", "50", "tablet", 0.9),
            ("Tab. Atova 10 mg", "0 + 0 + 1, at night", "Atova", "10 mg", "tablet", 0.58),
        ],
    },
    {
        "file": "infection.png",
        "patient": "Sample Patient C, 41 years",
        "lines": [
            ("Cap. Moxacil 500 mg", "1 + 1 + 1, 7 days", "Moxacil", "500 mg", "capsule", 0.93),
            ("Tab. Napa 500 mg", "1 + 1 + 1, if fever", "Npa", "500 mg", "tablet", 0.79),
            (
                "Cap. Omeprazole 20 mg",
                "1 + 0 + 1, before food",
                "Omeprazole",
                "20 mg",
                "capsule",
                0.9,
            ),
            ("Tab. Zyrolin 4 mg", "0 + 0 + 1", "Zyrolin", "4 mg", "tablet", 0.44),
        ],
    },
]


def draw(sample: dict, pen_path: str) -> bytes:
    image = Image.new("RGB", (1000, 1250), (253, 253, 250))
    canvas = ImageDraw.Draw(image)
    heading = ImageFont.truetype("arial.ttf", 34)
    small = ImageFont.truetype("arial.ttf", 22)
    pen = ImageFont.truetype(pen_path, 46)
    note = ImageFont.truetype(pen_path, 34)

    canvas.text((70, 60), "Example Clinic, Dhaka", font=heading, fill=PRINT)
    canvas.text((70, 108), "Dr. Example Doctor (not a real person)", font=small, fill=PRINT)
    canvas.line((70, 155, 930, 155), fill=PRINT, width=2)
    canvas.text((70, 180), f"Patient: {sample['patient']}", font=small, fill=PRINT)
    canvas.text((70, 250), "Rx", font=ImageFont.truetype("georgia.ttf", 64), fill=PRINT)

    y = 360
    for written, directions, *_ in sample["lines"]:
        canvas.text((110, y), written, font=pen, fill=INK)
        canvas.text((170, y + 68), directions, font=note, fill=INK)
        y += 165

    canvas.line((70, 1150, 930, 1150), fill=PRINT, width=2)
    canvas.text(
        (70, 1170),
        "MADE-UP SAMPLE FOR TESTING. NOT A PRESCRIPTION.",
        font=small,
        fill=(170, 40, 40),
    )
    path = IMAGES / sample["file"]
    image.save(path, optimize=True)
    return path.read_bytes()


def main() -> None:
    pen_path = sys.argv[1] if len(sys.argv) > 1 else "Inkfree.ttf"
    IMAGES.mkdir(parents=True, exist_ok=True)
    readings = [
        {
            "file": sample["file"],
            "sha256": hashlib.sha256(draw(sample, pen_path)).hexdigest(),
            "lines": [
                {
                    "rawText": f"{written}, {directions}",
                    "name": name,
                    "strength": strength,
                    "dosageForm": form,
                    "directions": directions,
                    "confidence": confidence,
                }
                for written, directions, name, strength, form, confidence in sample["lines"]
            ],
        }
        for sample in SAMPLES
    ]
    READINGS.write_text(json.dumps(readings, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
