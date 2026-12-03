"""Build an evenly spaced independent DE440s reference for mean ecliptic longitude; TT grid in JD days."""
from pathlib import Path
import argparse, json
import numpy as np
parser = argparse.ArgumentParser()
parser.add_argument('kernel',type=Path)
parser.add_argument('output',type=Path)
args = parser.parse_args()
from skyfield.api import load,load_file
from skyfield.framelib import ecliptic_frame
k=load_file(str(args.kernel));ts=load.timescale(builtin=True)
start=2415020.5-2;end=2488069.5+2 # Jan 1 1900 through Jan 1 2100, plus interpolation support
step=0.25
jd=np.arange(start,end+step,step)
a=[]
for i in range(0,len(jd),512):
 t=ts.tt_jd(jd[i:i+512]);lon=k['earth'].at(t).observe(k['moon']).apparent().frame_latlon(ecliptic_frame)[1].degrees-np.degrees(t._nutation_angles_radians[0]);a.extend(lon.tolist())
args.output.write_text(json.dumps(dict(start=start,end=end,step=step,rows=a)))
print(len(a),flush=True)
