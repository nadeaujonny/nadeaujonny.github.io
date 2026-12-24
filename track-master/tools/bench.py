"""Scores the chart maker on made-up songs, where the right answer is known: folk tunes given a random band.
  bench.py make <folder> <seed>     bench.py score <folder>
Prints, for Easy, Normal and Hard: tiles that land on a note of the tune, notes of the tune that got a tile, and how often
the lanes move the way the tune does. Needs music21, pretty_midi and fluidsynth as well as chart.py's packages."""
import sys,os,json,glob,random,numpy as np
def make(D,seed):
    import pretty_midi as pm,soundfile as sf,music21 as m21
    os.makedirs(D,exist_ok=True);random.seed(seed);np.random.seed(seed)
    SF=os.path.dirname(pm.__file__)+'/TimGM6mb.sf2'
    paths=[p for p in m21.corpus.getComposer('essenFolksong')]
    pool=[]
    for p in paths[30:60]:
        try: sc=m21.converter.parse(p)
        except Exception as e: continue
        for s in (sc.scores if hasattr(sc,'scores') else [sc]):
            try:
                ts=s.recurse().getElementsByClass(m21.meter.TimeSignature)
                if not ts or ts[0].ratioString!='4/4' or len(ts)>1: continue
                f=s.flatten().notes; ev=[(float(n.offset),n.pitch.midi,float(n.quarterLength)) for n in f if n.isNote]
                if len(ev)<40 or ev[-1][0]<28: continue
                if any(abs(o*4-round(o*4))>1e-3 for o,_,_ in ev): continue
                pool.append(ev)
            except Exception: pass
        if len(pool)>60: break
    print(len(pool)); random.shuffle(pool)
    LEADS=[0,24,30,81,56,11,48,73,105,66,0,0];CH=[0,25,30,89,4,48,24,0,29,88,25,16]
    for k in range(10):
        ev=pool[k];L=int(np.ceil((ev[-1][0]+ev[-1][2])/4)*4);bpm=random.choice([92,104,112,120,128,140,150,165]);sp=60/bpm;t0=.6;swing=0
        seq=[(o+r*L,p,d) for r in range(4) for o,p,d in ev];nb=4*L;nb=min(nb,int(70/sp)//4*4);seq=[x for x in seq if x[0]<nb]
        sh=random.choice([0,3,5,7]) + (12 if np.mean([p for _,p,_ in seq])<66 else 0)
        P=pm.PrettyMIDI(initial_tempo=bpm);T=lambda b:t0+b*sp
        lead=pm.Instrument(LEADS[k]);ch=pm.Instrument(CH[k]);ba=pm.Instrument(33);dr=pm.Instrument(0,is_drum=True)
        for o,p,d in seq: lead.notes.append(pm.Note(int(random.gauss(100,8)) if random.random()<.99 else 90,p+sh,T(o),T(o+d*.92)))
        tri=[(r,q) for r in range(12) for q in((0,4,7),(0,3,7))]
        style=random.choice(['rock','four','funk','half'])
        for b in range(0,nb,4):
            h=np.zeros(12)
            for o,p,d in seq:
                if b<=o<b+4: h[(p+sh)%12]+=d
            r,q=max(tri,key=lambda z:sum(h[(z[0]+i)%12] for i in z[1])+(.01*(z[1][1]==4)))
            for o in ([0,1,2,3] if style!='funk' else [0,1.5,2.5,3]):
                for i in q: ch.notes.append(pm.Note(66,48+(r+i)%12,T(b+o),T(b+o+.8)))
            for o in ([0,2,2.5] if style!='four' else [0,.5,1,1.5,2,2.5,3,3.5]): ba.notes.append(pm.Note(90,36+r%12-(12 if r%12>7 else 0),T(b+o),T(b+o+.45)))
            kk={'rock':[0,2,2.5],'four':[0,1,2,3],'funk':[0,.75,2.5],'half':[0,1.5]}[style];ss={'rock':[1,3],'four':[1,3],'funk':[1,3,3.75],'half':[2]}[style]
            for o in kk: dr.notes.append(pm.Note(110,36,T(b+o),T(b+o)+.1))
            for o in ss: dr.notes.append(pm.Note(108,38,T(b+o),T(b+o)+.1))
            for o in np.arange(0,4,.5): dr.notes.append(pm.Note(70,42,T(b+o),T(b+o)+.1))
            if b%16==0: dr.notes.append(pm.Note(100,49,T(b),T(b)+1))
        drums=k%4!=3
        P.instruments+= [lead,ch,ba]+([dr] if drums else [])
        x=P.fluidsynth(fs=44100,sf2_path=SF);x=np.asarray(x);x=np.concatenate([x,np.zeros(44100)]);x=x/abs(x).max()*.8
        sf.write(f'{D}/b{k:02d}.wav',x,44100);json.dump(dict(bpm=bpm,t0=t0,nb=nb,mel=[(o,p+sh,d) for o,p,d in seq],drums=drums),open(f'{D}/b{k:02d}.json','w'))
        print(k,bpm,LEADS[k],style,nb,len(x)/44100)
def ev(f,g,tier):
    c=json.load(open(f));b=json.load(open(g));B=np.array(c['beats']);sp=60/b['bpm']
    N=[n for n in c['notes'] if n[3]<=tier];
    seen={};
    for n in N: seen.setdefault(n[0],n)      # one per moment
    N=list(seen.values());t=np.interp([n[0] for n in N],np.arange(len(B)),B);la=np.array([n[1] for n in N])
    mt=np.array([b['t0']+o*sp for o,_,_ in b['mel']]);mp=np.array([p for _,p,_ in b['mel']])
    j=np.array([np.argmin(abs(mt-x)) for x in t]);d=t-mt[j];ok=abs(d)<.055
    prec=ok.mean();rec=len(set(j[ok]))/len(mt)
    ii=np.where(ok)[0];g_=[];
    for a,b_ in zip(ii[:-1],ii[1:]):
        if t[b_]-t[a]>2: continue
        dp=np.sign(mp[j[b_]]-mp[j[a]]);dl=np.sign(la[b_]-la[a]);g_.append(dp==dl)
    # any true event (16th grid)
    q=(t-b['t0'])/sp*4;grid=np.abs(q-np.round(q))*sp/4*1000
    return prec,rec,np.mean(g_),np.median(d[ok])*1000,np.percentile(grid,90),len(N)/(B[-1]-B[0])
def score(D):
    import tune
    from separate import run
    R={1:[],2:[],3:[]}
    for g in sorted(glob.glob(D+'/b*.wav')):
        z,j=g[:-3]+'npz',g[:-3]+'json'
        if not os.path.exists(z): run(g,z)
        b=json.load(open(j));z=np.load(z);m,d,r=(z[q].astype(np.float32)/32768 for q in('mix','drums','rest'));beats=b['t0']+np.arange(b['nb']//4*4+1)*60/b['bpm']
        json.dump(dict(beats=beats.tolist(),notes=tune.analyse(m,d,r,beats)[0]),open(g[:-3]+'chart','w'))
        for t in R: R[t].append(ev(g[:-3]+'chart',j,t)[:3])
    for t,n in((1,'Easy'),(2,'Normal'),(3,'Hard')): print(f'{n:7s} on the tune %.2f  tune covered %.2f  lanes follow %.2f'%tuple(np.mean(R[t],0)))
if __name__=='__main__': make(sys.argv[2],int(sys.argv[3])) if sys.argv[1]=='make' else score(sys.argv[2])
