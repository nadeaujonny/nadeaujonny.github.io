"""Track Master chart maker.
  chart.py prepare <recording> <song id> <bpm> steady|live     levels, trims and encodes the song, and finds its beats
  chart.py build <song id> [...]                               separates it (once) and writes songs/<song id>.json
  chart.py tempo <recording>                                   suggests a bpm; steadiness near 1 means "steady"
Songs in FORCE count in three, or in triplets, and need telling. Needs librosa, basic-pitch, onnxruntime, scipy and ffmpeg.
"""
import sys,os,json,glob,subprocess,importlib.util
import numpy as np,tune as c
from separate import decode,run as separate
SR=c.SR;HERE=os.path.dirname(os.path.abspath(__file__));SONGS=HERE+'/../songs/';WORK=os.environ.get('WORK','work/');os.makedirs(WORK,exist_ok=True)
FORCE={'carolbells': {'bar': 3}, 'pirates': {'bar': 3}, 'moonlight': {'dv': 3}, 'garryowen': {'dv': 3}}

# --- tempo and beats
def tempo(y):
    """steady tempo, to a hundredth of a beat a minute, and how steady it is"""
    M=c.spec(y,512);e=c.rise(M,30,10000);e=e/e.std();t=np.arange(len(e))*c.H/SR
    k=8;m=len(e)//k*k;ec=e[:m].reshape(-1,k).sum(1);tc=t[:m].reshape(-1,k).mean(1)
    f=np.arange(70,185,.02)/60
    def P(mult):
        out=np.zeros(len(f),complex)
        # chirp by blocks
        for i in range(0,len(f),400): out[i:i+400]=np.exp(-2j*np.pi*np.outer(f[i:i+400]*mult,tc))@ec
        return np.abs(out)/len(ec)
    p1,p2,p4=P(1),P(2),P(4);bp=f*60;prior=np.exp(-.5*(np.log2(bp/125)/.55)**2)
    s=(p1+.9*p2+.6*p4)*prior;i=int(s.argmax())
    # steadiness: does each 8 s stretch keep the same phase?
    fb=f[i];ph=[]
    for a in range(0,len(tc),int(8/(tc[1]-tc[0]))):
        w=slice(a,a+int(8/(tc[1]-tc[0])));z=(np.exp(-2j*np.pi*2*fb*tc[w])*ec[w]).sum()/(np.abs(ec[w]).sum()+1e-9);ph.append(z)
    ph=np.array(ph);coh=abs((ph).sum())/np.abs(ph).sum()
    o=np.argsort(-s)[:4000];alts=[]
    for q in o:
        if all(abs(bp[q]/a-1)>.03 for a in alts): alts.append(round(float(bp[q]),2))
        if len(alts)>=4: break
    return float(bp[i]),float(coh),alts
def grid_steady(y,bpm):
    M=c.spec(y,512);e=c.rise(M,60,10000);lo=c.rise(M,30,140);t=np.arange(len(e))*c.H/SR;sp=60/bpm;n=np.arange(int(t[-1]/sp)-1)
    x=np.arange(0,sp,.002);g=lambda v,q:np.interp(q,t,v)
    es=np.convolve(e,np.ones(5)/5,'same');ls=np.convolve(lo,np.ones(5)/5,'same')
    s=np.array([.6*g(es,a+n*sp).sum()+1.0*g(ls,a+n*sp).sum()+.5*g(es,a+(n+.5)*sp).sum() for a in x]);t0=x[s.argmax()]
    return np.arange(t0,t[-1]+sp,sp)

H=128
def flux(S,sel):
    L=np.log1p(30*S[sel]/(np.percentile(S,99)+1e-9)); d=np.maximum(0,np.diff(L,axis=1,prepend=L[:,:1])).mean(0)
    k=SR//H; return np.maximum(0,d-np.convolve(d,np.ones(k)/k,'same'))
def follow(e,lo,hi):
    """beats of a live band: tempo path by Viterbi, then dynamic programming"""
    hop=int(.5*SR/H);n=int(6*SR/H);w=np.hanning(n);bs=np.geomspace(lo,hi,120);t=np.arange(n)*H/SR
    B=[np.exp(-2j*np.pi*np.outer(bs/60*m,t)) for m in (1,2)]
    P=np.pad(e,n//2);fr=range(0,len(e),hop);S=[]
    for i in fr: x=P[i:i+n]*w; S.append((abs(B[0]@x)+.7*abs(B[1]@x))/(x.sum()+1e-6))
    S=np.array(S);pen=.02*np.abs(np.subtract.outer(np.arange(120),np.arange(120)));D=S[0].copy();bp=[]
    for s in S[1:]: M=D[None]-pen; j=M.argmax(1); bp.append(j); D=M.max(1)+s
    p=[D.argmax()]
    for j in bp[::-1]: p.append(j[p[-1]])
    per=np.interp(np.arange(len(e)),np.arange(len(p))*hop,60/bs[np.array(p[::-1])])*SR/H
    en=e/e.std();g=np.exp(-.5*(np.arange(-6,7)/2.5)**2);en=np.convolve(en,g,'same')
    C=en.copy();bk=-np.ones(len(e),int)
    for i in range(len(e)):
        T=per[i];a=int(i-1.6*T);b=int(i-.6*T)
        if b<=0: continue
        a=max(a,0);q=np.arange(a,b);v=C[q]-120*np.log((i-q)/T)**2;k=v.argmax();C[i]=en[i]+v[k];bk[i]=q[k]
    i=len(e)-int(per[-1])+C[-int(per[-1]):].argmax();b=[]
    while i>=0: b.append(i);i=bk[i]
    return np.array(b[::-1])*H/SR
def dev(m,d,beats,dv=4):
    """median distance from the grid to the attack that belongs to it, over the song in quarters"""
    M=c.spec(m,256);e=c.rise(M,60,10000);D=c.spec(d,256);eD=c.rise(D,60,10000)
    src=eD if d.std()>.12*m.std() else e
    nb=len(beats)-1;T=np.interp(np.arange(nb*2)/2,np.arange(nb+1),beats);r=int(.04*c.SR/c.H);out=[];th=np.percentile(src,97)*.5
    for t in T:
        i=int(round(t*c.SR/c.H));a=max(0,i-r);w=src[a:i+r+1]
        if len(w)<5 or w.max()<th: out.append(np.nan);continue
        out.append(((a+w.argmax())*c.H/c.SR-t)*1000)
    out=np.array(out);q=np.array_split(out,4);return np.nanmedian(out),[round(float(np.nanmedian(x)),1) if np.isfinite(x).sum()>5 else None for x in q],np.nanmean(abs(out-np.nanmedian(out))<12)

# --- a new song
def prepare(src,slug,bpm,live,maxs=150,skip=0.):
    y=decode(src,SR,1)[0]
    if skip: y=y[int(skip*SR):]
    k=SR//50;r=np.sqrt((y[:len(y)//k*k].reshape(-1,k)**2).mean(1));act=np.where(r>.03*np.percentile(r,98))[0]/50;tin,tout=act[0],act[-1]
    if live:
        import librosa
        Q=np.abs(librosa.stft(y,n_fft=1024,hop_length=H));e=flux(Q,librosa.fft_frequencies(sr=SR,n_fft=1024)>0);beats=follow(e,bpm*.84,bpm*1.19);beats=beats[beats>=max(0,tin-.08)]
    else: beats=grid_steady(y,bpm);beats=beats[beats>=max(0,tin-.06)]
    lead=max(0,min(beats[0]-.6,tin-.05));lead=lead if lead>1.2 else 0        # no long silence at the start
    y=y[int(lead*SR):];beats=beats-lead;tout-=lead
    end=tout;fade=False
    if tout-beats[0]>maxs+12: q=np.searchsorted(beats,beats[0]+maxs)//32*32;end=beats[q];fade=True
    durout=min(end+(.4 if fade else 2.5),len(y)/SR);fd=beats[-1]*0+8*60/bpm if fade else .3
    pre=['-ss',f'{skip+lead:.4f}','-i',src,'-t',f'{durout:.3f}']
    ln=subprocess.run(['ffmpeg']+pre+['-af','loudnorm=I=-14:TP=-1.5:print_format=json','-f','null','-'],capture_output=True,text=True).stderr;m=json.loads(ln[ln.rindex('{'):ln.rindex('}')+1])
    g=min(-14-float(m['input_i']),-1.0-float(m['input_tp'])+2.5)
    subprocess.run(['ffmpeg','-v','error','-y']+pre+['-af',f'volume={g:.2f}dB,alimiter=limit=0.9:level=0,afade=t=out:st={durout-fd:.3f}:d={fd:.3f}','-ar','44100','-ac','2','-c:a','libmp3lame','-b:a','128k','-map_metadata','-1',SONGS+slug+'.mp3'],check=True)
    nb=int(np.searchsorted(beats,end+.05))
    while len(beats)<=nb+4: beats=np.r_[beats,2*beats[-1]-beats[-2]]
    json.dump(dict(bpm=round(bpm if not live else 60/float(np.median(np.diff(beats[:nb]))),2),live=live,dur=round(durout,2),end=round(float(end),3),beats=beats[:nb+1].round(4).tolist()),open(WORK+slug+'.grid.json','w'))
    print(slug,'nb',nb,'first %.2f'%beats[0],'dur %.0f'%durout,'sd %.4f'%np.diff(beats[:nb]).std(),flush=True)

# --- the chart
def build(k):
    mp=SONGS+k+'.mp3';st=WORK+k+'.npz'
    if not os.path.exists(st): separate(mp,st)
    z=np.load(st);m,d,r=(z[q].astype(np.float32)/32768 for q in('mix','drums','rest'))
    g=WORK+k+'.grid.json';j=json.load(open(g if os.path.exists(g) else SONGS+k+'.json'))        # an existing chart can be rebuilt from its own beats
    B=np.array(j['beats']);live=np.diff(B).std()>.0015;bpm=j['bpm'];dur=j['dur'];fo=FORCE.get(k,{})
    full=len(m)/SR;assert abs(full-dur)<.3 or full>dur-.3,(k,full,dur)
    sh=0;M=fo.get('bar',4)
    if not live:
        for _ in range(4):
            q=dev(m,d,B)[0]
            if not np.isfinite(q) or abs(q)<.8 or abs(sh+q)>60: break
            sh+=float(q);B=B+q/1000
    one=fo.get('one',c.downbeat(B[:(len(B)-1)//M*M+1],r,d,M))
    sp0=B[1]-B[0]
    if one:
        add=M-one
        if B[0]-add*sp0>=0: B=np.r_[B[0]-sp0*np.arange(add,0,-1),B]
        else: B=B[one:]
    while B[0]<-.004: B=B[M:]
    B[0]=max(0,B[0])
    en_=np.sqrt(np.convolve(m**2,np.ones(2048)/2048,'same')+1e-12)[::512];ten=np.arange(len(en_))*512/SR;er=np.interp((B[:-1]+B[1:])/2,ten,en_)
    # drop silent bars at either end, finish on a whole bar
    thr=.05*np.percentile(er,90)
    while len(B)>40 and er[:M].max()<thr: B=B[M:];er=er[M:]
    nb=(len(B)-1)//M*M;rem=len(B)-1-nb
    if rem>=2 and er[nb:].max()>.25*np.median(er):
        while len(B)-1<nb+M: B=np.r_[B,2*B[-1]-B[-2]]
        nb+=M
    B=B[:nb+1]
    while nb>40 and np.interp((B[nb-M:nb]+B[nb-M+1:nb+1])/2,ten,en_).max()<thr: nb-=M;B=B[:nb+1]
    notes,info=c.analyse(m,d,r,B,live=live,dv=fo.get('dv'),M=M)
    last=max(n[0]+n[2] for n in notes);cut=int(np.ceil((last+M)/M)*M)          # don't run on through a long fade with nothing to do
    if cut<nb: nb=cut;B=B[:nb+1]
    er=np.interp((B[:-1]+B[1:])/2,ten,en_);be=np.clip(er/np.percentile(er,95)*9,0,9).round().astype(int)
    nbar=nb//M;eb=er.reshape(nbar,M).mean(1);e8=np.array([eb[i:i+8].mean() for i in range(max(1,nbar-8))]);pv=int(e8.argmax())
    x=decode(mp,44100,1)[0];cum=np.cumsum(x[:44100*90].astype(float)**2)/44100;marks=[[float(round(q,4)),round(float(np.searchsorted(cum,q)/44100),4)] for q in cum[-1]*np.array([.05,.15,.3,.45,.6,.8])]
    json.dump(dict(bpm=round(float(bpm),2),dur=dur,preview=round(float(B[pv*M]),2),beats=[round(float(b),4) for b in B],**({'bar':M} if M!=4 else {}),energy=''.join(map(str,be)),notes=notes,marks=marks),open(SONGS+k+'.json','w'),separators=(',',':'))
    pi=info.pop('pitch');json.dump(dict(pitch=pi,**info,one=one,live=bool(live)),open(WORK+k+'.info','w'));sec=B[-1]-B[0]
    print(f"{k:15s} {bpm:6.1f} {'live' if live else 'dawn'[:4]} one {one} shift {sh:+5.1f}ms dv{info['dv']} n/s {' '.join('%.2f'%(q/sec) for q in info['n'])} tune {info['mel']:.0%} holds {info['holds']} grp {info['groups']}/{info['units']} lanes {info['lanes']}",flush=True)

if __name__=='__main__':
    a=sys.argv[1:]
    if a[:1]==['prepare']: prepare(a[1],a[2],float(a[3]),a[4]=='live')
    elif a[:1]==['build']: [build(k) for k in a[1:]]
    elif a[:1]==['tempo']: print(tempo(decode(a[1],SR,1)[0]))
    else: print(__doc__)
