import json,re
P='../../../'
idx=json.load(open(P+'battles/index.json'));ids=[b['id'] if isinstance(b,dict) else b for b in (idx if isinstance(idx,list) else idx['battles'])]
def pull():
    out={}
    for i in ids:
        b=json.load(open(P+f'battles/{i}.json'));out[i]={'date':b['date'],'en':[p.get('text') or p.get('caption') for p in b['phases']]}
        for l in('ar','tr'):
            d=json.load(open(P+f'lang/{l}/{i}.json'));out[i][l]=[d.get(t) for t in out[i]['en']];out[i]['date_'+l]=d.get(b['date'])
    return out
