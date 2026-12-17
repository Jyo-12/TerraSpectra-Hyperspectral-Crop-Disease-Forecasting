from dataclasses import dataclass, asdict
import numpy as np
import tempfile
from pathlib import Path
import time

@dataclass(frozen=True)
class Tile:
    r0:int; r1:int; c0:int; c1:int
    hr0:int; hr1:int; hc0:int; hc1:int
    @property
    def core_in_read(self):
        return (slice(self.r0-self.hr0,self.r1-self.hr0),slice(self.c0-self.hc0,self.c1-self.hc0))

def tiles(height,width,size=128,halo=3):
    if min(height,width,size)<=0 or halo<0: raise ValueError('Invalid dimensions')
    for r in range(0,height,size):
        for c in range(0,width,size):
            r1,c1=min(r+size,height),min(c+size,width)
            yield Tile(r,r1,c,c1,max(0,r-halo),min(height,r1+halo),max(0,c-halo),min(width,c1+halo))

def read_tile(cube,t):
    return np.array(cube[t.hr0:t.hr1,t.hc0:t.hc1,:],dtype=np.float32,copy=True,order='C')

def stitch_core(destination,t,core):
    target=destination[t.r0:t.r1,t.c0:t.c1]
    if target.shape!=core.shape: raise ValueError('Core shape mismatch')
    target[...] = core

def plan(shape,size=128,halo=3):
    h,w,b=shape
    ts=list(tiles(h,w,size,halo))
    peak=max((t.hr1-t.hr0)*(t.hc1-t.hc0)*b*4 for t in ts)
    return dict(height=h,width=w,bands=b,tile_size=size,halo_radius=halo,tile_count=len(ts),max_read_buffer_bytes=peak,full_cube_bytes=h*w*b*4,tiles=[asdict(t) for t in ts])

def validate_stitch(cube,scratch,size=128,halo=3):
    h,w,b=cube.shape; start=time.perf_counter(); p=plan(cube.shape,size,halo)
    visits=np.zeros((h,w),np.uint8); proxy=np.zeros((h,w),np.uint8)
    with tempfile.TemporaryDirectory(dir=scratch) as tmp:
        dest=np.memmap(Path(tmp)/'reconstruction.dat',mode='w+',dtype=np.float32,shape=cube.shape)
        try:
            for t in tiles(h,w,size,halo):
                block=read_tile(cube,t); core=block[t.core_in_read]
                stitch_core(dest,t,core); stitch_core(proxy,t,(core[:,:,0]>.5).astype(np.uint8))
                visits[t.r0:t.r1,t.c0:t.c1]+=1
                del core,block
            dest.flush(); exact=True; proxy_exact=True
            for t in tiles(h,w,size,0):
                s=(slice(t.r0,t.r1),slice(t.c0,t.c1))
                exact &= np.array_equal(dest[s],cube[s],equal_nan=True)
                proxy_exact &= np.array_equal(proxy[s],cube[s][:,:,0]>.5)
        finally:
            dest._mmap.close(); del dest
    coverage=bool(np.all(visits==1)); p.pop('tiles')
    return dict(**p,coverage_exact=coverage,covered_pixels=int(np.count_nonzero(visits)),reconstruction_exact=bool(exact),proxy_stitch_exact=bool(proxy_exact),status='passed' if coverage and exact and proxy_exact else 'failed',seconds=time.perf_counter()-start)
