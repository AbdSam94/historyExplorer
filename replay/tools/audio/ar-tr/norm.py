import re,json
MT='Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split()
MA='يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split()
# ---- Turkish ----
B=['','bir','iki','üç','dört','beş','altı','yedi','sekiz','dokuz'];T=['','on','yirmi','otuz','kırk','elli','altmış','yetmiş','seksen','doksan']
def tr(n):
    if n==0:return 'sıfır'
    o=[]
    for v,w in((10**6,'milyon'),(1000,'bin')):
        if n>=v:
            q=n//v;n%=v
            o+=[w] if v==1000 and q==1 else [tr(q),w]
    if n>=100:o+=['yüz'] if n<200 else [B[n//100],'yüz'];n%=100
    o+=[T[n//10],B[n%10]];return ' '.join(x for x in o if x)
def trord(n):
    w=tr(n).split(' ');l=w[-1]
    s={'bir':'birinci','iki':'ikinci','üç':'üçüncü','dört':'dördüncü','beş':'beşinci','altı':'altıncı','yedi':'yedinci','sekiz':'sekizinci','dokuz':'dokuzuncu','on':'onuncu','yirmi':'yirminci','otuz':'otuzuncu','kırk':'kırkıncı','elli':'ellinci','altmış':'altmışıncı','yetmiş':'yetmişinci','seksen':'sekseninci','doksan':'doksanıncı','yüz':'yüzüncü','bin':'bininci'}[l]
    return ' '.join(w[:-1]+[s])
def suf(w,s):
    if s and w.endswith('dört') and s[0] in 'aeıioöuü':w=w[:-1]+'d'
    return w+s
ROM={'I':1,'II':2,'III':3,'IV':4,'V':5,'VI':6,'VII':7,'VIII':8,'IX':9,'X':10,'XI':11,'XII':12,'XIII':13,'XIV':14,'XV':15,'XVI':16,'XVIII':18}
def ntr(t):
    t=re.sub(r' ?\([^)]*\)','',t).replace('"','').replace('’',"'")
    t=re.sub(r"\bMÖ\b",'milattan önce',t);t=re.sub(r"\bMS\b",'milattan sonra',t);t=re.sub(r'\bAziz(?= )','Aziz',t)
    t=re.sub(r'\b([IVX]+)\. ',lambda m:trord(ROM[m[1]])[0].replace('i','İ').upper()+trord(ROM[m[1]])[1:]+' ' if m[1] in ROM else m[0],t)
    t=re.sub(r"(?<=\d)\.(?=\d{3}\b)",'',t)
    t=re.sub(r"(\d+):(\d\d)('(\w+))?",lambda m:suf(tr(int(m[1]))+(' '+tr(int(m[2])) if int(m[2]) else ''),m[4] or ''),t)
    t=re.sub(r'(\d+),5\b',lambda m:tr(int(m[1]))+' buçuk',t);t=re.sub(r'(\d+),(\d)\b',lambda m:tr(int(m[1]))+' virgül '+tr(int(m[2])),t)
    t=re.sub(r"\bkm²",'kilometrekare',t);t=re.sub(r"\bkm\b'?",'kilometre',t);t=re.sub(r"(?<=\d )m\b'?",'metre',t);t=re.sub(r"(?<=\d )(mm|cm)\b'?",lambda m:{'mm':'milimetre','cm':'santimetre'}[m[1]],t)
    t=re.sub(r"\b(\d+)\. (?=[A-ZÇĞİÖŞÜa-zçğıöşü])",lambda m:trord(int(m[1]))+' ' if int(m[1])<1000 else m[0],t)
    t=re.sub(r"\b(\d+)(?:'(\w+))?",lambda m:suf(tr(int(m[1])),m[2] or ''),t)
    t=re.sub(r'(^|\. )([a-zçğıöşü])',lambda m:m[1]+{'i':'İ','ı':'I'}.get(m[2],m[2].upper()),t);return t
# ---- Arabic ----
UM=['','واحد','اثنين','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة','عشرة'];UF=['','واحدة','اثنتين','ثلاث','أربع','خمس','ست','سبع','ثماني','تسع','عشر']
TA=['','','عشرين','ثلاثين','أربعين','خمسين','ستين','سبعين','ثمانين','تسعين'];H=['','مئة','مئتين','ثلاثمئة','أربعمئة','خمسمئة','ستمئة','سبعمئة','ثمانمئة','تسعمئة']
def sub(n,f):
    if n<=10:return (UF if f else UM)[n]
    if n==11:return 'إحدى عشرة' if f else 'أحد عشر'
    if n==12:return 'اثنتي عشرة' if f else 'اثني عشر'
    if n<20:return (UF[n-10]+' عشرة') if f else (UM[n-10]+' عشر')
    u=n%10;t=TA[n//10]
    return t if not u else (('إحدى' if f else 'واحد') if u==1 else (UF if f else UM)[u])+' و'+t
def ar(n,f=False,nom=False,con=False):     # con: a counted noun follows directly
    if n==0:return 'صفر'
    o=[]
    if n>=10**6:q=n//10**6;o.append({1:'مليون',2:'مليونين'}.get(q) or sub(q,False)+(' ملايين' if q<11 else ' مليون'));n%=10**6
    if n>=1000:
        q=n//1000;n%=1000
        o.append('ألف' if q==1 else ('ألفي' if con and not n else 'ألفين') if q==2 else ar(q)+(' آلاف' if 3<=q%100<=10 else ' ألف') if q!=200 else 'مئتي ألف')
    if n>=100:o.append('مئتي' if n==200 and con else H[n//100]);n%=100
    if n:o.append(sub(n,f))
    s=' و'.join(o)
    if nom:
        s=re.sub(r'(عشر|ثلاث|أربع|خمس|ست|سبع|ثمان|تسع)ين\b',r'\1ون',s);s=s.replace('ألفين','ألفان').replace('ألفي ','ألفا ').replace('مئتين','مئتان').replace('مئتي','مئتا').replace('اثني عشر','اثنا عشر').replace('اثنتي عشرة','اثنتا عشرة').replace('اثنين','اثنان')
        if s.endswith('ألفي'):s=s[:-1]+'ا'
    return s
ORD=['','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر']
def arord(n):
    if n<=12:return ORD[n]
    if n<20:return ORD[n-10]+' عشر'
    u=n%10;t='ال'+TA[n//10].replace('ين','ين');return t if not u else ('الحادي' if u==1 else ORD[u])+' و'+t
FEM=set('سفينة سفن سنة سنوات ساعة ساعات دقيقة دقائق طائرة طائرات دبابة دبابات قطعة قطع مرة مرات قذيفة قذائف قرية قرى مدينة مدن عربة عربات سرية سرايا كتيبة كتائب فرقة فرق غواصة غواصات مدرعة مدرعات بارجة بوارج راية رايات ليلة ليال ليالٍ خطوة خطوات حاملة حاملات رصاصة رصاصات امرأة نساء جثة قلعة قلاع خرطوشة دولة ثانية ثوان ثوانٍ نقالة عبّارة ناقة درجة قاذفة قاذفات كيلوغرامة'.split())
OBL=set('نحو حوالي من في إلى على عن مع بين بعد قبل حتى عام سنة منذ خلال بنحو لنحو ونحو ومن وفي ومع سوى بحلول أمام ضد مقابل امتداد طول ارتفاع بارتفاع بطول كل أن إن وإن آخر فجر لمسافة يرسل يأخذ يخسر يفقد فقد وفقد ويترك يترك ويفقد'.split())
NOM=set('عمره عمرها أبعد قتل يقتل يعدم قوته يخرج يزحف عدده يصل تصل معه معها معهم يؤسر أسر يرجع يقف يقفز منهم يموت يستسلم يأتي تأتي يغادر يقتحم يندفع يخوض ينتظر بقيت يسقط قتلى جرحى رجل يكون طوله وزنها حصانان متنها أمامهم لحنبعل لديه عليها ضاعت يستولي يلقي'.split())
UN={'كم':('كيلومتر','كيلومترات','كيلومترًا'),'م':('متر','أمتار','مترًا'),'ملم':('مليمتر','مليمترات','مليمترًا')}
def nar(t):
    log=[]
    for a,b in(('ڤ','ف'),('پ','ب'),('چ','تش'),('گ','غ'),('ژ','ج')):t=t.replace(a,b)
    t=re.sub(r' ?\([^)]*\)','',t);t=re.sub('[«»"]','',t);t=re.sub(r'ق\. ?م\b\.?','قبل الميلاد',t)
    t=re.sub(r'(?<=\d),(?=\d{3}\b)','',t)
    ob=lambda n:arord(n).replace('ون','ين')
    t=re.sub(r'(?<!\d)(\d{1,2}) و(\d{1,2}) (%s)'%'|'.join(MA),lambda m:ob(int(m[1]))+' و'+ob(int(m[2]))+' من '+m[3],t)
    t=re.sub(r'(?<!\d)(\d{1,2}) (%s)'%'|'.join(MA),lambda m:ob(int(m[1]))+' من '+m[2],t)
    t=re.sub(r'(الفوج|البحرية|الفيلق|الفرقة|اللواء) (\d{1,2})\b(?! ?(?:رجل|قتيل))',lambda m:m[1]+' '+(ob(int(m[2])) if m[1]!='الفرقة' else ob(int(m[2])).replace('الأول','الأولى')),t)
    t=t.replace('للمرة الـ22','للمرة الثانية والعشرين').replace('الـ210 ','المئتان والعشرة ').replace('الـ35000 ','الخمسة والثلاثون ألفًا ')
    t=re.sub(r'(\d+):(\d\d)',lambda m:arord(int(m[1])).replace('الأول','الواحدة')+(' و'+{15:'الربع',30:'النصف'}.get(int(m[2]),ar(int(m[2]),True)+' دقيقة') if int(m[2]) else ''),t)
    def one(m):
        pre,pfx,n,sp,nx=m[1] or '',m[2] or '',int(m[3]),m[4] or '',m[5] or ''
        if nx in UN:nx=UN[nx][1 if 3<=n%100<=10 else 2 if 11<=n%100 else 0]
        p=re.sub('[\u064b-\u0652]','',pre.strip()).rstrip('،:.');f=nx in FEM or p=='سنة';pf=pfx.rstrip('ـ')
        nom=pf in('','و') and re.sub('^و','',p) in NOM
        w=ar(n,f,nom,bool(nx) and not nx.startswith(('من','في','ب','و','على','إلى','يق','ي')))
        if re.search(r'(عشر|عشرة|ين|ون|مئة) ألف$',w) and 'مئة ألف'!=w[-7:] and (not nx or nx.startswith(('من','في','ب','إلى','و','على','فقط','ي','بين'))):w+='ًا'
        r=pre+pf+w+sp+nx;log.append((m[0],r));return r
    for _ in range(3):t=re.sub(r'(\S+ )?((?:و?(?:بال|ال|لل|ب|ل|ك)|و)?ـ?)(\d+)( )?(\w+)?',one,t)
    return t,log
def year(d):
    d=d.split(' by ')[0]
    if 'BC' in d:return -int(re.findall(r'(\d+)(?: BC|$)',d.split(' BC')[0]+' BC')[0]) if not re.search(r'(\d+) to (\d+) BC',d) or re.search(r'[A-Z][a-z]+ \d',d) else -int(re.search(r'(\d+) to',d)[1])
    x=[int(q) for q in re.findall(r'\d+',d)];big=[q for q in x if q>31];return big[0] if big else x[-1]
def lead(d):
    y=year(d);n=abs(y);ab='About' in d;return ('Yaklaşık olarak ' if ab else '')+(('milattan' if ab else 'Milattan')+' önce '+tr(n) if y<0 else ('yıl ' if ab else 'Yıl ')+tr(n))+'. ',(('نحو ' if ab else '')+'عام '+ar(n)+(' قبل الميلاد' if y<0 else ''))+'. ',n
