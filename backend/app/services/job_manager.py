import json
import logging
import threading

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID, uuid4

from app.services.inference import run_inference

from app.services.visualization import (
    generate_visualizations,
    generate_model_comparison
)


logger = logging.getLogger(__name__)

ACTIVE_STATES = {
    "queued",
    "running",
    "visualizing"
}


class JobCancelled(Exception):
    pass


def timestamp():
    return datetime.now(timezone.utc).isoformat()


class JobManager:

    def __init__(self, base, registry):

        self.base = Path(base)
        self.registry = registry

        self.root = self.base / "storage" / "jobs"
        self.root.mkdir(parents=True, exist_ok=True)

        self.lock = threading.RLock()

        self.executor = ThreadPoolExecutor(
            max_workers=1,
            thread_name_prefix="terraspectra"
        )

        self.jobs = {}
        self.futures = {}
        self.closed = False

        self._restore_jobs()

    def _persist(self, job):

        destination = self.root / f"{job['job_id']}.json"

        temporary = destination.with_suffix(".tmp")

        temporary.write_text(
            json.dumps(job, indent=2),
            encoding="utf-8"
        )

        temporary.replace(destination)

    def _restore_jobs(self):

        for path in self.root.glob("*.json"):

            try:

                job = json.loads(
                    path.read_text(encoding="utf-8")
                )

                if job["status"] in ACTIVE_STATES:

                    job["status"] = "interrupted"
                    job["error"] = "Previous server session ended"
                    job["updated_at"] = timestamp()

                    self._persist(job)

                self.jobs[job["job_id"]] = job

            except Exception:

                logger.exception(
                    "Unable to restore job metadata: %s",
                    path.name
                )

    def _update(self, job_id, **changes):

        with self.lock:

            job = self.jobs[job_id]

            job.update(changes)
            job["updated_at"] = timestamp()

            self._persist(job)

            return dict(job)

    def _dataset_folder(self, dataset_id):

        dataset_id = str(UUID(str(dataset_id)))

        folder = (
            self.base / "storage" / "uploads" / dataset_id
        )

        if not (folder / "metadata.json").is_file():
            raise FileNotFoundError("Dataset not found")

        return folder

    def _prediction_available(self, folder, model):

        prediction = folder / "predictions" / model

        required = [
            "classification_grid.npy",
            "symptomatic_scores.npy",
            "summary.json"
        ]

        if not all(
            (prediction / name).is_file()
            for name in required
        ):
            return False

        try:

            summary = json.loads(
                (prediction / "summary.json").read_text(
                    encoding="utf-8"
                )
            )

            preprocessing = json.loads(
                (
                    folder / "preprocessing" / "summary.json"
                ).read_text(encoding="utf-8")
            )

            return (
                summary["status"] == "completed"
                and summary["model"] == model
                and summary["dataset_id"] == folder.name
                and summary["spatial_coverage_exact"] is True
                and summary["classified_pixels"]
                    == preprocessing["eligible_inference_pixels"]
                and summary["decision_threshold"]
                    == float(self.registry.models[model][3])
            )

        except (OSError, ValueError, KeyError, TypeError):

            return False

    def _visualization_available(self, folder, model):

        if not self._prediction_available(folder, model):
            return False

        prediction = folder / "predictions" / model
        output = prediction / "visualizations"

        required = [
            "rgb.png",
            "vegetation_mask.png",
            "classification_mask.png",
            "disease_overlay.png",
            "combined_prediction.png",
            "symptomatic_heatmap.png",
            "threshold_relative_heatmap.png",
            "prediction.json",
            "prediction_grid.json"
        ]

        if not all(
            (output / name).is_file()
            for name in required
        ):
            return False

        try:

            metadata = json.loads(
                (output / "prediction.json").read_text(
                    encoding="utf-8"
                )
            )

            summary = json.loads(
                (prediction / "summary.json").read_text(
                    encoding="utf-8"
                )
            )

            return (
                metadata["visualization_status"] == "completed"
                and metadata["model"] == model
                and metadata["classified_pixels"]
                    == summary["classified_pixels"]
                and metadata["symptomatic_pixels"]
                    == summary["symptomatic_pixels"]
                and metadata["healthy_pixels"]
                    == summary["healthy_pixels"]
            )

        except (OSError, ValueError, KeyError, TypeError):

            return False

    def submit(self, dataset_id, model="V1"):

        if model not in {"V1", "V3"}:
            raise ValueError("Unsupported model")

        with self.lock:
            folder = self._dataset_folder(dataset_id)
            dataset_id = folder.name

            if not (
                folder / "preprocessing" / "summary.json"
            ).is_file():
                raise ValueError("Dataset preprocessing is required")

            if self.closed:
                raise RuntimeError("Job manager is shutting down")

            for job in self.jobs.values():

                if (
                    job["dataset_id"] == dataset_id
                    and job["model"] == model
                    and job["status"] in ACTIVE_STATES
                ):

                    return dict(job)

            job_id = str(uuid4())

            cached = self._visualization_available(
                folder, model
            )

            job = {
                "job_id": job_id,
                "dataset_id": dataset_id,
                "model": model,
                "status": "completed" if cached else "queued",
                "progress_pct": 100.0 if cached else 0.0,
                "cached": cached,
                "processed_pixels": 0,
                "total_eligible_pixels": 0,
                "completed_tiles": 0,
                "total_tiles": 0,
                "cancel_requested": False,
                "created_at": timestamp(),
                "updated_at": timestamp(),
                "error": None,
                "result": None
            }

            if cached:

                result = json.loads(
                    (
                        folder / "predictions" / model
                        / "summary.json"
                    ).read_text(encoding="utf-8")
                )

                job.update({
                    "result": result,
                    "processed_pixels":
                        result["classified_pixels"],
                    "total_eligible_pixels":
                        result["classified_pixels"],
                    "completed_tiles":
                        result["completed_tiles"],
                    "total_tiles":
                        result["total_tiles"]
                })

            self.jobs[job_id] = job
            self._persist(job)

            if not cached:

                future = self.executor.submit(
                    self._execute,
                    job_id
                )

                self.futures[job_id] = future

                future.add_done_callback(
                    lambda _: self._forget_future(job_id)
                )

            return dict(job)

    def _forget_future(self, job_id):

        with self.lock:
            self.futures.pop(job_id, None)

    def _check_cancelled(self, job_id):

        with self.lock:

            if self.jobs[job_id]["cancel_requested"]:
                raise JobCancelled()

    def _progress(self, job_id, info):

        self._check_cancelled(job_id)

        self._update(
            job_id,
            progress_pct=min(
                95.0,
                info["progress_pct"] * 0.95
            ),
            processed_pixels=info["processed_pixels"],
            total_eligible_pixels=info["total_eligible_pixels"],
            completed_tiles=info["completed_tiles"],
            total_tiles=info["total_tiles"],
            rss_mib=info["rss_mib"],
            available_ram_mib=info["available_ram_mib"]
        )

    def _execute(self, job_id):

        try:

            self._check_cancelled(job_id)

            job = self.get(job_id)

            folder = self._dataset_folder(
                job["dataset_id"]
            )

            model = job["model"]

            self._update(
                job_id,
                status="running",
                started_at=timestamp()
            )

            if self._prediction_available(folder, model):

                result = json.loads(
                    (
                        folder / "predictions" / model
                        / "summary.json"
                    ).read_text(encoding="utf-8")
                )

            else:

                result = run_inference(
                    folder=folder,
                    registry=self.registry,
                    model_id=model,
                    progress_callback=lambda info:
                        self._progress(job_id, info)
                )

            self._check_cancelled(job_id)

            self._update(
                job_id,
                status="visualizing",
                progress_pct=95.0
            )

            if not self._visualization_available(
                folder, model
            ):

                generate_visualizations(
                    folder, model
                )

            self._check_cancelled(job_id)

            if (
                self._prediction_available(folder, "V1")
                and self._prediction_available(folder, "V3")
            ):

                generate_model_comparison(folder)

            with self.lock:

                self._check_cancelled(job_id)

                self._update(
                    job_id,
                    status="completed",
                    progress_pct=100.0,
                    processed_pixels=result["classified_pixels"],
                    total_eligible_pixels=result["classified_pixels"],
                    completed_tiles=result["completed_tiles"],
                    total_tiles=result["total_tiles"],
                    result=result,
                    completed_at=timestamp()
                )

        except JobCancelled:

            self._update(
                job_id,
                status="cancelled",
                completed_at=timestamp()
            )

        except Exception as error:

            logger.exception(
                "Inference job failed: %s",
                job_id
            )

            self._update(
                job_id,
                status="failed",
                error=str(error),
                completed_at=timestamp()
            )

    def get(self, job_id):

        job_id = str(UUID(str(job_id)))

        with self.lock:

            if job_id not in self.jobs:
                raise KeyError("Job not found")

            return dict(self.jobs[job_id])

    def list_jobs(self, dataset_id=None):

        with self.lock:

            jobs = list(self.jobs.values())

            if dataset_id is not None:

                jobs = [
                    job for job in jobs
                    if job["dataset_id"] == str(dataset_id)
                ]

            jobs.sort(
                key=lambda job: job["created_at"],
                reverse=True
            )

            return [dict(job) for job in jobs]

    def cancel(self, job_id):

        with self.lock:

            job = self.get(job_id)
            job_id = job["job_id"]

            if job["status"] not in ACTIVE_STATES:
                return job

            self._update(
                job_id,
                cancel_requested=True
            )

            future = self.futures.get(job_id)

            if future is not None and future.cancel():

                return self._update(
                    job_id,
                    status="cancelled",
                    completed_at=timestamp()
                )

            return self.get(job_id)

    def dataset_busy(self, dataset_id):

        with self.lock:

            return any(
                job["dataset_id"] == str(dataset_id)
                and job["status"] in ACTIVE_STATES
                for job in self.jobs.values()
            )

    def shutdown(self):

        with self.lock:

            self.closed = True

            active = [
                job["job_id"]
                for job in self.jobs.values()
                if job["status"] in ACTIVE_STATES
            ]

            for job_id in active:
                self.cancel(job_id)

        self.executor.shutdown(
            wait=True,
            cancel_futures=True
        )
