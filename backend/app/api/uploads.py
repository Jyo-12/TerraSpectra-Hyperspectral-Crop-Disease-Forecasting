import json
import shutil
from pathlib import Path
from uuid import UUID, uuid4
import numpy as np
from fastapi import APIRouter, File, UploadFile, HTTPException, Request
from spectral.io import envi

router = APIRouter(prefix='/api/v1/uploads', tags=['Uploads'])
BASE = Path(__file__).resolve().parents[2]
ROOT = BASE / 'storage' / 'uploads'
MAX_DATA = 4 * 1024**3
MAX_HEADER = 1024**2

def save_file(upload, path, limit):
    total = 0
    with path.open('wb') as out:
        while chunk := upload.file.read(1024**2):
            total += len(chunk)
            if total > limit:
                raise HTTPException(413, 'File exceeds size limit')
            out.write(chunk)

def validate(hdr, dat, expected):
    meta = envi.read_envi_header(str(hdr))
    h, w, b = (int(meta[k]) for k in ('lines','samples','bands'))
    offset = int(meta.get('header offset', 0))
    interleave = meta['interleave'].lower()
    if not (7 <= h <= 8192 and 7 <= w <= 8192 and b == 204 and offset >= 0):
        raise ValueError('Unsupported dimensions or header offset')
    if int(meta['data type']) != 4 or int(meta.get('byte order', 0)) not in (0,1) or interleave not in ('bil','bip','bsq'):
        raise ValueError('Expected float32 ENVI BIL/BIP/BSQ with valid byte order')
    if dat.stat().st_size != offset + h*w*b*4:
        raise ValueError('Binary size does not match header')
    wave = np.asarray(meta['wavelength'], dtype=float)
    units = str(meta.get('wavelength units','')).lower().strip()
    if units in ('micrometers','microns','um','Âµm'): wave *= 1000
    elif units not in ('','nanometers','nm','nanometres'): raise ValueError('Unsupported wavelength units')
    expected = np.asarray(expected, dtype=float)
    if wave.shape != (204,) or expected.shape != (204,) or not np.isfinite(wave).all() or not np.all(np.diff(wave)>0) or not np.allclose(wave,expected,rtol=0,atol=0.05):
        raise ValueError('Wavelengths do not match trained models')
    cube = envi.open(str(hdr), str(dat))
    mapped = cube.open_memmap(interleave='bip', writable=False)
    try:
        if mapped.shape != (h,w,b): raise ValueError('Memory map shape mismatch')
    finally:
        del mapped, cube
    return dict(height=h,width=w,spectral_bands=b,interleave=interleave,data_type='float32',size_bytes=dat.stat().st_size,wavelength_min_nm=float(wave[0]),wavelength_max_nm=float(wave[-1]),max_wavelength_error_nm=float(np.max(np.abs(wave-expected))),georeferencing_metadata_present='map info' in meta,validation_status='validated')

@router.post('', status_code=201)
def upload(request: Request, hdr: UploadFile=File(...), dat: UploadFile=File(...)):
    names = [x.filename or '' for x in (hdr,dat)]
    if any('/' in n or '\\' in n or ':' in n for n in names) or not names[0].lower().endswith('.hdr') or not names[1].lower().endswith('.dat') or names[0][:-4].lower()!=names[1][:-4].lower():
        raise HTTPException(422,'Expected matching .hdr and .dat filenames')
    ROOT.mkdir(parents=True,exist_ok=True)
    key = str(uuid4()); folder = ROOT / key; folder.mkdir()
    try:
        save_file(hdr,folder/'cube.hdr',MAX_HEADER)
        save_file(dat,folder/'cube.dat',MAX_DATA)
        result = validate(folder/'cube.hdr',folder/'cube.dat',request.app.state.registry.config['wavelengths_nm'])
        result.update(dataset_id=key,original_header=names[0],original_data=names[1])
        (folder/'metadata.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        return result
    except HTTPException:
        shutil.rmtree(folder,ignore_errors=True); raise
    except (ValueError, KeyError, TypeError, OverflowError) as exc:
        shutil.rmtree(folder,ignore_errors=True); raise HTTPException(422,str(exc)) from exc
    except Exception:
        shutil.rmtree(folder,ignore_errors=True); raise

def lookup(dataset_id):
    folder = ROOT / str(dataset_id)
    if not (folder/'metadata.json').is_file(): raise HTTPException(404,'Dataset not found')
    return folder

@router.get('')
def list_uploads():
    return {'datasets':[json.loads(p.read_text(encoding='utf-8')) for p in sorted(ROOT.glob('*/metadata.json'))]}

@router.get('/{dataset_id}')
def get_upload(dataset_id: UUID):
    return json.loads((lookup(dataset_id)/'metadata.json').read_text(encoding='utf-8'))

@router.delete('/{dataset_id}')
def delete_upload(dataset_id: UUID, request: Request):
    manager = request.app.state.job_manager
    with manager.lock:
        if manager.dataset_busy(dataset_id):
            raise HTTPException(409, "Dataset has an active inference job")
        shutil.rmtree(lookup(dataset_id))
        return {'deleted':str(dataset_id)}
