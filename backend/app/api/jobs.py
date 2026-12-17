from uuid import UUID
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel


router = APIRouter(
    prefix="/api/v1/jobs",
    tags=["Inference Jobs"]
)


class JobRequest(BaseModel):

    dataset_id: UUID
    model: Literal["V1", "V3"] = "V1"


@router.post("", status_code=202)
def submit_job(payload: JobRequest, request: Request):

    manager = request.app.state.job_manager

    try:

        return manager.submit(
            dataset_id=payload.dataset_id,
            model=payload.model
        )

    except FileNotFoundError as error:

        raise HTTPException(
            status_code=404,
            detail=str(error)
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


@router.get("")
def list_jobs(
    request: Request,
    dataset_id: Optional[UUID] = None
):

    return {
        "jobs": request.app.state.job_manager.list_jobs(
            dataset_id
        )
    }


@router.get("/{job_id}")
def get_job(job_id: UUID, request: Request):

    try:

        return request.app.state.job_manager.get(job_id)

    except KeyError:

        raise HTTPException(
            status_code=404,
            detail="Job not found"
        )


@router.post("/{job_id}/cancel")
def cancel_job(job_id: UUID, request: Request):

    try:

        return request.app.state.job_manager.cancel(job_id)

    except KeyError:

        raise HTTPException(
            status_code=404,
            detail="Job not found"
        )