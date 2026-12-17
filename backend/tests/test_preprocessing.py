import numpy as np
from app.services.preprocessing import preprocess, refine

def test_uniform_vegetation(tmp_path):
    wl=np.linspace(397,1004,204); cube=np.full((20,21,204),.2,np.float32)
    cube[:,:,np.argmin(abs(wl-800))]=.8
    r=preprocess(cube,wl,tmp_path)
    assert r['vegetation_pixels']==420
    assert r['eligible_inference_pixels']==14*15
    assert r['unclassified_vegetation_pixels']==210
    assert np.load(tmp_path/'eligible_mask.npy').sum()==210

def test_invalid(tmp_path):
    r=preprocess(np.zeros((9,9,204),np.float32),np.linspace(397,1004,204),tmp_path)
    assert r['invalid_pixels']==81 and r['eligible_inference_pixels']==0

def test_thresholds():
    m=np.zeros((40,40),bool); m[2:6,2:7]=True; m[20:23,20:26]=True
    assert refine(m).sum()==20
