import argparse
import json

from pathlib import Path

from app.models.model_registry import ModelRegistry
from app.services.inference import run_inference

parser = argparse.ArgumentParser()

parser.add_argument(
    "--model",
    choices=["V1", "V3"],
    default="V1"
)

args = parser.parse_args()

BASE = Path(__file__).resolve().parent

DATASET_ID = "ac4e9ac4-d827-4079-a1a9-048d12a29c80"

folder = BASE / "storage" / "uploads" / DATASET_ID

def progress(info):

    print(
        f"{info['model']} | "
        f"Tile {info['completed_tiles']}/{info['total_tiles']} | "
        f"Pixels {info['processed_pixels']}/"
        f"{info['total_eligible_pixels']} | "
        f"{info['progress_pct']:.2f}% | "
        f"RAM {info['rss_mib']} MiB",
        flush=True
    )

print("=" * 65)
print("TERRASPECTRA - FULL IMAGE TILED INFERENCE")
print("=" * 65)

registry = ModelRegistry(BASE)
registry.load()

result = run_inference(
    folder=folder,
    registry=registry,
    model_id=args.model,
    progress_callback=progress
)

print("\n" + "=" * 65)
print("FULL IMAGE INFERENCE RESULTS")
print("=" * 65)

print(json.dumps(result, indent=2))

print("\nFULL IMAGE INFERENCE COMPLETED")
