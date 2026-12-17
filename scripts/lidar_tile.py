"""One-metre USGS Salt Lake County surface and ground rasters."""
import numpy as np

def lidar_tile(cache,download,e,n):
    import laspy
    url = ('https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/'
           'UT_2023SaltLakeCo_C24/UT_2023_SaltLakeCo_1_C24/LAZ/USGS_LPC_UT_2023SaltLakeCo_C24_12TVL')
    tile = f'{e}{n}'
    reduced = cache / (tile+'.npz')
    if not reduced.exists():
        src=download(tile+'.laz',url+tile+'.laz')
        print("Reducing point cloud",tile,flush=True)
        roof=np.zeros(1000000, np.float32)
        ground=np.zeros_like(roof)
        with laspy.open(src) as las:
            assert np.allclose(las.header.scales,.01) and not np.any(las.header.offsets)
            for chunk in las.chunk_iterator(1000000):
                ix=chunk.X//100-(400+e)*1000
                iy=(4500+n+1)*1000-1-chunk.Y//100
                cell=ix+iy*1000
                ok=(ix>=0)&(ix<1000)&(iy>=0)&(iy<1000)
                top=ok & (chunk.return_number==1) & (chunk.classification<7)
                bare=ok & (chunk.classification==2)
                np.maximum.at(roof,cell[top],chunk.Z[top])
                np.maximum.at(ground,cell[bare],chunk.Z[bare])
        np.savez(reduced,roof=roof.reshape(1000,1000)*.01,ground=ground.reshape(1000,1000)*.01)
    return reduced
