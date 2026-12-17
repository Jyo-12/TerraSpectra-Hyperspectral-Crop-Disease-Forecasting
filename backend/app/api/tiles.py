import json, shutil, threading
from uuid import UUID
from fastapi import APIRouter, HTTPException, Query, Request
from spectral.io import envi
from app.api.uploads import lookup
from app.services.tiling import plan, validate_stitch
router=APIRouter(prefix='/api/v1/tiles',tags=['Tiles'])
lock=threading.Lock()

@router.get('/{dataset_id}/plan')
def tile_plan(dataset_id:UUID, tile_size:int=Query(128,ge=64,le=256)):
    folder=lookup(dataset_id); m=json.loads((folder/'metadata.json').read_text(encoding='utf-8'))
    return dict(dataset_id=str(dataset_id),**plan((m['height'],m['width'],m['spectral_bands']),tile_size))

@router.post('/{dataset_id}/validate')
def tile_validate(dataset_id:UUID,request:Request,tile_size:int=Query(128,ge=64,le=256)):
    manager = request.app.state.job_manager
    with manager.lock:
        if manager.dataset_busy(dataset_id):
            raise HTTPException(409, "Dataset has an active inference job")
        if not lock.acquire(blocking=False): raise HTTPException(409,'Another tiling validation is running')
        try:
            folder=lookup(dataset_id)
            if shutil.disk_usage(folder).free < (folder/'cube.dat').stat().st_size+64*1024**2: raise HTTPException(507,'Insufficient scratch disk space')
            cube=envi.open(str(folder/'cube.hdr'),str(folder/'cube.dat'))
            mapped=cube.open_memmap(interleave='bip',writable=False)
            try: result=validate_stitch(mapped,folder,tile_size)
            finally: del mapped,cube
            result['dataset_id']=str(dataset_id)
            temp=folder/'tiling_summary.tmp'; temp.write_text(json.dumps(result,indent=2),encoding='utf-8'); temp.replace(folder/'tiling_summary.json')
            return result
        finally: lock.release()

@router.get('/{dataset_id}/summary')
def tile_summary(dataset_id:UUID):
    path=lookup(dataset_id)/'tiling_summary.json'
    if not path.is_file(): raise HTTPException(404,'Run tiling validation first')
    return json.loads(path.read_text(encoding='utf-8'))
