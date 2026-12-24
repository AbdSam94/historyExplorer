from norm import *
import sys
D=json.load(open('caps.json'));out={};logs=[];ys=[]
for i,d in D.items():
    a,b,y=lead(d['date']);ys.append((d['date'],a,b));t=[ntr(x) for x in d['tr']];r=[nar(x) for x in d['ar']];logs+=[(i,)+l for x in r for l in x[1]]
    if str(y) not in d['tr'][0].replace('.',''):t[0]=a+t[0]
    q=[x[0] for x in r]
    if str(y) not in d['ar'][0].replace(',',''):q[0]=b+q[0]
    out[i]={'tr':t,'ar':q}
json.dump(out,open('spoken.json','w'),ensure_ascii=False,indent=0)
if __name__=='__main__':
    print('left',[(i,l,x) for i in out for l in out[i] for x in out[i][l] if re.search(r'\d',x)][:10])
    print('roman/caps',sorted({m for i in out for x in out[i]['tr'] for m in re.findall(r'\b[A-ZİÜÖŞÇ]{2,}\b|\b[IVX]+\b',x)}),sorted({m for i in out for x in out[i]['ar'] for m in re.findall(r'[A-Za-z]+',x)}))
    for y in ys:print(*y,sep=' | ')
    json.dump(logs,open('arlog.json','w'),ensure_ascii=False)
