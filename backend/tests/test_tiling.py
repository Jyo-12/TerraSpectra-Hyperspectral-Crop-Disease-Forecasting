import numpy as np
from app.services.tiling import tiles, plan, validate_stitch

def test_real_dimensions_plan():
    p=plan((512,512,204)); assert p['tile_count']==16
    assert p['max_read_buffer_bytes']==134*134*204*4

def test_odd_dimensions(tmp_path):
    a=np.random.default_rng(42).random((131,137,4),dtype=np.float32)
    a[0,0,0]=np.nan
    r=validate_stitch(a,tmp_path,64)
    assert r['status']=='passed' and r['tile_count']==9
    assert not list(tmp_path.iterdir())

def test_halo():
    ts=list(tiles(512,512,128)); t=ts[5]
    assert (t.hr0,t.hr1,t.hc0,t.hc1)==(125,259,125,259)
