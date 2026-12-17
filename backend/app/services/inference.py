import gc
import json
import time
import shutil
import tempfile

from pathlib import Path

import numpy as np
import psutil
import torch

from spectral.io import envi


TILE_SIZE = 128
HALO = 3
BATCH_SIZE = 4
CPU_THREADS = 2
MIN_AVAILABLE_RAM_MIB = 350

BACKGROUND = -1
UNCLASSIFIED = -2


def available_ram_mib():
    return psutil.virtual_memory().available / 1024**2


def check_memory():
    if available_ram_mib() < MIN_AVAILABLE_RAM_MIB:
        raise MemoryError(
            "Insufficient available system memory."
        )


def run_inference(
    folder,
    registry,
    model_id="V1",
    progress_callback=None
):
    folder = Path(folder)

    if model_id not in registry.models:
        raise ValueError(f"Unknown model: {model_id}")

    torch.set_num_threads(CPU_THREADS)

    check_memory()

    process = psutil.Process()

    start = time.perf_counter()

    image = envi.open(
        str(folder / "cube.hdr"),
        str(folder / "cube.dat")
    )

    cube = image.open_memmap(
        interleave="bip",
        writable=False
    )

    height, width, bands = cube.shape

    if bands != 204:
        raise ValueError("Expected 204 spectral bands")

    preprocessing = folder / "preprocessing"

    eligible = np.load(
        preprocessing / "eligible_mask.npy",
        mmap_mode="r"
    )

    summary = json.loads(
        (preprocessing / "summary.json").read_text(
            encoding="utf-8"
        )
    )

    if eligible.shape != (height, width):
        raise ValueError("Eligible mask shape mismatch")

    total_eligible = int(np.count_nonzero(eligible))

    if total_eligible == 0:
        raise ValueError("No eligible vegetation pixels")

    if total_eligible != summary["eligible_inference_pixels"]:
        raise ValueError("Preprocessing count mismatch")

    output_root = folder / "predictions"
    output_root.mkdir(parents=True, exist_ok=True)

    destination = output_root / model_id

    required_bytes = height * width * 5 + 64 * 1024**2

    if shutil.disk_usage(output_root).free < required_bytes:
        raise OSError("Insufficient output disk space")

    processed = 0
    healthy = 0
    symptomatic = 0

    peak_rss = process.memory_info().rss / 1024**2
    minimum_available = available_ram_mib()

    total_tiles = (
        ((height + TILE_SIZE - 1) // TILE_SIZE)
        * ((width + TILE_SIZE - 1) // TILE_SIZE)
    )

    completed_tiles = 0

    with tempfile.TemporaryDirectory(
        dir=output_root
    ) as temporary:

        work = Path(temporary)

        class_grid = np.lib.format.open_memmap(
            work / "classification_grid.npy",
            mode="w+",
            dtype=np.int8,
            shape=(height, width)
        )

        score_grid = np.lib.format.open_memmap(
            work / "symptomatic_scores.npy",
            mode="w+",
            dtype=np.float32,
            shape=(height, width)
        )

        class_grid[:] = BACKGROUND
        class_grid[eligible.astype(bool)] = UNCLASSIFIED

        score_grid[:] = np.nan

        try:

            with torch.inference_mode():

                for r0 in range(0, height, TILE_SIZE):

                    for c0 in range(0, width, TILE_SIZE):

                        check_memory()

                        r1 = min(r0 + TILE_SIZE, height)
                        c1 = min(c0 + TILE_SIZE, width)

                        hr0 = max(0, r0 - HALO)
                        hc0 = max(0, c0 - HALO)

                        hr1 = min(height, r1 + HALO)
                        hc1 = min(width, c1 + HALO)

                        core_mask = eligible[r0:r1, c0:c1]

                        coords = np.argwhere(core_mask)

                        if len(coords):

                            coords[:, 0] += r0
                            coords[:, 1] += c0

                            tile = np.array(
                                cube[hr0:hr1, hc0:hc1, :],
                                dtype=np.float32,
                                copy=True
                            )

                            for i in range(
                                0, len(coords), BATCH_SIZE
                            ):

                                batch_coords = coords[
                                    i:i+BATCH_SIZE
                                ]

                                patches = []

                                for r, c in batch_coords:

                                    rr = r - hr0
                                    cc = c - hc0

                                    patch = tile[
                                        rr-HALO:rr+HALO+1,
                                        cc-HALO:cc+HALO+1,
                                        :
                                    ]

                                    if patch.shape != (7, 7, 204):
                                        raise ValueError(
                                            "Invalid patch dimensions"
                                        )

                                    if not np.isfinite(patch).all():
                                        raise ValueError(
                                            "Nonfinite spectral patch"
                                        )

                                    patches.append(
                                        patch.transpose(2, 0, 1)
                                    )

                                batch = torch.from_numpy(
                                    np.stack(patches)
                                ).unsqueeze(1)

                                scores, classes = registry.predict(
                                    model_id, batch
                                )

                                scores = (
                                    scores.cpu().numpy().reshape(-1)
                                )

                                classes = (
                                    classes.cpu().numpy().reshape(-1)
                                )

                                if len(scores) != len(batch_coords):
                                    raise RuntimeError(
                                        "Score count mismatch"
                                    )

                                if len(classes) != len(batch_coords):
                                    raise RuntimeError(
                                        "Class count mismatch"
                                    )

                                if not np.isfinite(scores).all():
                                    raise RuntimeError(
                                        "Nonfinite prediction scores"
                                    )

                                if not (
                                    (scores >= 0) & (scores <= 1)
                                ).all():
                                    raise RuntimeError(
                                        "Invalid prediction scores"
                                    )

                                if not np.isin(classes, [0, 1]).all():
                                    raise RuntimeError(
                                        "Invalid prediction classes"
                                    )

                                rows = batch_coords[:, 0]
                                cols = batch_coords[:, 1]

                                if not (
                                    class_grid[rows, cols]
                                    == UNCLASSIFIED
                                ).all():
                                    raise RuntimeError(
                                        "Duplicate pixel prediction"
                                    )

                                class_grid[rows, cols] = classes
                                score_grid[rows, cols] = scores

                                healthy += int(
                                    (classes == 0).sum()
                                )

                                symptomatic += int(
                                    (classes == 1).sum()
                                )

                                processed += len(classes)

                                peak_rss = max(
                                    peak_rss,
                                    process.memory_info().rss
                                    / 1024**2
                                )

                                minimum_available = min(
                                    minimum_available,
                                    available_ram_mib()
                                )

                                check_memory()

                                del batch, patches
                                del scores, classes, patch

                            del tile

                        completed_tiles += 1

                        class_grid.flush()
                        score_grid.flush()

                        progress = {
                            "model": model_id,
                            "completed_tiles": completed_tiles,
                            "total_tiles": total_tiles,
                            "processed_pixels": processed,
                            "total_eligible_pixels": total_eligible,
                            "progress_pct": round(
                                processed / total_eligible * 100, 2
                            ),
                            "rss_mib": round(
                                process.memory_info().rss / 1024**2,
                                2
                            ),
                            "available_ram_mib": round(
                                available_ram_mib(), 2
                            )
                        }

                        if progress_callback:
                            progress_callback(progress)

            if processed != total_eligible:
                raise RuntimeError("Incomplete inference")

            if healthy + symptomatic != processed:
                raise RuntimeError("Prediction count mismatch")

            classified = (
                (class_grid == 0) | (class_grid == 1)
            )

            if not np.array_equal(
                classified, eligible.astype(bool)
            ):
                raise RuntimeError("Spatial coverage mismatch")

            if not np.isfinite(score_grid[classified]).all():
                raise RuntimeError("Missing classified scores")

            elapsed = time.perf_counter() - start

            result = {
                "status": "completed",
                "dataset_id": folder.name,
                "model": model_id,
                "device": "cpu",
                "height": height,
                "width": width,
                "spectral_bands": bands,
                "total_pixels": height * width,
                "vegetation_pixels": summary["vegetation_pixels"],
                "classified_pixels": processed,
                "healthy_pixels": healthy,
                "symptomatic_pixels": symptomatic,
                "unclassified_vegetation_pixels":
                    summary["unclassified_vegetation_pixels"],
                "background_pixels": summary["background_pixels"],
                "healthy_pct": healthy / processed * 100,
                "symptomatic_pct": symptomatic / processed * 100,
                "decision_threshold":
                    float(registry.models[model_id][3]),
                "tile_size": TILE_SIZE,
                "halo_radius": HALO,
                "batch_size": BATCH_SIZE,
                "cpu_threads": CPU_THREADS,
                "total_tiles": total_tiles,
                "completed_tiles": completed_tiles,
                "inference_seconds": round(elapsed, 4),
                "patches_per_second": round(
                    processed / elapsed, 2
                ),
                "sampled_peak_rss_mib": round(peak_rss, 2),
                "minimum_available_ram_mib": round(
                    minimum_available, 2
                ),
                "spatial_coverage_exact": True,
                "class_mapping": {
                    "-2": "Unprocessed eligible pixel",
                    "-1": "Excluded pixel",
                    "0": "Predicted healthy",
                    "1": "Predicted symptomatic"
                },
                "score_calibrated": False,
                "coordinate_system": "image_pixel_coordinates"
            }

            class_grid.flush()
            score_grid.flush()

            (work / "summary.json").write_text(
                json.dumps(result, indent=2),
                encoding="utf-8"
            )

        finally:

            del class_grid, score_grid
            gc.collect()

        destination.mkdir(parents=True, exist_ok=True)

        for filename in [
            "classification_grid.npy",
            "symptomatic_scores.npy",
            "summary.json"
        ]:

            (work / filename).replace(
                destination / filename
            )

    del cube, image, eligible
    gc.collect()

    return result
