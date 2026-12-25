"""python train.py t20s_json.zip. Source https://cricsheet.org/downloads/"""
import json,sys,zipfile,collections
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss
import numpy as np
z=zipfile.ZipFile(sys.argv[1])
pairs=collections.defaultdict(lambda:[0]*5)
games=[]
teams='India|Australia|England|New Zealand|South Africa|Pakistan|Sri Lanka|Bangladesh|West Indies|Ireland|Zimbabwe|Afghanistan|Nepal|Netherlands|United States of America|United Arab Emirates'.split('|')
for f in z.namelist():
 if not f.endswith('.json'):continue
 g=json.loads(z.read(f)); i=g['info']; inns=g['innings']
 if i.get('team_type')!='international' or not set(i['teams'])<=set(teams):continue
 for inn in inns[:2]:
  for o in inn['overs']:
   for d in o['deliveries']:
    a=pairs[d['batter'],d['bowler']];r=d['runs']['batter']
    a[0]+=r;a[1]+='wides' not in d.get('extras',{});a[2]+=sum(w['player_out']==d['batter'] and w['kind'] in ['caught','bowled','lbw','caught and bowled','stumped','hit wicket'] for w in d.get('wickets',[]))
    a[3]+=r==4 and not d['runs'].get('non_boundary');a[4]+=r==6 and not d['runs'].get('non_boundary')
 if len(inns)!=2 or i.get('overs')!=20 or 'winner' not in i['outcome'] or 'method' in i['outcome'] or i.get('balls_per_over')!=6:continue
 inn=inns[1];t=inn.get('target',{})
 if t.get('overs')!=20:continue
 target=t['runs'];r=w=b=0;events=[];rows=[]
 for o in inn['overs']:
  for d in o['deliveries']:
   if r>=target or w>=10 or b>=120:break
   rows.append([target-r,120-b,10-w,(target-r)*6/max(6,120-b)])
   legal=not {'wides','noballs'}.intersection(d.get('extras',{}))
   events.append([r,w,b,d['batter'],d['runs']['total'],sum(x['kind']!='retired hurt' for x in d.get('wickets',[])),int(legal)])
   r+=d['runs']['total'];w+=events[-1][5];b+=legal
 if rows and (r>=target or w==10 or b==120):
  games.append((i['dates'][0],f,rows,int(inn['team']==i['outcome']['winner']),[inn['team'],inns[0]['team'],target,events,i['gender']]))
games.sort()
cut=games[int(.8*len(games))][0]
def samples(train):
 x=[];y=[]
 for date,_,rows,won,_ in games:
  if (date<cut)==train:x.extend(rows);y.extend([won]*len(rows))
 return np.array(x),np.array(y)
x,y=samples(True);u,v=samples(False)
m=LogisticRegression(max_iter=500).fit(x,y)
p=m.predict_proba(u)[:,1]
report=dict(matches=len(games),train=sum(g[0]<cut for g in games),testFrom=cut,brier=round(float(brier_score_loss(v,p)),4),baseline=round(float(np.mean((v-y.mean())**2)),4))
print(report)
selected=[]
for day,_,_,_,game in reversed(games):
 if len(selected)>=24:break
 if game[0] in teams[:10] and game[1] in teams[:10] and sum(s[1]==game[0] for s in selected)<3:selected.append([day,*game])
json.dump(dict(report=report,weights=[m.intercept_[0],*m.coef_[0]],games=selected,pairs=sorted([[*k,*a] for k,a in pairs.items() if a[1]>=12])),open('archive.json','w'),separators=(',',':'))
