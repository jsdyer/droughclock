#!/usr/bin/env python3
"""Save compact, dated samples from the AAFC monthly GeoTIFF series."""
import argparse, hashlib, json, re, time, zipfile, io, os
from pathlib import Path
from datetime import date, datetime, timezone
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://agriculture.canada.ca/atlas/data_donnees/canadianDroughtMonitor/data_donnees/tif/'
GN = 'https://download.geonames.org/export/dump/CA.zip'
PROVINCES = dict(zip([f'{i:02}' for i in range(1,15)],'AB BC MB NB NL NT NS ON PE QC SK YT NT NU'.split()))
def digest(b):
    return hashlib.sha256(b).hexdigest()
def pack(obj):
    return (json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def read(url):
    for n in range(3):
        try:
            with urlopen(Request(url,headers={'User-Agent':'DroughtClock/1.0 (+https://coolcode.ca/droughtclock/)'}),timeout=60) as req:
                b=req.read(24_000_001)
            if len(b)>24_000_000: raise ValueError('Review new source size')
            return b
        except OSError:
            if n==2: raise
            time.sleep(3+n*3)
def directory(b):
    found={}
    for name,y,m,d,modified in re.findall(r'href="((?:CDM|cdm)_(\d{4})_(\d\d)_(\d\d)\.tif)"[^\n]*?([12]\d{3}-\d\d-\d\d \d\d:\d\d)',b.decode()):
        key=f'{y}-{m}'
        if date.fromisoformat(key+'-'+d)>date.today() or key in found: raise ValueError(name)
        found[key]=(name,modified)
    first=min(found)
    if first!='2002-11' or len(found)<289:raise ValueError('AAFC directory incomplete')
    return dict(sorted(found.items()))
def places(b):
    points=[]
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        for line in z.open('CA.txt'):
            a=line.decode('utf-8').split('\t')
            if a[6]!='P' or a[7] not in {'PPL','PPLA','PPLC','PPLA2','PPLA3','PPLA4'} or a[10] not in PROVINCES: continue
            points.append([int(a[0]),a[1],PROVINCES[a[10]],float(a[4]),float(a[5]),int(a[14])])
    if len(points)<10000: raise ValueError('Missing GeoNames populated places')
    # Ranking by population is used only for autocomplete.
    return sorted(points,key=lambda x:(-x[5],x[1],x[0]))
def sample(b,xy):
    import numpy as np
    from rasterio.io import MemoryFile
    with MemoryFile(b) as f, f.open() as r:
        if r.count!=1 or r.crs.to_epsg()!=3857 or r.res!=(5000.,5000.) or r.transform.b or r.transform.d or r.width*r.height>10_000_000:
            raise ValueError('Unexpected raster grid')
        x,y=xy
        row=np.floor((y-r.transform.f)/r.transform.e).astype(int)
        col=np.floor((x-r.transform.c)/r.transform.a).astype(int)
        ok=(row>=0)&(row<r.height)&(col>=0)&(col<r.width)
        pixels=r.read(1)
        if not np.isin(pixels,[-128,-1,0,1,2,3,4,5]).all():raise ValueError('Unknown CDM class')
        raw=pixels[row[ok],col[ok]]
        codes=np.full(x.shape,ord('?'),dtype=np.uint8)
        # No polygon (-1 or the background sentinel), explicit unanalyzed class (5), or D0-D4.
        codes[ok]=np.where(raw<0,ord('.'),np.where(raw==5,ord('?'),raw+48))
        if not ok.any() or not (pixels>=0).any(): raise ValueError('Empty CDM coverage')
        return codes.tobytes().decode('ascii')
def save(file,payload):
    file.parent.mkdir(exist_ok=True,parents=True)
    tmp=file.with_suffix('.tmp')
    tmp.write_bytes(pack(payload))
    tmp.replace(file)
def project(points):
    import numpy as np
    lng=np.deg2rad([p[4] for p in points])
    lat=np.deg2rad([p[3] for p in points])
    return 6378137*lng,6378137*np.arcsinh(np.tan(lat))
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--cache', type=Path,help='offline source directory with tif_.txt, rasters/ and CA.zip')
    parser.add_argument('--all',action='store_true',help='recheck every source version')
    args=parser.parse_args()
    store=ROOT/'web/data'
    file=store/'samples.json'
    old=json.loads(file.read_bytes()) if file.exists() else {}
    now=datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace('+00:00','Z')
    folder=args.cache
    listing=directory((folder/'tif_.txt').read_bytes() if folder else read(BASE))
    if old:
        series=old['series']
        if set(series)-set(listing):raise ValueError('Earlier AAFC files disappeared, retaining snapshot')
        points=old['places']
        if digest(pack(points))!=old['points_sha256']:raise ValueError('Unexpected coordinate changes')
    else:
        z=(folder/'CA.zip').read_bytes() if folder else read(GN)
        points=places(z)
        old={'places':points,'points_sha256':digest(pack(points)),'geonames':{'url':GN,'checked_at':now,'sha256':digest(z)},'base':BASE,'series':{}}
        series=old['series']
    xy=project(points)
    revisions=[]
    for key,(name,modified) in listing.items():
        prior=series.get(key)
        if prior and not args.all and prior['file']==name and prior['index_modified']==modified and key not in list(listing)[-2:]: continue
        b=(folder/'rasters'/name).read_bytes() if folder else read(BASE+name)
        sha=digest(b)
        if prior and prior['sha256']==sha:
            prior.update(file=name,index_modified=modified)
            continue
        codes=sample(b,xy)
        if prior:revisions.append((key,prior))
        series[key]={'file':name,'index_modified':modified,'sha256':sha,'captured_at':now,'values':codes}
    if any(len(row['values'])!=len(points) for row in series.values()):raise ValueError('Sample width changed')
    old['series']=dict(sorted(series.items()))
    for key,prior in revisions:
        path=store/'revisions'/(key+'-'+prior['sha256']+'.json')
        if not path.exists():save(path,prior)
    save(file,old)
    summary={'checked_at':now,'latest':max(series),'first':min(series),'places':len(points),'months':len(series),'sha256':digest(pack(old)),'revisions':sorted(f.name for f in (store/'revisions').glob('*.json'))}
    save(store/'status.json',summary)
    print(summary)
if __name__=='__main__':
    main()
