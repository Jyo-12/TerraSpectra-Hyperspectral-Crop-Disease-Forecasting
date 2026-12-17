import numpy as np
from scipy.ndimage import binary_erosion, label
from PIL import Image
from pathlib import Path
import time

def refine(mask):
    # Match legacy scikit-image: 4-connected objects/holes strictly below thresholds.
    labels, _ = label(mask)
    counts = np.bincount(labels.ravel()); counts[0] = 20
    clean = mask & (counts[labels] >= 20)
    labels, _ = label(~clean)
    counts = np.bincount(labels.ravel()); counts[0] = 30
    return clean | (counts[labels] < 30)

def preprocess(cube, wavelengths, out):
    start=time.perf_counter(); out=Path(out)
    h,w,b=cube.shape; wl=np.asarray(wavelengths,float)
    if b!=204 or wl.shape!=(204,): raise ValueError('Expected 204 bands')
    ri,ni=[int(np.argmin(abs(wl-x))) for x in (650,800)]
    rgb_indices=[int(np.argmin(abs(wl-x))) for x in (650,550,450)]
    valid=np.zeros((h,w),bool); ndvi=np.zeros((h,w),np.float32)
    rgb=np.zeros((h,w,3),np.float32)
    for r in range(0,h,128):
        for c in range(0,w,128):
            s=(slice(r,min(r+128,h)),slice(c,min(c+128,w)))
            block=np.asarray(cube[s],dtype=np.float32)
            valid[s]=np.isfinite(block).all(-1)&(block!=0).any(-1)
            red,nir=block[:,:,ri],block[:,:,ni]
            with np.errstate(invalid='ignore',over='ignore',divide='ignore'):
                ndvi[s]=np.divide(nir-red,nir+red,out=np.zeros_like(red),where=abs(nir+red)>1e-6)
            rgb[s]=block[:,:,rgb_indices]
    veg=refine((ndvi>.3)&valid)&valid
    eligible=veg&binary_erosion(valid,structure=np.ones((7,7),bool),border_value=0)
    for name,array in [('valid',valid),('vegetation_mask',veg),('eligible_mask',eligible),('ndvi',ndvi)]:
        np.save(out/f'{name}.npy',array,allow_pickle=False)
    Image.fromarray(veg.astype(np.uint8)*255).save(out/'mask.png')
    preview=np.nan_to_num(ndvi,nan=-1,posinf=1,neginf=-1)
    Image.fromarray((np.clip((preview+1)/2,0,1)*255).astype(np.uint8)).save(out/'ndvi.png')
    for j in range(3):
        v=rgb[:,:,j]; finite=np.isfinite(v)
        if finite.any():
            lo,hi=np.percentile(v[finite],[2,98]); rgb[:,:,j]=np.clip((v-lo)/max(hi-lo,1e-6),0,1)
        else: rgb[:,:,j]=0
    Image.fromarray((np.nan_to_num(rgb,nan=0,posinf=1,neginf=0)*255).astype(np.uint8)).save(out/'rgb.png')
    n=int(veg.sum()); e=int(eligible.sum()); total=h*w
    return dict(status='passed',height=h,width=w,total_pixels=total,valid_pixels=int(valid.sum()),invalid_pixels=total-int(valid.sum()),vegetation_pixels=n,eligible_inference_pixels=e,unclassified_vegetation_pixels=n-e,background_pixels=total-n,vegetation_coverage_pct=100*n/total,red_wavelength_nm=float(wl[ri]),nir_wavelength_nm=float(wl[ni]),ndvi_threshold=.3,patch_size=7,seconds=time.perf_counter()-start)
