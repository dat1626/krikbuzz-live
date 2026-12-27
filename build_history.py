"""Run python build_history.py <folder containing Cricsheet t20s.zip, odis.zip and tests.zip>."""
import json, sys, zipfile
from pathlib import Path

rows = {}
for stem,fmt in [('t20s','T20I'),('odis','ODI'),('tests','Test')]:
    with zipfile.ZipFile(Path(sys.argv[1])/(stem+'.zip')) as z:
        for name in z.namelist():
            if not name.endswith('.json'): continue
            info=json.loads(z.read(name))['info']
            if info.get('team_type')!='international': continue
            a,b=info['teams']
            out=info['outcome']
            winner=out.get('winner') or out.get('eliminator') or out.get('bowl_out')
            result=winner or out.get('result','unknown')
            by=out.get('by',{})
            margin=' '.join(str(v)+' '+k for k,v in by.items())
            if out.get('eliminator'): margin='Super Over'
            if out.get('bowl_out'): margin='bowl-out'
            rows[name]=[str(info['dates'][0]),fmt,info['gender'],a,b,result,margin,info.get('venue',''),out.get('method','')]
matches=sorted(rows.values(), reverse=True)
assert len(matches)>9000
Path('history.json').write_text(json.dumps(matches,separators=(',',':')),encoding='utf8')
print(len(matches),matches[0],matches[-1])
