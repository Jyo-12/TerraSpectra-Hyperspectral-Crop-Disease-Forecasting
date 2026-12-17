import json
import shutil

from pathlib import Path

import numpy as np

from PIL import Image


COLORS = {
    "healthy": (34, 197, 94, 255),
    "symptomatic": (239, 68, 68, 255),
    "unclassified": (250, 204, 21, 255),
    "background": (0, 0, 0, 0),
    "v1_healthy_v3_symptomatic": (249, 115, 22, 255),
    "v1_symptomatic_v3_healthy": (168, 85, 247, 255)
}


def write_json(path, data):

    path.write_text(
        json.dumps(data, indent=2, allow_nan=False),
        encoding="utf-8"
    )


def save_rgba(array, path):

    Image.fromarray(
        array.astype(np.uint8),
        mode="RGBA"
    ).save(path)


def load_inputs(folder, model_id):

    folder = Path(folder)

    preprocessing = folder / "preprocessing"
    prediction = folder / "predictions" / model_id

    classes = np.load(
        prediction / "classification_grid.npy",
        mmap_mode="r"
    )

    scores = np.load(
        prediction / "symptomatic_scores.npy",
        mmap_mode="r"
    )

    eligible = np.load(
        preprocessing / "eligible_mask.npy",
        mmap_mode="r"
    ).astype(bool)

    summary = json.loads(
        (prediction / "summary.json").read_text(
            encoding="utf-8"
        )
    )

    with Image.open(preprocessing / "rgb.png") as image:
        rgb = image.convert("RGB")

    with Image.open(preprocessing / "mask.png") as image:
        vegetation = np.asarray(
            image.convert("L")
        ) > 0

    height, width = classes.shape

    if rgb.size != (width, height):
        raise ValueError("RGB dimensions mismatch")

    if not (
        classes.shape
        == scores.shape
        == eligible.shape
        == vegetation.shape
    ):
        raise ValueError("Spatial dimensions mismatch")

    if np.any(eligible & ~vegetation):
        raise ValueError("Vegetation mask encoding mismatch")

    if np.count_nonzero(vegetation) != summary["vegetation_pixels"]:
        raise ValueError("Vegetation pixel count mismatch")

    return (
        classes,
        scores,
        eligible,
        vegetation,
        rgb,
        summary
    )


def create_score_heatmap(scores, eligible):

    height, width = scores.shape

    rgba = np.zeros(
        (height, width, 4),
        dtype=np.uint8
    )

    values = scores[eligible].astype(np.float32)

    # Fixed 0-1 score scale, shared by both models.
    anchors = np.array(
        [0.0, 0.25, 0.5, 0.75, 1.0]
    )

    palette = np.array([
        [15, 23, 42],
        [37, 99, 235],
        [250, 204, 21],
        [249, 115, 22],
        [239, 68, 68]
    ])

    for channel in range(3):

        rgba[:, :, channel][eligible] = np.interp(
            values,
            anchors,
            palette[:, channel]
        ).astype(np.uint8)

    rgba[:, :, 3][eligible] = 255

    return rgba


def generate_visualizations(folder, model_id):

    folder = Path(folder)

    (
        classes,
        scores,
        eligible,
        vegetation,
        rgb,
        summary
    ) = load_inputs(folder, model_id)

    output = (
        folder / "predictions"
        / model_id / "visualizations"
    )

    output.mkdir(
        parents=True,
        exist_ok=True
    )

    height, width = classes.shape

    healthy = eligible & (classes == 0)
    symptomatic = eligible & (classes == 1)

    unclassified = vegetation & ~eligible

    # Classification mask
    rgba = np.zeros(
        (height, width, 4),
        dtype=np.uint8
    )

    rgba[healthy] = COLORS["healthy"]
    rgba[symptomatic] = COLORS["symptomatic"]
    rgba[unclassified] = COLORS["unclassified"]

    save_rgba(
        rgba,
        output / "classification_mask.png"
    )

    # Transparent prediction overlay
    overlay = rgba.copy()

    overlay[:, :, 3][healthy] = 100
    overlay[:, :, 3][symptomatic] = 210
    overlay[:, :, 3][unclassified] = 160

    save_rgba(
        overlay,
        output / "disease_overlay.png"
    )

    # RGB combined prediction
    combined = Image.alpha_composite(
        rgb.convert("RGBA"),
        Image.fromarray(overlay, mode="RGBA")
    )

    combined.convert("RGB").save(
        output / "combined_prediction.png"
    )

    # Continuous model score heatmap
    heatmap = create_score_heatmap(
        scores,
        eligible
    )

    save_rgba(
        heatmap,
        output / "symptomatic_heatmap.png"
    )

    # Threshold-relative score visualization.
    # Values above the model threshold are clipped.
    threshold = float(summary["decision_threshold"])

    relative_scores = np.zeros(
        classes.shape,
        dtype=np.float32
    )

    relative_scores[eligible] = np.clip(
        scores[eligible] / threshold,
        0,
        1
    )

    relative_heatmap = create_score_heatmap(
        relative_scores,
        eligible
    )

    save_rgba(
        relative_heatmap,
        output / "threshold_relative_heatmap.png"
    )

    # Reuse existing preprocessing outputs
    shutil.copy2(
        folder / "preprocessing" / "rgb.png",
        output / "rgb.png"
    )

    shutil.copy2(
        folder / "preprocessing" / "mask.png",
        output / "vegetation_mask.png"
    )

    # Visualization grid distinguishes excluded classes
    grid = np.full(
        classes.shape,
        -1,
        dtype=np.int8
    )

    grid[unclassified] = -2
    grid[healthy] = 0
    grid[symptomatic] = 1

    grid_data = {
        "observation_id": folder.name,
        "model": model_id,
        "width": width,
        "height": height,
        "coordinate_system": "image_pixel_coordinates",
        "row_origin": "top",
        "column_origin": "left",
        "class_mapping": {
            "-2": "Unclassified vegetation",
            "-1": "Background",
            "0": "Predicted healthy",
            "1": "Predicted symptomatic"
        },
        "classification_grid": grid.tolist()
    }

    write_json(
        output / "prediction_grid.json",
        grid_data
    )

    metadata = dict(summary)

    metadata.update({
        "observation_id": folder.name,
        "visualization_status": "completed",
        "healthy_percentage": summary["healthy_pct"],
        "symptomatic_percentage": summary["symptomatic_pct"],
        "score_min": float(scores[eligible].min()),
        "score_max": float(scores[eligible].max()),
        "score_mean": float(scores[eligible].mean()),
        "score_calibrated": False,
        "heatmap_scale": [0.0, 1.0],
        "threshold_relative_heatmap": {
            "formula": "clip(score / threshold, 0, 1)",
            "threshold": threshold
        },
        "class_mapping": grid_data["class_mapping"],
        "interpretation": (
            "Model predictions, not confirmed disease severity."
        ),
        "images": {
            "rgb": "rgb.png",
            "vegetation_mask": "vegetation_mask.png",
            "classification_mask": "classification_mask.png",
            "disease_overlay": "disease_overlay.png",
            "combined_prediction": "combined_prediction.png",
            "symptomatic_heatmap": "symptomatic_heatmap.png",
            "threshold_relative_heatmap":
                "threshold_relative_heatmap.png"
        }
    })

    write_json(
        output / "prediction.json",
        metadata
    )

    print(
        f"{model_id} visualization completed",
        flush=True
    )

    print("Output:", output)

    return metadata


def generate_model_comparison(folder):

    folder = Path(folder)

    v1 = np.load(
        folder / "predictions" / "V1"
        / "classification_grid.npy",
        mmap_mode="r"
    )

    v3 = np.load(
        folder / "predictions" / "V3"
        / "classification_grid.npy",
        mmap_mode="r"
    )

    if v1.shape != v3.shape:
        raise ValueError("Model grid dimensions mismatch")

    common = (
        np.isin(v1, [0, 1])
        & np.isin(v3, [0, 1])
    )

    both_healthy = common & (v1 == 0) & (v3 == 0)

    both_symptomatic = common & (v1 == 1) & (v3 == 1)

    v1_healthy_v3_symptomatic = (
        common & (v1 == 0) & (v3 == 1)
    )

    v1_symptomatic_v3_healthy = (
        common & (v1 == 1) & (v3 == 0)
    )

    height, width = v1.shape

    rgba = np.zeros(
        (height, width, 4),
        dtype=np.uint8
    )

    rgba[both_healthy] = COLORS["healthy"]

    rgba[both_symptomatic] = COLORS["symptomatic"]

    rgba[v1_healthy_v3_symptomatic] = (
        COLORS["v1_healthy_v3_symptomatic"]
    )

    rgba[v1_symptomatic_v3_healthy] = (
        COLORS["v1_symptomatic_v3_healthy"]
    )

    output = (
        folder / "predictions" / "comparison"
    )

    output.mkdir(
        parents=True,
        exist_ok=True
    )

    save_rgba(
        rgba,
        output / "disagreement_map.png"
    )

    with Image.open(
        folder / "preprocessing" / "rgb.png"
    ) as image:

        rgb = image.convert("RGBA")

    overlay = rgba.copy()

    overlay[:, :, 3][both_healthy] = 90
    overlay[:, :, 3][both_symptomatic] = 200
    overlay[:, :, 3][v1_healthy_v3_symptomatic] = 230
    overlay[:, :, 3][v1_symptomatic_v3_healthy] = 230

    Image.alpha_composite(
        rgb,
        Image.fromarray(overlay, mode="RGBA")
    ).convert("RGB").save(
        output / "comparison_overlay.png"
    )

    total = int(common.sum())

    if total == 0:
        raise ValueError("No commonly classified pixels")

    agreement = int(
        both_healthy.sum() + both_symptomatic.sum()
    )

    disagreement = total - agreement

    statistics = {
        "agreementPercentage": agreement / total * 100,
        "disagreementPercentage": disagreement / total * 100,
        "classifiedPixels": total,
        "bothHealthy": int(both_healthy.sum()),
        "bothSymptomatic": int(both_symptomatic.sum()),
        "v1HealthyV3Symptomatic":
            int(v1_healthy_v3_symptomatic.sum()),
        "v1SymptomaticV3Healthy":
            int(v1_symptomatic_v3_healthy.sum()),
        "excludedPixels": int(v1.size - total)
    }

    comparison = {
        "status": "completed",
        "observationId": folder.name,
        "width": width,
        "height": height,
        "models": ["V1", "V3"],
        "statistics": statistics,
        "interpretation": (
            "Model agreement does not establish diagnostic accuracy."
        )
    }

    write_json(
        output / "comparison.json",
        comparison
    )

    print("\nMODEL COMPARISON COMPLETED")

    return comparison
