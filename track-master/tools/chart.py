"""Chart a recording. Usage: chart.py <raw id> <slug> <bpm or 0=follow the band> [max_seconds]
Writes songs/<slug>.mp3 and songs/<slug>.json"""
import sys,os,json,subprocess,warnings,logging; warnings.filterwarnings('ignore'); logging.disable(50)
import numpy as np, librosa, soundfile as sf
RAW=os.environ.get('RAW','raw/');OUT=os.environ.get('OUT','songs/');os.makedirs(OUT,exist_ok=True)
SR=22050;H=128;LANES=4;BIAS=.012   # attacks sit this far after the onset peak; the limiter adds 5 ms more
def flux(S,sel):
    L=np.log1p(30*S[sel]/(np.percentile(S,99)+1e-9)); d=np.maximum(0,np.diff(L,axis=1,prepend=L[:,:1])).mean(0)
    k=SR//H; return np.maximum(0,d-np.convolve(d,np.ones(k)/k,'same'))
def peakat(e,t,w=.03):
    i=np.round(np.atleast_1d(t)*SR/H).astype(int);r=int(w*SR/H);out=np.zeros(len(i))
    for o in range(-r,r+1): out=np.maximum(out,e[np.clip(i+o,0,len(e)-1)]*(1-.4*abs(o)/r))
    return out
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
def main(rid,slug,bpm,maxs=150):
    wav=RAW+rid+'.wav';y,_=librosa.load(wav,sr=SR,mono=True)
    rms=librosa.feature.rms(y=y,hop_length=H)[0];act=np.where(rms>.03*rms.max())[0];t_in,t_out=act[0]*H/SR,act[-1]*H/SR
    S=np.abs(librosa.stft(y,n_fft=1024,hop_length=H));f=librosa.fft_frequencies(sr=SR,n_fft=1024)
    e=flux(S,f>0);lo=flux(S,f<150);mid=flux(S,(f>1500)&(f<6000));t=np.arange(len(e))*H/SR
    live=not bpm
    if live:
        lohi=(88,178) if rid!='39' else (70,190); beats=follow(e,*lohi)
        bpm=60/np.median(np.diff(beats)); beats=beats[beats>=max(0,t_in-.05)]
    else:
        spb=60/bpm
        n=np.arange(int(t[-1]/spb)-1);c=np.arange(0,spb,.001)
        sc=np.array([.6*peakat(e,x+n*spb,.012).sum()+1.0*peakat(lo,x+n*spb,.012).sum()+.5*peakat(e,x+(n+.5)*spb,.012).sum() for x in c])
        t0=c[sc.argmax()]; fine=np.arange(t0-.015,t0+.015,.0005); q=np.arange(int(t[-1]/spb*4)-4)*spb/4
        ei=lambda x:np.interp(x,t,e)
        t0=fine[np.argmax([ei(x+q).sum() for x in fine])]; beats=np.arange(t0%spb,t[-1],spb)
    # downbeat: kick plus harmony change
    chroma=librosa.feature.chroma_stft(S=S**2,sr=SR,n_fft=1024);bi=np.clip((beats*SR/H).astype(int),0,S.shape[1]-1)
    C=np.array([chroma[:,a:max(b,a+1)].mean(1) for a,b in zip(bi[:-1],bi[1:])]);C/=np.linalg.norm(C,axis=1,keepdims=True)+1e-9
    ch=np.r_[0,1-(C[1:]*C[:-1]).sum(1)];lb=peakat(lo,beats)[:len(ch)];eb=peakat(e,beats)[:len(ch)]
    z=lambda v:(v-v.mean())/(v.std()+1e-9);sc=[(z(ch)*1.2+z(lb)+.5*z(eb))[k::4].mean() for k in range(4)];d=int(np.argmax(sc))
    beats=beats[d:]
    while beats[0]<t_in-.06 and len(beats)>8: beats=beats[4:]
    # length: whole song when short, else stop on an 8-bar line with a fade
    end=t_out;fade=False
    if t_out-beats[0]>maxs+12:
        k=np.searchsorted(beats,beats[0]+maxs)//32*32;end=beats[k];fade=True
    nb=int(np.searchsorted(beats,end+.05));nb=max(4,int(round(nb/4))*4)
    while len(beats)<=nb: beats=np.r_[beats,2*beats[-1]-beats[-2]]
    beats=beats[:nb+1]
    # subdivision: straight 16ths or triplets
    B=lambda fr:np.interp(np.arange(nb)+fr,np.arange(nb+1),beats)
    tri=np.mean([peakat(e,B(x),.012).mean() for x in (1/3,2/3)]);st=np.mean([peakat(e,B(x),.012).mean() for x in (.25,.5,.75)]);half=peakat(e,B(.5),.012).mean();dv=3 if tri>1.15*st and tri>half else 4
    pos=np.arange(nb*dv)/dv;T=np.interp(pos,np.arange(nb+1),beats)
    # transcription
    from basic_pitch.inference import predict,Model
    import basic_pitch
    cut=f'/tmp/{slug}_c.wav';sf.write(cut,y[:int((beats[-1]+3)*SR)],SR)
    so=sys.stdout;sys.stdout=open(os.devnull,'w')
    _,_,ev=predict(cut,Model(os.path.dirname(basic_pitch.__file__)+'/saved_models/icassp_2022/nmp.onnx'),onset_threshold=.5,frame_threshold=.3,minimum_note_length=70);sys.stdout=so
    ev=[x[:4] for x in ev];sal=np.zeros(len(pos));pit=np.full(len(pos),np.nan);dur=np.zeros(len(pos))
    for a,b,p,amp in ev:
        if p<43 or p>96: continue
        k=int(np.argmin(np.abs(T-a)))
        if abs(T[k]-a)>.06: continue
        s=amp*(1+.018*(p-55))              # lead lines sit on top
        if s>sal[k]: sal[k]=s;pit[k]=p;dur[k]=b-a
    on=peakat(e,T,.035 if live else .022);kick=peakat(lo,T);sn=peakat(mid,T)
    def local(v,w=16*dv):                    # louder than its surroundings, so quiet parts still get notes
        m=np.array([np.percentile(v[max(0,i-w):i+w],92) for i in range(len(v))]);return v/np.maximum(m,.35*np.percentile(v,95)+1e-9)
    s=.95*np.minimum(1.3,local(on))+.8*np.minimum(1.3,local(sal))+.25*np.minimum(1.2,local(kick))
    s=s*np.minimum(1,on/(.25*np.percentile(on,85)+1e-9))   # nothing audible starts here: no note
    slot=np.arange(len(pos))%dv;s=s*np.where(slot==0,1.18,np.where(slot*2==dv,1.05,.86))
    er=np.interp(T,t,rms);s[er<.06*np.percentile(rms,90)]=0
    # bars that repeat share one chart
    bl=4*dv;nbar=nb//4;Sb=s.reshape(nbar,bl);Pb=pit.reshape(nbar,bl);ref=list(range(nbar))
    def feat(i): v=Sb[i]-Sb[i].mean();return v/(np.linalg.norm(v)+1e-9)
    def pc(i): h=np.zeros((bl,12));k=~np.isnan(Pb[i]);h[np.where(k)[0],(Pb[i][k]%12).astype(int)]=1;return h.ravel()/(np.sqrt(k.sum())+1e-9)
    for i in range(nbar):
        c=[(.5*feat(i)@feat(j)+.5*pc(i)@pc(j),j) for j in range(i) if ref[j]==j and (i-j)%2==0]
        if c and max(c)[0]>.72: ref[i]=max(c)[1]
    energy=np.array([er[i*bl:(i+1)*bl].mean() for i in range(nbar)]);en=np.clip(energy/np.percentile(energy,90),.2,1.1)
    tier=np.zeros(len(pos),int);sec=lambda b:beats[b*4+4]-beats[b*4]
    rate=[(1.55,.40),(2.75,.55),(4.1,.75)]
    for i in range(nbar):
        if ref[i]!=i: continue
        for tr,(r,gap) in enumerate(rate):
            want=int(round(r*sec(i)*(.55+.45*en[i])));mg=[.34,.21,.135][tr]
            for k in np.argsort(-Sb[i]):
                have=np.where(tier[i*bl:(i+1)*bl]>0)[0]
                if len(have)>=want or Sb[i][k]<[.55,.5,.45][tr]: break
                if tier[i*bl+k]: continue
                if all(abs(T[i*bl+k]-T[i*bl+h])>=mg for h in have): tier[i*bl+k]=tr+1
    for i in range(nbar):
        if ref[i]!=i:
            a=tier[ref[i]*bl:(ref[i]+1)*bl].copy();a[(Sb[i]<=0.12)]=0;tier[i*bl:(i+1)*bl]=a
    # lanes: follow the tune, phrase by phrase
    lane=np.full(len(pos),-1);idx=np.where(tier>0)[0];alt=0;lastk=-9;ll=1;lp=np.nan
    for i in range(nbar):
        if ref[i]!=i:
            src=lane[ref[i]*bl:(ref[i]+1)*bl];lane[i*bl:(i+1)*bl]=np.where(tier[i*bl:(i+1)*bl]>0,src,-1);k=np.where(lane[i*bl:(i+1)*bl]>=0)[0]
            if len(k): lastk=i*bl+k[-1];ll=lane[lastk];lp=pit[lastk]
            continue
        w=[pit[k] for k in idx if (i//2*2-1)*bl<=k<(i//2*2+3)*bl and not np.isnan(pit[k])]
        qs=np.quantile(w,[.25,.5,.75]) if len(w)>=4 else None
        for k in idx[(idx>=i*bl)&(idx<(i+1)*bl)]:
            dt=T[k]-T[lastk] if lastk>=0 else 9
            if qs is not None and not np.isnan(pit[k]):
                p=pit[k];L=int(np.searchsorted(qs,p,side='left')+np.searchsorted(qs,p,side='right'));L=(L+(alt%2))//2
                if not np.isnan(lp) and dt<1.2:
                    if p>lp and L<=ll: L=min(3,ll+1)
                    elif p<lp and L>=ll: L=max(0,ll-1)
                    elif p==lp and dt>=.3: L=ll
                lp=p
            else:
                L=[1,2,0,3][alt%4] if kick[k]>sn[k] else [2,1,3,0][alt%4];alt+=1
            if L==ll and dt<.24: L=L+1 if (L<2 and alt%2==0) or L==0 else L-1;alt+=1
            lane[k]=int(np.clip(L,0,3));ll=lane[k];lastk=k
    # holds: a long lead note with room after it
    notes=[];keys=np.where(tier>0)[0];hold={}
    for n,k in enumerate(keys):
        if tier[k]>1: continue
        nx=[j for j in keys[n+1:n+40] if tier[j]==1];g=(pos[nx[0]]-pos[k]) if nx else 0;db=dur[k]/(T[min(k+dv,len(T)-1)]-T[k]+1e-9)
        if g>=1.5 and db>=1.1: hold[k]=round(min(g-.75 if g<2.5 else g-1,db,6)*2)/2
    for k in keys:                           # nothing else in that lane, and no quick notes on Normal, while a hold is down
        for h,L in hold.items():
            if h<k and pos[k]<=pos[h]+L+.25 and k not in hold:
                if lane[k]==lane[h]: lane[k]=(lane[h]+2)%4
                if tier[k]==2: tier[k]=3
    acc=s*np.where(np.arange(len(pos))%bl==0,1.3,np.where(np.arange(len(pos))%dv==0,1,.7));th=np.quantile(acc[keys],.88) if len(keys) else 9
    for k in keys:
        p=float(pos[k])
        if live:                             # put the tile on the real attack, not on the ruler
            i0=int(T[k]*SR/H);r=int(.035*SR/H);j=i0-r+int(np.argmax(e[max(0,i0-r):i0+r+1]));p=float(np.interp(j*H/SR,beats,np.arange(nb+1)))
        p=max(0,p);notes.append([round(p,4),int(lane[k]),hold.get(k,0),int(tier[k])])
        if acc[k]>=th and k not in hold and k%dv==0 and not any(h<=k and pos[k]<=pos[h]+L+.3 for h,L in hold.items()): notes.append([round(p,4),3-int(lane[k]) if lane[k] in(0,3) else int(lane[k]+2)%4,0,3])
    notes.sort()
    # audio out: same clock as the chart, tidy level
    dur_out=beats[-1]+(.4 if fade else 2.5);dur_out=min(dur_out,len(y)/SR);fd=beats[-1]-beats[-9] if fade else .3
    mp=OUT+slug+'.mp3'
    ln=subprocess.run(['ffmpeg','-i',wav,'-t',str(dur_out),'-af','loudnorm=I=-14:TP=-1.5:print_format=json','-f','null','-'],capture_output=True,text=True).stderr;m=json.loads(ln[ln.rindex('{'):ln.rindex('}')+1])
    g=min(-14-float(m['input_i']),-1.0-float(m['input_tp'])+2.5)
    subprocess.run(['ffmpeg','-v','error','-y','-i',wav,'-t',str(dur_out),'-af',f'volume={g:.2f}dB,alimiter=limit=0.9:level=0,afade=t=out:st={dur_out-fd:.3f}:d={fd:.3f}','-ar','44100','-c:a','libmp3lame','-b:a','128k','-map_metadata','-1',mp],check=True)
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',mp,'-ac','1','-ar','44100','-f','f32le','-'],capture_output=True).stdout,np.float32)
    cum=np.cumsum(x[:44100*90].astype(float)**2)/44100;marks=[[float(round(c,4)),round(float(np.searchsorted(cum,c)/44100),4)] for c in cum[-1]*np.array([.05,.15,.3,.45,.6,.8])]
    en8=np.array([energy[i:i+8].mean() for i in range(max(1,nbar-8))]);pv=int(en8.argmax());be=np.interp(np.linspace(0,nb*dv-1,nb).astype(int),np.arange(len(er)),er);be=np.clip(be/np.percentile(be,95)*9,0,9).round().astype(int)
    cnt=[sum(n[3]<=k for n in notes) for k in(1,2,3)];sp=beats[-1]-beats[0]
    json.dump(dict(bpm=round(float(bpm),2),dur=round(float(dur_out),2),preview=round(float(beats[pv*4]),2),beats=[round(float(b)+BIAS+.005,4) for b in beats],energy=''.join(map(str,be)),notes=notes,marks=marks),open(OUT+slug+'.json','w'),separators=(',',':'))
    # how close do tiles land to an attack?
    pk=librosa.util.peak_pick(e,pre_max=4,post_max=4,pre_avg=20,post_avg=20,delta=.15*e.std(),wait=6)*H/SR;nt=np.interp([n[0] for n in notes],np.arange(nb+1),beats);df=np.array([pk[np.argmin(abs(pk-q))]-q for q in nt])*1000
    print(f"{slug:18s} bpm {bpm:6.1f} dv{dv} {sp:5.0f}s first {beats[0]:.2f} | n/s {cnt[0]/sp:.2f} {cnt[1]/sp:.2f} {cnt[2]/sp:.2f} holds {len(hold)} reuse {sum(r!=i for i,r in enumerate(ref))}/{nbar} lanes {np.bincount([n[1] for n in notes],minlength=4)} | err med {np.median(df):+.0f}ms within30 {np.mean(abs(df)<30):.0%} pitched {np.mean(~np.isnan(pit[keys])):.0%} {os.path.getsize(mp)/1e6:.1f}MB",flush=True)
if __name__=='__main__': main(sys.argv[1],sys.argv[2],float(sys.argv[3]),*(float(x) for x in sys.argv[4:]))
