from pull import *
D=pull();C=json.load(open('caps.json'))
for i in D:
    b=[k for k in range(len(D[i]['en'])) if k>=len(C[i]['en']) or D[i]['en'][k]!=C[i]['en'][k]]
    t={l:[k for k in range(len(D[i][l])) if k>=len(C[i][l]) or D[i][l][k]!=C[i][l][k]] for l in('ar','tr')}
    if b or t['ar'] or t['tr']:
        print('#',i,'en',b,t,'missing',{l:[k for k,t in enumerate(D[i][l]) if not t] for l in('ar','tr')})
        s=json.load(open(P+f'audio/scripts/{i}-voice.json'))['lines']
        for k in b:print('  ',k+1,'NOW',D[i]['en'][k],'\n     WAS',C[i]['en'][k] if k<len(C[i]['en']) else '','\n     SAID',s[k] if k<len(s) else '')
