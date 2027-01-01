# expand.py : reads mk/*.txt (id|text with only the marks that can't be derived) and fills in the rest; checks letters against the caption text
import re,json,sys,glob
M='\u064b-\u0652\u0670';H='َ';D='ُ';K='ِ';N='ْ';SH='ّ';SUN=set('تثدذرزسشصضطظلن')
S=lambda x:re.sub(f'[{M}\u0640]','',x)
W='''في فِي|من مِنْ|إلى إِلَى|على عَلَى|عن عَنْ|ثم ثُمَّ|ذلك ذَلِكَ|هذا هَذَا|هذه هَذِهِ|الذي الَّذِي|التي الَّتِي|الذين الَّذِينَ|مع مَعَ|هو هُوَ|هي هِيَ|هم هُمْ|لا لَا|ما مَا|لم لَمْ|لن لَنْ|قد قَدْ|أو أَوْ|حتى حَتَّى|بين بَيْنَ|كان كَانَ|كانت كَانَتْ|ليس لَيْسَ|لكن لَكِنَّ|أن أَنْ|إن إِنَّ|عند عِنْدَ|قبل قَبْلَ|بعد بَعْدَ|خلف خَلْفَ|نحو نَحْوَ|هناك هُنَاكَ|الآن الْآنَ|أيضا أَيْضًا|منهم مِنْهُمْ|عليهم عَلَيْهِمْ|عليه عَلَيْهِ|إليه إِلَيْهِ|إليهم إِلَيْهِمْ|له لَهُ|لهم لَهُمْ|به بِهِ|بهم بِهِمْ|فيه فِيهِ|فيها فِيهَا|منها مِنْهَا|منه مِنْهُ|لها لَهَا|بها بِهَا|إلا إِلَّا|كما كَمَا|بينما بَيْنَمَا|عندما عِنْدَمَا|حين حِينَ|أمام أَمَامَ|فوق فَوْقَ|تحت تَحْتَ|حول حَوْلَ|عبر عَبْرَ|ضد ضِدَّ|دون دُونَ|غير غَيْرَ|بل بَلْ|هنا هُنَا|أما أَمَّا|فقط فَقَطْ|منذ مُنْذُ|ألف أَلْفَ|رجل رَجُلٍ|آلاف آلَافِ|الثاني الثَّانِي|الثالث الثَّالِثِ|الله اللّٰهِ|أبدا أَبَدًا|معظم مُعْظَمُ|واحد وَاحِدٍ|الذين الَّذِينَ|أكثر أَكْثَرَ|بلا بِلَا|جدا جِدًّا|نفسه نَفْسَهُ|كيلومترا كِيلُومِتْرًا|كيلومترات كِيلُومِتْرَاتٍ|ميلادية مِيلَادِيَّةً|الميلاد الْمِيلَادِ|يوم يَوْمَ|لأن لِأَنَّ|عليها عَلَيْهَا|إليها إِلَيْهَا|الملك الْمَلِكِ|تشو تْشُو|شو شُو|وو وُو'''
W=dict(x.split(' ') for x in W.split('|'))
def seg(w):return re.findall(f'[^{M}][{M}]*',w)
def word(w,err):
    m=re.match(r'^([^\u0621-\u064a]*)(.*?)([^\u0621-\u0652\u0670]*)$',w,re.S);a,c,z=m.groups()
    if not c:return w
    if S(c)==c.replace('ً',''):
        for p,q in(('',''),('و','وَ'),('ف','فَ')):
            if S(c).startswith(p) and S(c)[len(p):] in W:return a+q+W[S(c)[len(p):]]+z
    G=[[x[0],SH*(SH in x[1:])+x[1:].replace(SH,'')] for x in seg(c)];n=len(G);b=''.join(g[0] for g in G)
    # article
    p=re.match(r'^([وف]?[بك]?)ال(?=..)',b);art=len(p[1]) if p and not G[len(p[1])][1] and not G[len(p[1])+1][1] else None
    q=re.match(r'^([وف]?)لل(?=..)',b);
    if q and not G[len(q[1])+1][1] and not G[len(q[1])][1]:
        i=len(q[1]);G[i][1]=K;G[i+1][1]=N
        x=G[i+2]
        if x[0] in SUN and SH not in x[1]:x[1]=SH+x[1];G[i+1][1]=''
        elif x[0] in SUN:G[i+1][1]=''
    if art is not None:
        x=G[art+2]
        if x[0] in SUN:
            if SH not in x[1]:x[1]=SH+x[1]
            G[art+1][1]=''
        else:G[art+1][1]=N
    for i,g in enumerate(G):
        L,k=g;nx=G[i+1] if i+1<n else None
        if L in 'اىآ':continue
        if L=='إ' and not k:g[1]=K;continue
        if k and k!=SH:continue
        if art is not None and i in(art,art+1):continue
        if q and i==len(q[1])+1 and k=='' and G[i+1][1][:1]==SH:continue
        long=(L in 'وي') and i>0 and not k and G[i-1][1][-1:]==(D if L=='و' else K)
        if art is not None and i==art-1 and L in 'بكوف':g[1]=K if L=='ب' else H;continue
        wa=n>3 and i==n-2 and L=='و' and nx[0]=='ا' and not nx[1] and G[i-1][1][-1:]==D
        if wa:continue
        if nx and (nx[0]=='ة' or nx[0] in 'اى' and not nx[1]):g[1]=k+H;continue
        if long and nx and nx[0] in 'وي' and nx[0]!=L and not nx[1] and (i+2>=n or G[i+2][0] not in 'اة'):long=False
        if long:continue
        if i>0 and nx and nx[0]=='و' and not nx[1] and i+3<n and G[i+2][0]=='ي' and not G[i+2][1]:g[1]=N;continue
        if nx and nx[0]=='و' and not nx[1] and (i+2>=n or G[i+2][0] not in 'اىة' or (G[i+2][0]=='ا' and n>3 and i+3==n and not G[i+2][1])) :g[1]=k+D;continue
        if nx and nx[0]=='ي' and not nx[1] and (i+2>=n or G[i+2][0] not in 'اة'):g[1]=k+K;continue
        if k==SH:g[1]=SH+(H if i<n-1 else '');continue
        if i==0 or(i==1 and G[0][0] in 'وف' and G[0][1]==H and False):
            if L in 'وفسأك':g[1]=H
            elif L in 'بل':g[1]=K
            elif L=='ت' and nx and nx[0]=='ش':g[1]=N
            elif L in 'غشد' and nx and nx[0] in 'وريه':g[1]=H
            else:err.append(c);g[1]=H
            continue
        if L=='أ' and i==1 and n>2 and G[0][0] in 'وفبكل':g[1]=H;continue
        if L=='ة' or i==n-1:
            g[1]=N if L not in 'وية' and not z else '';continue
        g[1]=N
    r=''.join(x+y for x,y in G)
    return a+r+z
def line(t):
    err=[];return ' '.join(word(w,err) for w in t.split(' ')),err
if __name__=='__main__':
    L=json.load(open('tkout/lines.json'));T={};bad=0
    for f in sorted(glob.glob('mk/*.txt')):
        for l in open(f):
            l=l.strip()
            if not l:continue
            l=l.replace('عليهِ','عَلَيهِ').replace('إليهِ','إلَيهِ');i,t=l.split('|',1);i=int(i);r,e=line(t);o=S(L[i])
            if S(r)!=o:
                bad+=1;A,B=S(r).split(' '),o.split(' ');print('DIFF',i,[(x,y) for x,y in zip(A,B) if x!=y][:3],len(A),len(B))
            elif e:print('start?',i,e)
            r=re.sub(r'(?<!\S)([وف])َلْ',r'\1َلِ',r);r=re.sub(r'(?<!\S)([وف])َبْ(?=حُلُولِ|حَسَبِ|خَاصّ|خَاصَّ|فَارِس)',r'\1َبِ',r)
            T[i]=r
    json.dump(T,open('tkout/full.json','w'),ensure_ascii=False);print(len(T),'lines, bad',bad)
    for i in map(int,sys.argv[1:]):print(i,T.get(i))
