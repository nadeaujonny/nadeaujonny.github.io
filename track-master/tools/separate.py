"""Splits a recording into drums and everything else with an open MDX-Net model.  separate.py <audio> <out.npz>
Needs onnxruntime, scipy, ffmpeg and kuielab_a_drums.onnx in $MODELS, from github.com/TRvlvr/model_repo (release all_public_uvr_models)."""
import sys,os,time,subprocess,numpy as np,onnxruntime as ort,scipy.signal as ss
M=os.environ.get('MODELS','models')+'/kuielab_a_%s.onnx';NF=dict(vocals=6144,drums=4096,bass=16384,other=8192);HOP=1024;SR=44100
_s={}
def sess(n):
    if n not in _s:
        o=ort.SessionOptions();o.intra_op_num_threads=int(os.environ.get('NT','2'));_s[n]=ort.InferenceSession(M%n,o,providers=['CPUExecutionProvider'])
    return _s[n]
def decode(p,sr=SR,ch=2,maxs=None):
    a=['ffmpeg','-v','error','-i',p]+(['-t',str(maxs)] if maxs else [])+['-ac',str(ch),'-ar',str(sr),'-f','f32le','-']
    return np.frombuffer(subprocess.run(a,capture_output=True,check=True).stdout,np.float32).reshape(-1,ch).T.copy()
def split(x,name,over=.12):
    s=sess(name);_,_,F,T=s.get_inputs()[0].shape;n=NF[name];L=HOP*(T-1);w=np.hanning(n+1)[:-1].astype(np.float32)
    step=int(L*(1-over));N=x.shape[1];pad=n//2;X=np.pad(x,((0,0),(L//8,L+n)));out=np.zeros_like(X);W=np.zeros(X.shape[1],np.float32);fade=np.minimum(1,np.minimum(np.arange(L),np.arange(L)[::-1])/(L*over/2)+1e-3).astype(np.float32)
    norm=None
    for a in range(0,N+L//8,step):
        c=X[:,a:a+L]
        if c.shape[1]<L: c=np.pad(c,((0,0),(0,L-c.shape[1])))
        y=np.pad(c,((0,0),(pad,pad)),mode='reflect');fr=np.lib.stride_tricks.sliding_window_view(y,n,axis=1)[:,::HOP][:,:T]*w
        Z=np.fft.rfft(fr,axis=2)[:,:,:F].astype(np.complex64)         # ch,T,F
        inp=np.stack([Z[0].real,Z[0].imag,Z[1].real,Z[1].imag]).transpose(0,2,1)[None].astype(np.float32)
        o=s.run(None,{s.get_inputs()[0].name:inp})[0][0].transpose(0,2,1)
        S=np.zeros((2,T,n//2+1),np.complex64);S[0,:,:F]=o[0]+1j*o[1];S[1,:,:F]=o[2]+1j*o[3]
        fr=np.fft.irfft(S,n,axis=2).astype(np.float32)*w;y=np.zeros((2,L+n),np.float32);ww=np.zeros(L+n,np.float32)
        for t in range(T): y[:,t*HOP:t*HOP+n]+=fr[:,t];ww[t*HOP:t*HOP+n]+=w*w
        y=(y/np.maximum(ww,1e-3))[:,pad:pad+L];e=min(L,out.shape[1]-a)
        out[:,a:a+e]+=(y*fade)[:,:e];W[a:a+e]+=fade[:e]
    return (out/np.maximum(W,1e-4))[:,L//8:L//8+N]
def run(p,out,maxs=170):
    x=decode(p,maxs=maxs);d=split(x,'drums');r=x-d
    f=lambda v:np.clip(ss.resample_poly(v.mean(0),1,2)*32767,-32768,32767).astype(np.int16)
    np.savez(out,mix=f(x),drums=f(d),rest=f(r))
if __name__=='__main__':
    t=time.time();run(*sys.argv[1:3]);print(sys.argv[2],round(time.time()-t),'s',flush=True)
