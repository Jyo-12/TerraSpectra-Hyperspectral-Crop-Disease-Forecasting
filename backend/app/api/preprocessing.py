import json, threading, shutil, tempfile
from uuid import UUID
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse
from spectral.io import envi
from app.api.uploads import lookup
from app.services.preprocessing import preprocess
router=APIRouter(prefix='/api/v1/preprocessing',tags=['Preprocessing'])
lock=threading.Lock()

@router.post('/{dataset_id}/run')
def run(dataset_id:UUID, request:Request):
    manager = request.app.state.job_manager
    with manager.lock:
        if manager.dataset_busy(dataset_id):
            raise HTTPException(409, "Dataset has an active inference job")
        if not lock.acquire(blocking=False): raise HTTPException(409,'Preprocessing already running')
        try:
            folder=lookup(dataset_id); dest=folder/'preprocessing'
            if (folder/'predictions').exists(): raise HTTPException(409,'Existing predictions protected; upload a new dataset to reprocess')
            meta=json.loads((folder/'metadata.json').read_text(encoding='utf-8'))
            if shutil.disk_usage(folder).free < meta['height']*meta['width']*32+64*1024**2: raise HTTPException(507,'Insufficient disk space')
            with tempfile.TemporaryDirectory(dir=folder) as tmp:
                from pathlib import Path
                work=Path(tmp)/'result'; work.mkdir()
                image=envi.open(str(folder/'cube.hdr'),str(folder/'cube.dat'))
                cube=image.open_memmap(interleave='bip',writable=False)
                try: result=preprocess(cube,request.app.state.registry.config['wavelengths_nm'],work)
                finally: del cube,image
                result['dataset_id']=str(dataset_id)
                (work/'summary.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
                if dest.exists(): shutil.rmtree(dest)
                work.rename(dest)
            return result
        finally: lock.release()

def output(dataset_id,name):
    p=lookup(dataset_id)/'preprocessing'/name
    if not p.is_file(): raise HTTPException(404,'Run preprocessing first')
    return p

@router.get('/{dataset_id}/summary')
def summary(dataset_id:UUID):
    return json.loads(output(dataset_id,'summary.json').read_text(encoding='utf-8'))

@router.get('/{dataset_id}/mask')
def mask(dataset_id:UUID): return FileResponse(output(dataset_id,'mask.png'),media_type='image/png')

@router.get('/{dataset_id}/ndvi')
def ndvi(dataset_id:UUID): return FileResponse(output(dataset_id,'ndvi.png'),media_type='image/png')

@router.get('/{dataset_id}/rgb')
def rgb(dataset_id:UUID): return FileResponse(output(dataset_id,'rgb.png'),media_type='image/png')
