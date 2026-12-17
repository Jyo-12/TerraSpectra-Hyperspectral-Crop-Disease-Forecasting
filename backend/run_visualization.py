import json

from pathlib import Path

from app.services.visualization import (
    generate_visualizations,
    generate_model_comparison
)

BASE = Path(__file__).resolve().parent

DATASET_ID = "ac4e9ac4-d827-4079-a1a9-048d12a29c80"

folder = BASE / "storage" / "uploads" / DATASET_ID

print("=" * 65)
print("TERRASPECTRA - PREDICTION VISUALIZATION")
print("=" * 65)

for model in ["V1", "V3"]:

    result = generate_visualizations(
        folder,
        model
    )

    print("\nMODEL:", model)

    print(
        "Healthy pixels:",
        result["healthy_pixels"]
    )

    print(
        "Symptomatic pixels:",
        result["symptomatic_pixels"]
    )

    print(
        "Symptomatic percentage:",
        result["symptomatic_pct"]
    )

comparison = generate_model_comparison(folder)

print("\n" + "=" * 65)
print("MODEL COMPARISON RESULTS")
print("=" * 65)

print(json.dumps(comparison, indent=2))

print("\nALL VISUALIZATIONS COMPLETED")
