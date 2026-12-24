# takes over changed captions once their translations exist
from pull import *
D=pull();C=json.load(open('caps.json'));w=[]
for i in D:
    if D[i]!=C.get(i):
        if all(D[i]['ar']+D[i]['tr']):C[i]=D[i];w.append(i)
        else:print('waits for translation',i)
json.dump(C,open('caps.json','w'),ensure_ascii=False);print('updated',w)
