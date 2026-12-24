"""Finds the tune in a song that separate.py has split in two (drums / everything else) and writes tiles that play it.
  analyse(mix, drums, rest, beats) -> notes [beat, lane, hold, tier]; tier 1 is on Easy, 2 joins on Normal, 3 on Hard
The numbers on the settings line were picked with bench.py."""
import os,sys,json,warnings,logging;warnings.filterwarnings('ignore');logging.disable(50)
import numpy as np,scipy.signal as ss
SR=22050;H=64;DC=9;OV2=.2;OV=.45;RA=1.5;RD=4.;RB=2;SU=1.2;HC=64;HW=.85;PW=.6;TH0=.33;CP=.25;RG=.04;WR=1.9;SM=1.25;UNW=.30
# ---------------------------------------------------------------- listening
def spec(y,n=512): 
    w=np.hanning(n+1)[:-1];p=np.pad(y,(n//2,n));k=len(y)//H+1
    fr=np.lib.stride_tricks.sliding_window_view(p,n)[::H][:k]*w
    return np.abs(np.fft.rfft(fr,axis=1)).T.astype(np.float32)
def rise(S,lo,hi,ref=None):
    """how sharply the sound grows, frame by frame, between two frequencies"""
    f=np.arange(S.shape[0])*SR/((S.shape[0]-1)*2);B=S[(f>=lo)&(f<hi)]
    L=np.log1p(20*B/((np.percentile(S,99.5) if ref is None else ref)+1e-9));g=3;d=np.maximum(0,L-np.pad(L,((0,0),(g,0)),mode='edge')[:,:L.shape[1]]).mean(0)
    k=int(.35*SR/H)|1;m=np.convolve(d,np.ones(k)/k,'same');return np.maximum(0,d-m)
def at(e,t,w):
    i=np.round(np.atleast_1d(t)*SR/H).astype(int);r=max(1,int(w*SR/H));o=np.zeros(len(i))
    for j in range(-r,r+1): o=np.maximum(o,e[np.clip(i+j,0,len(e)-1)]*(1-.3*abs(j)/r))
    return o
def transcribe(y):
    import tempfile,soundfile as sf
    global _bp
    import hashlib;ck='/tmp/bpc/'+hashlib.md5(y.tobytes()).hexdigest()+'.npz'
    if os.path.exists(ck): z=np.load(ck);return z['n'].astype(np.float32),z['o'].astype(np.float32)
    p=tempfile.mktemp('.wav');sf.write(p,y,SR);from basic_pitch.inference import run_inference,Model
    import basic_pitch
    if '_bp' not in globals(): _bp=Model(os.path.dirname(basic_pitch.__file__)+'/saved_models/icassp_2022/nmp.onnx')
    so=sys.stdout;sys.stdout=open(os.devnull,'w')
    try: o=run_inference(p,_bp)
    finally: sys.stdout=so;os.remove(p)
    os.makedirs('/tmp/bpc',exist_ok=True);np.savez(ck,n=o['note'].T.astype(np.float16),o=o['onset'].T.astype(np.float16))
    return o['note'].T,o['onset'].T            # 88 pitches (from 21) x frames
def ftimes(n):
    from basic_pitch.note_creation import model_frames_to_time
    return model_frames_to_time(n)
# ---------------------------------------------------------------- where is "one"
def downbeat(beats,rest,drums,M=4):
    n=len(beats)-1
    if M!=4: return downbar(beats,rest,drums,M)
    if n<24: return 0
    R=spec(rest,4096);f=np.arange(R.shape[0])*SR/4096;lo=(f>38)&(f<330);mid=(f>=200)&(f<2000)
    def chroma(sel):
        ff=f[sel];pc=np.round(69+12*np.log2(ff/440)).astype(int)%12;C=np.zeros((12,R.shape[1]))
        np.add.at(C,pc,np.sqrt(R[sel]));return C
    bi=np.clip((beats*SR/H).astype(int),0,R.shape[1]-1);out=np.zeros(4)
    for sel,wt in((lo,1.3),(mid,1.)):
        C=chroma(sel);c=np.array([C[:,a:max(b,a+1)].mean(1) for a,b in zip(bi[:-1],bi[1:])]);c=c-c.min(1,keepdims=True);c/=np.linalg.norm(c,axis=1,keepdims=True)+1e-9
        sc=[]
        for k in range(4):
            m=(n-k)//4;b=c[k:k+4*m].reshape(m,4,12);u=b.mean(1);u/=np.linalg.norm(u,axis=1,keepdims=True)+1e-9
            ins=(b*u[:,None]).sum(2).mean();sc.append(ins-.35*(u[1:]*u[:-1]).sum(1).mean())
        sc=np.array(sc);out+=wt*(sc-sc.mean())/(sc.std()+1e-3)*min(1,sc.std()/.004)
    D=spec(drums);kick=at(rise(D,30,130),beats[:-1],.03);sn=at(rise(D,180,5000),beats[:-1],.03);crash=at(rise(spec(rest)+D,4000,11000),beats[:-1],.03)
    z=lambda v:(v-v.mean())/(v.std()+1e-9)
    if drums.std()>.004:
        a=np.array([z(kick)[k::4].mean() for k in range(4)]);b=np.array([z(sn)[k::4].mean() for k in range(4)])
        out+=1.0*(a+.5*np.roll(a,-2))-.8*(b+np.roll(b,-2))+.8*(np.roll(b,-1)+np.roll(b,-3))*.5
        # crashes and big hits land on one
        q=np.argsort(-crash)[:max(4,n//16)];h=np.bincount(q%4,minlength=4)/len(q);out+=2.2*(h-.25)
    e=at(rise(spec(rest),60,6000),beats[:-1],.03);out+=.5*np.array([z(e)[k::4].mean() for k in range(4)])
    return int(out.argmax())
def metric0(k,dv): i=k%dv;return 2 if i==0 else 1 if i*2==dv else 0
def downbar(beats,rest,drums,M):
    n=len(beats)-1;R=spec(rest,4096);f=np.arange(R.shape[0])*SR/4096;lo=(f>38)&(f<300);L=np.sqrt(R[lo]);bi=np.clip((beats*SR/H).astype(int),0,R.shape[1]-1)
    bass=np.array([L[:,a:a+20].mean() for a in bi[:-1]]);e=at(rise(spec(rest+drums),40,8000),beats[:-1],.03);v=(bass-bass.mean())/bass.std()+.8*(e-e.mean())/e.std()
    return int(np.argmax([v[k::M].mean() for k in range(M)]))
# ---------------------------------------------------------------- main
def analyse(mix,drums,rest,beats,live=False,dv=None,M=4):
    nb=len(beats)-1;assert nb%M==0
    D=spec(drums);X=spec(rest);Z=spec(mix);ref=np.percentile(Z,99.5)
    eM=rise(Z,60,9000,ref);eD=rise(D,30,9000,ref);eK=rise(D,30,130,ref);eS=rise(D,200,6000,ref);eR=rise(X,120,7000,ref)
    B=lambda fr:np.interp(np.arange(nb)+fr,np.arange(nb+1),beats)
    has_drums=drums.std()>.12*mix.std()
    if dv is None:
        g=lambda fr:np.mean([at(eM,B(x),.012).mean() for x in fr]);tri=g((1/3,2/3));dv=3 if g((2/3,))>1.25*g((.75,)) and g((2/3,))>1.15*g((.5,)) else 4
    N=nb*dv;T=np.interp(np.arange(N)/dv,np.arange(nb+1),beats);step=np.diff(np.append(T,beats[-1]));bl=M*dv
    win=min(.045,float(np.median(step))*.42)
    # --- every note anyone plays, on the grid: S[slot,pitch] strength, L[slot,pitch] how long it rings
    note,ons=transcribe(rest);ft=ftimes(note.shape[1])-.0;np_=note.shape[0];lo,hi=19,75        # E1.. ~ F#6; tune lives in 40..96
    aud_=at(eM,T,win);aud_=aud_/(np.percentile(aud_,85)+1e-9)
    S=np.zeros((N,np_),np.float32);tm=np.full((N,np_),np.nan,np.float32)
    pk=(ons>.22)&(ons>=np.roll(ons,1,1))&(ons>=np.roll(ons,-1,1))
    for p,j in zip(*np.where(pk)):
        t=ft[j];k=int(np.searchsorted(T,t));k=min(N-1,k)
        if k>0 and abs(T[k-1]-t)<abs(T[k]-t): k-=1
        if abs(T[k]-t)>max(win,.5*step[k]) : continue
        v=ons[p,j]*(.35+note[p,min(j+1,note.shape[1]-1):j+7].mean())*(1-.35*min(1,abs(T[k]-t)/win))
        if v>S[k,p]: S[k,p]=v;tm[k,p]=t
    # a note that starts under a chord often hides from the onset detector: look for pitches that switch on and stay on
    fk=np.searchsorted(ft,T);nF=note.shape[1]
    for k in range(N):
        a=min(fk[k]+3,nF-2);z=min(a+max(5,int(.6*step[k]*86)),nF);post=note[:,a:z].mean(1);b0=max(0,fk[k]-7);pre=note[:,b0:max(b0+1,fk[k]-1)].mean(1)
        g=np.where((post>.26)&(post-pre>.16)&(aud_[k]>.05))[0]
        for p in g:
            v=SU*(post[p]-pre[p])*(.35+post[p])
            if v>S[k,p]: S[k,p]=v
    # the same note again only counts if it is struck again: vibrato, tremolo and long bows wobble without a new attack
    W=spec(rest,1024)**2;pf=440*2**((np.arange(np_)+21-69)/12);hb=np.zeros((np_,W.shape[1]),np.float32)
    for p in range(lo,hi):
        for h_ in (1,2,3,4):
            b=pf[p]*h_*1024/SR
            if b<W.shape[0]-2: hb[p]+=W[int(round(b))-1:int(round(b))+2].sum(0)
    hb=np.log10(hb+1e-6*W.sum(0).max());fr=np.round(T*SR/H).astype(int)
    for k,p in zip(*np.where(S>0)):
        if p<lo or p>=hi: continue
        q=S[max(0,k-RB*dv):k,max(0,p-1):p+2]
        if k and q.size and q.max()>.3*S[k,p]:
            i=fr[k];a=hb[p,max(0,i-16):i+3];z=hb[p,i:i+18]
            if len(a) and len(z): S[k,p]*=float(np.clip((10*(z.max()-a.min())-RA)/RD,.05,1))
    # an octave above a stronger note is mostly overtone
    G=S.copy()
    for iv,c in((12,.75),(19,.8),(24,.8),(28,.85)): G[:,iv:]-=np.minimum(S[:,iv:],c*S[:,:-iv])*.55*(S[:,:-iv]>.8*S[:,iv:])
    S=np.maximum(G,0);S[:,:lo+0]=0;S[:,hi:]=0
    fi=np.searchsorted(ft,T);L=np.zeros((N,np_),np.float32)
    for k,p in zip(*np.where(S>0)):
        j=min(fi[k]+3,note.shape[1]-1);e=j
        miss=0;last=j
        while e<note.shape[1]-1 and miss<9 and e-j<700:
            if note[p,e]>.17: miss=0;last=e
            else: miss+=1
            e+=1
        L[k,p]=ft[last]-T[k]
        q=np.where((S[k+1:k+1+8*dv,p]>.35*S[k,p]))[0]
        if len(q): L[k,p]=min(L[k,p],T[k+1+q[0]]-T[k])
    # --- sections that repeat: listen to all of them together
    def key(a,n): v=S[a:a+n].copy();c=np.zeros((n,12));[np.add.at(c.T,(np.arange(np_)%12),v.T)];return (c/(np.linalg.norm(c)+1e-9)).ravel()
    U=2;ul=U*bl;nu=N//ul;F=[key(i*ul,ul) for i in range(nu)];dk=[np.r_[at(eK,T[i*ul:(i+1)*ul],.02),at(eS,T[i*ul:(i+1)*ul],.02)] for i in range(nu)];nz=lambda v:v/(np.linalg.norm(v)+1e-9);dk=[nz(v) for v in dk]
    grp=list(range(nu))
    for i in range(nu):
        c=[(.8*F[i]@F[j]+.2*dk[i]@dk[j],j) for j in range(i) if grp[j]==j]
        if c and max(c)[0]>(.80 if not live else .82): grp[i]=max(c)[1]
    S0=S
    S=S.copy()
    for g in set(grp):
        m=[i for i in range(nu) if grp[i]==g]
        if len(m)>1:
            A=np.mean([S0[i*ul:(i+1)*ul] for i in m],0);Lm=np.median([L[i*ul:(i+1)*ul] for i in m],0)
            for i in m: S[i*ul:(i+1)*ul]=.35*S0[i*ul:(i+1)*ul]+.65*A;L[i*ul:(i+1)*ul]=np.where(L[i*ul:(i+1)*ul]>0,.5*L[i*ul:(i+1)*ul]+.5*np.maximum(Lm,.05),Lm)
    # --- the tune: a path through the notes that is strong, high and does not leap about
    pw=np.arange(np_)+21;amp=(S/(np.percentile(S[S>0],90)+1e-9))**PW
    hgt=1/(1+np.exp(-(pw-HC)/4.));                                            # bass lines rarely carry it
    def top(k):                                                              # being the highest voice counts
        s=amp[k];m=np.where(s>.2)[0];r=np.zeros(np_)
        if len(m): r[m]=np.array([1-.55*min(1.5,sum(s[q] for q in m if q>p+2)/max(s[p],.2)) for p in m])
        return r
    ring=np.clip(L/.35,0,1.3)
    over=np.zeros((N,np_))                                                    # a higher note still sounding: this one is probably backing
    for k,p in zip(*np.where(amp>.25)):
        e=int(np.searchsorted(T,T[k]+L[k,p]*.8));
        if e>k+1: over[k+1:e,:p-2]=np.maximum(over[k+1:e,:p-2],amp[k,p]*hgt[p])
    reg=np.ones(np_)
    for pas in range(2):
        cand=[]
        for k in range(N):
            if pas: hg=1/(1+np.exp(-(pw-min(HC,cen[k]+21-DC))/4.));ovk=np.where(np.abs(np.arange(np_)-cen[k])<=9,OV2,OV)
            else: hg=hgt;ovk=OV
            if pas: reg=np.clip(1-RG*np.maximum(0,np.abs(np.arange(np_)-cen[k])-6),.4,1)
            s=np.minimum(1.4,amp[k])*(1-HW+HW*hg)*(.62+.38*top(k))*(.75+.25*ring[k])*(1-ovk*np.clip(over[k]/np.maximum(amp[k],.2),0,1))*(1-CP*np.clip(((amp[k][None]>.55*amp[k][:,None])&(amp[k][None]>.2)).sum(1)-2,0,2)/2)*reg;q=np.argsort(-s)[:5];cand.append([(int(p),float(s[p])) for p in q if s[p]>.16])
        TH=TH0
        st=[(0.,-1,None,None)]                                                   # best score, slot, pitch, back pointer (beam)
        beam=[(0.,None,-99,None)]
        for k in range(N):
            if not cand[k]: continue
            new=[]
            for p,s in cand[k]:
                best=None
                for b in beam:
                    if b[1] is None: c=0
                    else:
                        gap=(k-b[2])/dv;iv=abs(p-b[1]);c=(.012*iv+(.10 if iv>12 else 0)+(.10 if iv>16 else 0))*(1 if gap<=2 else max(.25,1-.2*(gap-2)))
                    v=b[0]+(s-TH)-c
                    if best is None or v>best[0]: best=(v,p,k,b)
                new.append(best)
            beam=sorted(beam+new,key=lambda b:-b[0])
            keep={};[keep.setdefault(b[1],b) for b in beam];beam=list(keep.values())[:14]
        b=max(beam,key=lambda b:b[0]);mel={}
        while b and b[1] is not None: mel[b[2]]=b[1];b=b[3]
        if not pas:                                                          # where does the tune sit, around here
            mk=np.array(sorted(mel));mp=np.array([mel[k] for k in mk]) if len(mk) else np.array([])
            if len(mk)<4: break
            cen=np.array([np.median(mp[max(0,j-14):j+14]) for j in np.searchsorted(mk,np.arange(N))])
    mel=dict(sorted(mel.items()))
    str_={k:min(1.4,float(amp[k,p])) for k,p in mel.items()}
    aud=at(eM,T,win);am=np.percentile(aud,85);aR=at(eR,T,win)
    for k in list(mel):                                                       # must be something to hear at that moment
        if max(aR[k],aud[k])<.10*am: del mel[k]
    q=list(mel)                                                              # one bow stroke or smeared attack is one note, not two
    for a,b in zip(q[:-1],q[1:]):
        if a in mel and b in mel and b-a<=1 and T[b]-T[a]<.21 and mel[a]==mel[b] and (live or str_[b]<.75*str_[a]):
            if live and metric0(b,dv)>metric0(a,dv) and str_[b]>.6*str_[a]: del mel[a]
            else: del mel[b]
    # --- drums on the grid
    K=at(eK,T,.02);Sn=at(eS,T,.02);kn=K/(np.percentile(K,95)+1e-9);sn=Sn/(np.percentile(Sn,95)+1e-9)
    slot=np.arange(N);inb=slot%dv;bar=slot%bl;bt=bar//dv
    metric=np.where(inb==0,np.array([1.,.62,.82,.62] if M==4 else [1.,.6,.66])[bt],np.where((inb*2==dv)|((dv==3)&(inb==2)),.36,.10))
    # --- what each two bars are about: the tune where there is one, the beat where there isn't
    ev={k:dict(p=mel[k],s=str_[k],d=float(L[k,mel[k]]),kind='m') for k in mel}
    def rel(ks): return np.array([.75*metric[k]+.45*ev[k]['s']+.3*min(1.5,ev[k]['d']/.5) for k in ks])
    if has_drums:
        for u in range(nu):
            a,z=u*ul,(u+1)*ul;ks=[k for k in ev if a<=k<z and ev[k]['kind']=='m'];dens=len(ks)/(U*M)
            for k in range(a,z):                                              # fill rests longer than a beat and a half with the band
                if k in ev: continue
                near=[q for q in range(max(0,k-dv),min(N,k+dv+1)) if q in ev and ev[q]['kind']=='m']
                if any(abs(q-k)<dv and q!=k for q in near): continue
                prv=[q for q in range(max(0,k-6*dv),k) if q in ev and ev[q]['kind']=='m']
                if prv and T[prv[-1]]+ev[prv[-1]]['d']*.9>T[k]+.02 and ev[prv[-1]]['d']>.9*step[k]*dv*1.4: continue   # a held note is still ringing
                hit=max(kn[k],sn[k])
                if hit>.42 and (inb[k]==0 or (hit>.7 and dens<.6 and inb[k]*2==dv)): ev[k]=dict(p=None,s=.5*min(1.2,hit),d=.1,kind='k' if kn[k]>=.8*sn[k] else 's')
    ks=np.array(sorted(ev));
    # --- thin out: when two tiles are too close, the one that matters less to the ear goes
    def thin(keys,gap,cap=None,off16=0.):
        keys=list(keys);w=dict(zip(keys,rel(keys)))
        for k in keys:
            if ev[k]['kind']!='m': w[k]-=.25
            if metric[k]<.2: w[k]-=off16
        while True:
            c=[(w[a] if w[a]<w[b] else w[b],a if w[a]<w[b] else b) for a,b in zip(keys[:-1],keys[1:]) if T[b]-T[a]<gap-1e-3]
            if not c: break
            keys.remove(min(c)[1])
        if cap:                                                              # never more than this many a second over any two bars
            for u in range(nu):
                m=[k for k in keys if u*ul<=k<(u+1)*ul];mx=int(np.ceil(cap*(T[min(N-1,(u+1)*ul)]-T[u*ul])))
                for k in sorted(m,key=lambda k:w[k])[:max(0,len(m)-mx)]: keys.remove(k)
        return keys
    sp=float(np.median(np.diff(beats)))
    hard=thin(ks,.118,5.0);hr=len(hard)/(T[-1]-T[0]);norm=thin(hard,.205 if sp<.6 else .225,3.3 if hr<2.4 else float(np.clip(.85*hr,2.3,3.0)),.25);easy=thin([k for k in norm if metric[k]>.3 or ev[k]['d']>.8*sp],.40,1.9,.5)
    tier={k:3 for k in hard};tier.update({k:2 for k in norm});tier.update({k:1 for k in easy})
    # quiet spots: keep the feet moving with what the band is really playing there
    def topup(level,least,gap,strong):
        for u in range(nu):
            a,z=u*ul,min(N,(u+1)*ul);sec=T[z-1]-T[a]+step[z-1]
            have=[k for k in tier if a-dv<=k<z+dv and tier[k]<=level];need=int(least*sec)-sum(a<=k<z for k in have)
            c=[(.5*metric[k]+.5*min(1.3,max(kn[k],sn[k]) if has_drums else 0)+.35*min(1.3,aud[k]/am),k) for k in range(a,z) if metric[k]>=strong and aud[k]>.16*am and er_[k]>.12]
            for w_,k in sorted(c,reverse=True):
                if need<=0: break
                if tier.get(k,9)<=level or any(abs(T[k]-T[q])<gap for q in have): continue
                if any(q<k and ev[q]['kind']=='m' and T[q]+ev[q]['d']*.9>T[k]+.03 and ev[q]['d']>1.4*sp for q in have): continue
                if k not in ev: ev[k]=dict(p=None,s=.4,d=.1,kind='k' if kn[k]>=.8*sn[k] else 's')
                tier[k]=level;have.append(k);need-=1
    er_=np.interp(T,np.arange(len(mix[::512]))*512/SR,np.sqrt(np.convolve(mix**2,np.ones(4096)/4096,'same'))[::512]);er_=er_/(np.percentile(er_,90)+1e-9)
    topup(1,.8,.44,.5);topup(2,1.55,.3,.3);topup(3,2.6,.22,.3)
    # identical sections get identical tiles
    for i in range(nu):
        g=grp[i]
        if g!=i:
            A={k-g*ul for k in tier if g*ul<=k<(g+1)*ul};b_={k-i*ul for k in tier if i*ul<=k<(i+1)*ul}
            f=2*len(A&b_)/max(1,len(A)+len(b_))
            if f>.7:
                for q in b_: tier.pop(i*ul+q)
                for q in A:
                    k=i*ul+q
                    if max(aud[k],aR[k])<.08*am: continue
                    tier[k]=tier[g*ul+q];ev[k]={**ev[g*ul+q],'copy':g*ul+q}
    keys=sorted(tier);
    # --- lanes: up is right, down is left, same note same lane; chosen for the whole song at once
    P=np.array([ev[k]['p'] if ev[k]['p'] is not None else np.nan for k in keys],float);tt=T[keys];n=len(keys)
    i=0
    while i<n:                                                               # the same note over and over: step to the next lane every two beats
        j=i
        while j+1<n and P[j+1]==P[i] and tt[j+1]-tt[j]<1.5: j+=1
        if j-i>=4:
            for q in range(i,j+1): P[q]+=[0,1,0,-1][(keys[q]//(2*dv))%4]*.5
        i=j+1
    un=np.zeros((n,4))
    for i in range(n):
        if np.isnan(P[i]): o_=(keys[i]//(2*bl))%2;un[i]=([0,.3,.6,.9] if o_ else [.4,0,.4,.8]) if ev[keys[i]]['kind']=='k' else ([.9,.6,.3,0] if o_ else [.8,.4,0,.4]);continue
        a=np.searchsorted(tt,tt[i]-3.2);b=np.searchsorted(tt,tt[i]+3.2);w=P[a:b];w=w[~np.isnan(w)]
        r=((w<P[i]).sum()+.5*(w==P[i]).sum())/len(w)*4-.5 if len(w)>2 else 1.5
        if len(w)>2 and w.max()-w.min()<3: r=1.5+(P[i]-np.median(w))*.8
        un[i]=UNW*np.abs(np.arange(4)-r)
    bal=np.zeros(4);tw=np.array([1. if tier[k]<=2 else .35 for k in keys])
    for it in range(14):
        C=un+bal;D_=C[0].copy();bp=np.zeros((n,4),int)
        for i in range(1,n):
            dt=tt[i]-tt[i-1];tr=np.zeros((4,4));near=np.exp(-max(0,dt-.7)/.8)
            for a in range(4):
                for b in range(4):
                    d=b-a
                    if np.isnan(P[i]) or np.isnan(P[i-1]): c=.2*abs(d)*.3
                    else:
                        iv=P[i]-P[i-1]
                        if iv==0: c=0 if d==0 else 1.1+.1*abs(d)
                        else:
                            want=np.sign(iv)*(1 if abs(iv)<=4 else 2 if abs(iv)<=9 else 3);dd=d*np.sign(iv)
                            c=.28*abs(d-want) if dd>0 else (SM if d==0 else WR+.2*abs(d))
                        c*=near
                    if d==0 and dt<.19: c+=1.6*(1 if dt<.15 else .6)          # no hammering one lane at speed
                    tr[a,b]=c
            V=D_[:,None]+tr;bp[i]=V.argmin(0);D_=V.min(0)+C[i]
        la=np.zeros(n,int);la[-1]=D_.argmin()
        for i in range(n-1,0,-1): la[i-1]=bp[i][la[i]]
        ix={k:i for i,k in enumerate(keys)}
        for i,k in enumerate(keys):
            q=ev[k].get('copy')
            if q in ix: la[i]=la[ix[q]]
        u=np.bincount(la,weights=tw,minlength=4)/tw.sum();v=np.abs(u-.25).max()
        if it==0 or v<best_[0]: best_=(v,la.copy())
        if v<.09: break
        bal+=(.6+.15*it)*(u-.25)*(np.abs(u-.25)>.03)
    la=best_[1]
    lane=dict(zip(keys,la))
    # repeated sections: same lanes too
    for k in keys:
        c=ev[k].get('copy')
        if c in lane: lane[k]=lane[c]
    for a,b in zip(keys[:-1],keys[1:]):
        if lane[a]==lane[b] and T[b]-T[a]<.15: lane[b]=lane[b]+1 if lane[b]<2 else lane[b]-1
    # --- holds: long notes of the tune, let go before the next tile
    hold={}
    for t_ in (1,2):                                                         # an Easy tile holds until the next Easy or Normal one
        for i,k in enumerate(keys):
            e=ev[k]
            if e['kind']!='m' or tier[k]>2 or k in hold: continue
            nx=next((q for q in keys[i+1:] if tier[q]<=2),N);room=(nx-k)/dv;ring_=e['d']/sp
            inside=[q for q in keys if k<q<nx]
            if len(inside)>2 or (inside and inside[0]-k<=1): continue
            h=min(room-(.5 if room*sp>=.7 else .25),np.floor(ring_*2+.4)/2);h=np.floor(h*2)/2
            if (h>=1 and h*sp>=.45) or (h>=.5 and h*sp>=.5): hold[k]=float(min(h,8))
    for k,h in hold.items():
        for q in keys:
            if k<q<=k+(h+.25)*dv and q!=k and lane[q]==lane[k]: lane[q]=lane[k]+(1 if lane[k]<2 else -1)
    # --- times
    def attack(k):
        e=eR if ev[k]['kind']=='m' and aR[k]>.3*aud[k] else eM;i0=int(round(T[k]*SR/H));r=int(.045*SR/H);a=max(0,i0-r);w=e[a:i0+r+1]*(1-.35*np.abs(np.arange(a,min(len(e),i0+r+1))-i0)/r)
        return (a+int(np.argmax(w)))*H/SR
    out=[];strong=[]
    for k in keys:
        p=k/dv
        if live: p=float(np.interp(.85*attack(k)+.15*T[k],beats,np.arange(nb+1)));p=max(0,p)
        out.append([round(p,4),int(lane[k]),hold.get(k,0),int(tier[k])]);strong.append(aud[k]/am+.6*metric[k]+.4*ev[k]['s'])
    # accents: a second tile, on Hard only, where the whole band lands together
    busy=[(out[i][0],out[i][0]+out[i][2]+.3) for i in range(n) if out[i][2]]
    q=np.argsort(-np.array(strong));cnt=0
    for i in q:
        k=keys[i]
        if cnt>=.07*n: break
        if inb[k]!=0 or tier[k]>2 or hold.get(k) or any(a<=out[i][0]<=b for a,b in busy): continue
        if (i and T[k]-T[keys[i-1]]<.24) or (i+1<n and T[keys[i+1]]-T[k]<.24): continue
        l=out[i][1];out.append([out[i][0],{0:3,3:0,1:3,2:0}[l],0,3]);cnt+=1
    out.sort()
    info=dict(dv=dv,mel=sum(ev[k]['kind']=='m' for k in keys)/max(1,n),groups=len(set(grp)),units=nu,holds=len(hold),drums=bool(has_drums),n=[sum(o[3]<=q for o in out) for q in(1,2,3)],lanes=np.bincount([o[1] for o in out],minlength=4).tolist(),
        pitch=[[int(k),None if ev[k]['p'] is None else int(ev[k]['p'])+21,int(lane[k]),int(tier[k])] for k in keys])
    return out,info
