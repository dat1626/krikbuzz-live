"""Build local international statistics from Cricsheet JSON and Register CSV files."""
import csv,json,sys,zipfile,urllib.request
from collections import defaultdict
from pathlib import Path
folder=Path(sys.argv[1] if len(sys.argv)>1 else 'sources')
folder.mkdir(exist_ok=True)
if '--download' in sys.argv:
    for f in ['people','names','venues','venue_names','odis','tests','t20s']:
        part='downloads/'+f+'_json.zip' if f in ['odis','tests','t20s'] else 'register/'+f+'.csv'
        temp=folder/(f+'.part')
        print('Downloading',part,flush=True)
        urllib.request.urlretrieve('https://cricsheet.org/'+part,temp)
        temp.replace(folder/(f+Path(part).suffix))
def read(name):
    with (folder/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:yield from csv.DictReader(f)
def index(primary,variants):
    names=defaultdict(list)
    for r in [*read(primary),*read(variants)]:
        for n in (r.get('unique_name'),r['name']):
            if n and n not in names[r['identifier']]:names[r['identifier']].append(n)
    return names
people=index('people','names')
venues=index('venues','venue_names')
lookup=defaultdict(set)
for k,aliases in venues.items():
    for n in aliases:lookup[n.strip().casefold()].add(k)
players,grounds={},{}
dates=[]
for fmt,stem in [('T20I','t20s'),('ODI','odis'),('Test','tests')]:
    with zipfile.ZipFile(folder/(stem+'.zip')) as z:
        for filename in z.namelist():
            if not filename.endswith('.json'):continue
            match=json.loads(z.read(filename))
            info=match['info']
            if info.get('team_type')!='international':continue
            dates.append(info['dates'][0])
            name=info.get('venue','')
            candidates=lookup[name.strip().casefold()]
            v=next(iter(candidates)) if len(candidates)==1 else 'unlinked:'+name
            group=fmt+' '+info['gender']
            ground=grounds.setdefault(v,{'names':venues.get(v,[name]),'stats':{}})['stats'].setdefault(group,[0,0,0,0])
            ground[0]+=1
            ids=info['registry']['people']
            def player(n):
                key=ids[n]
                return players.setdefault(key,{'names':people.get(key,[n]),'stats':{}})['stats'].setdefault(group,[0,0,0,0,0])
            for n in set(sum(info.get('players',{}).values(),[])):player(n)[0]+=1
            for j,i in enumerate(match['innings']):
                if i.get('super_over'):continue
                runs=sum(i.get('penalty_runs',{}).values())
                for over in i.get('overs',[]):
                    for d in over['deliveries']:
                        runs+=d['runs']['total']
                        p=player(d['batter'])
                        p[1]+=d['runs']['batter']
                        p[2]+=int(d['runs']['batter']==4 and not d['runs'].get('non_boundary'))
                        p[3]+=int(d['runs']['batter']==6 and not d['runs'].get('non_boundary'))
                        for w in d.get('wickets',[]):
                            if w['kind'] in ('caught','bowled','lbw','stumped','caught and bowled','hit wicket'):player(d['bowler'])[4]+=1
                if j==0:
                    ground[1]+=runs
                    ground[2]+=1
                    ground[3]=max(ground[3],runs)
    print(fmt,len(dates),'matches processed so far',flush=True)
assert len(dates)>9000 and len(players)>1000
dest=Path('ground-data.json')
tmp=dest.with_suffix('.tmp')
tmp.write_text(json.dumps(dict(players=players,venues=grounds,count=len(dates),last=max(dates)),separators=(',',':')),encoding='utf8')
tmp.replace(dest)
print('Built',len(players),'player and',len(grounds),'venue entries')
