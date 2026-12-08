"""Find, per letter, a Kokoro voice/speed/phoneme pattern whose letter NAME and letter SOUND are heard correctly.
Checked with the wav2vec2 phoneme recognizer on the MP3 as shipped, played the way the app plays it, and it must
pass twice (clean and with faint noise added) so one lucky guess can't pick a clip.
usage: asr-venv/bin/python search_letters.py <clip-dir-with-context-clips> <out-picks.json> [letters]
Letter names are spoken at the end of a short phrase ("The letter, A.") and cut out at the pause: a lone letter
on its own makes Kokoro unstable (it said "they" for A and "J" for G)."""
import sys,os,json,subprocess,re
import numpy as np, soundfile as sf
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import clips as C
os.environ.setdefault('KOKORO_DIR','/workspace/road-school-build/kokoro')
sys.argv_saved=sys.argv
import gen_kokoro as G
import torch
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
torch.set_num_threads(4)
PM='facebook/wav2vec2-lv-60-espeak-cv-ft'; proc=Wav2Vec2Processor.from_pretrained(PM); w2v=Wav2Vec2ForCTC.from_pretrained(PM).eval()
D=os.environ.get('RS_CLIPS') or sys.argv[1]; OUT=sys.argv[2] if len(sys.argv)>2 else ''; ONLY=sys.argv[3] if len(sys.argv)>3 else 'abcdefghijklmnopqrstuvwxyz'
TMP='/tmp/rs_search'; os.makedirs(TMP,exist_ok=True)
def dec(p):
    r=subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True,check=True)
    return np.frombuffer(r.stdout,dtype=np.float32).copy()
def phones(a):
    x=proc(a,sampling_rate=16000,return_tensors='pt').input_values
    with torch.no_grad(): ids=torch.argmax(w2v(x).logits,-1)
    return proc.batch_decode(ids)[0]
MIS={'A':'eɪ','I':'aɪ','O':'oʊ','W':'aʊ','Y':'ɔɪ','ʤ':'dʒ','ʧ':'tʃ','ᵊ':'ə'}
UNITS=['eɪ','aɪ','oʊ','aʊ','ɔɪ','dʒ','tʃ']
def norm(p,mis=False):
    if mis: p=''.join(MIS.get(c,c) for c in p)
    p=re.sub(r'[ˈˌː\.\,\!\?\s;:\u0303ʔ]','',p)
    for a,b in [('ɡ','g'),('ɐ','ə'),('ɚ','ər'),('ɝ','ɜr'),('ɹ','r'),('ɾ','t'),('ᵻ','ɪ'),('ɒ','ɑ'),('ɫ','l')]: p=p.replace(a,b)
    out=[];i=0
    while i<len(p):
        if p[i:i+2] in UNITS: out.append(p[i:i+2]); i+=2
        else: out.append(p[i]); i+=1
    return out
def align(e,r):
    n,m=len(e),len(r); d=[[0]*(m+1) for _ in range(n+1)]
    for i in range(n+1): d[i][0]=i
    for j in range(m+1): d[0][j]=j
    for i in range(1,n+1):
        for j in range(1,m+1): d[i][j]=min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(e[i-1]!=r[j-1]))
    i,j=n,m; pairs=[]
    while i>0 or j>0:
        if i>0 and j>0 and d[i][j]==d[i-1][j-1]+(e[i-1]!=r[j-1]): pairs.append((i-1,j-1)); i-=1; j-=1
        elif i>0 and d[i][j]==d[i-1][j]+1: pairs.append((i-1,None)); i-=1
        else: pairs.append((None,j-1)); j-=1
    return d[n][m],pairs[::-1]
LIGHT={'ə','ʌ','ɪ','ɨ','ʊ','ø','ɜ'}  # a light vowel after a consonant sound ("buh", "bih")
def seg(e,r,a,b):
    _,pairs=align(e,r); got=[]; ok=True
    for i,j in pairs:
        if i is not None and a<=i<b:
            if j is None or not (r[j]==e[i] or (e[i]=='ə' and i>0 and r[j] in LIGHT)): ok=False
            got.append(r[j] if j is not None else '-')
    return ok,''.join(got)
rng=np.random.default_rng(1)
def two_ways(a):
    pad=np.zeros(3200,np.float32); n=lambda k:(rng.standard_normal(k)*2e-3).astype(np.float32)
    return [phones(np.concatenate([pad,a,pad])), phones(np.concatenate([n(4800),a+n(len(a)),n(4800)]))]
def to_mp3_audio(s,sr,name):
    p=os.path.join(TMP,name+'.mp3'); G.write_mp3(s,sr,p); return p,dec(p)
GAP=np.zeros(1120,np.float32)
CTX_L=[dec(os.path.join(D,'p_letstrace.mp3')),GAP,dec(os.path.join(D,'w_big.mp3')),GAP]
J=json.load(open(os.path.join(D,'jobs.json'))); CTX_L_PH=J['p_letstrace']['ph']+' '+J['w_big']['ph']+' '
def crop_last(s,sr):
    """keep the final spoken segment: cut in the middle of the last pause (>=70 ms quieter than -32 dB of peak)"""
    f=int(.01*sr); e=np.array([np.sqrt(np.mean(s[i:i+f]**2)+1e-12) for i in range(0,len(s)-f,f)]); thr=np.max(e)*10**(-32/20)
    q=e<thr; last_voiced=np.where(~q)[0][-1]; i=last_voiced
    while i>0 and not q[i]: i-=1
    j=i
    while j>0 and q[j]: j-=1
    if i-j<7: return None
    cut=max(j+1,i-3)*f
    t=s[cut:].copy(); ff=int(.008*sr); t[:ff]*=np.linspace(0,1,ff)
    return t
VOICES=['af_heart','af_bella','af_sarah','af_nicole','af_aoede','af_kore']
SPEEDS=[0.9,0.8]
# not "let's trace big, X": its cut kept a bit of "big", which the app already says right before the letter
CARRIERS=[('ðə lˈɛɾəɹ, ','.'),('lˈʊk, ','.'),('ðə lˈɛɾəɹ. ','.'),('lˈʊk. ','!')]
def find_name(x):
    tries=[]
    for v in VOICES:
        for sp in SPEEDS:
            for pre,post in [('','')]+CARRIERS:
                if not pre:
                    s,sr=G.render(C.LNAME[x]+'.',v,sp); t=s
                else:
                    s,sr=G.render(pre+C.LNAME[x]+post,v,sp); t=crop_last(s,sr)
                if t is None: tries.append((v,sp,pre,'no pause')); continue
                if pre: pad=np.zeros(int(.04*sr),np.float32); t=np.concatenate([pad,t,pad])
                path,a=to_mp3_audio(t,sr,'l_'+x)
                full=np.concatenate(CTX_L+[a]); en=norm(CTX_L_PH+C.LNAME[x],mis=True); k0=len(norm(CTX_L_PH,mis=True))
                res=[seg(en,norm(r),k0,len(en)) for r in two_ways(full)]
                tries.append((v,sp,pre,[g for _,g in res]))
                if all(ok for ok,_ in res):
                    return {'voice':v,'speed':sp,'carrier':pre or 'plain','heard':res[0][1],'tries':len(tries),'audio':t,'sr':sr}
    return {'fail':True,'tries':tries}
SND_EXTRA={'e':['ʔˈɛ','ˈɛh'],'i':['ʔˈɪ','ˈɪh'],'u':['ʔˈʌ','ˈʌh'],'a':['ʔˈæ'],'o':['ʔˈɑ','ˈɑh']}
PATTERNS=['{N} sˈɛz {S}, lˌIk {A}.','{N} sˈɛz, {S}. lˌIk {A}.']
ONLY_PATTERNS=['{S}, lˌIk {A}.','{S}. lˌIk {A}.','{S}... {A}.']
def find_only(x,sv0,v0,sp0,A):
    """the sound-only clip (\"/a/, like apple\", used when letter names are off): same voice first, then others"""
    for v in [v0]+[q for q in VOICES if q!=v0]:
        for sp in [sp0]+[q for q in SPEEDS if q!=sp0]:
            for sv in [sv0]+[q for q in C.LSND[x]+SND_EXTRA.get(x,[]) if q!=sv0]:
                for pat in ONLY_PATTERNS:
                    ph2=pat.format(S=sv,A=A); s2,sr2=G.render(ph2,v,sp); _,a2=to_mp3_audio(s2,sr2,'lso_'+x)
                    e2=norm(ph2,mis=True); nS=len(norm(sv,mis=True))
                    if all(o for o,_ in [seg(e2,norm(r),0,nS) for r in two_ways(a2)]): return {'voice':v,'speed':sp,'ph':ph2}
    return None
def find_sound(x):
    A=G.ph(C.ANCHOR[x]+'.').rstrip('.'); variants=C.LSND[x]+SND_EXTRA.get(x,[]); tries=[]
    for v in VOICES:
        for sp in SPEEDS:
            for pat in PATTERNS:
                for sv in variants:
                    phs=pat.format(N=C.LNAME[x],S=sv,A=A)
                    s,sr=G.render(phs,v,sp); path,a=to_mp3_audio(s,sr,'ls_'+x)
                    en=norm(phs,mis=True); nN=len(norm(C.LNAME[x],mis=True)); k=nN+3; nS=len(norm(sv,mis=True))
                    if x=='x': nN-=1  # ɛk(s) + says
                    rs=two_ways(a); res=[(seg(en,norm(r),0,nN),seg(en,norm(r),k,k+nS)) for r in rs]
                    tries.append((v,sp,pat[:12],sv,[(a1[1],b1[1]) for a1,b1 in res]))
                    if all(a1[0] and b1[0] for a1,b1 in res):
                        so=find_only(x,sv,v,sp,A)
                        return {'voice':v,'speed':sp,'ph':phs,'ph_only':so and so['ph'],'only':so,'heard':res[0][1][1],'tries':len(tries)}
    return {'fail':True,'tries':tries}
def main():
    picks=json.load(open(OUT)) if os.path.exists(OUT) else {}
    os.makedirs(os.path.join(D,'..','crops'),exist_ok=True)
    for x in ONLY:
        r=find_name(x)
        if r.get('fail'): picks['l_'+x]={'fail':True,'tries':[str(t) for t in r['tries']]}; print('NAME FAIL',x,flush=True)
        else:
            cp=os.path.abspath(os.path.join(HERE,'crops')); os.makedirs(cp,exist_ok=True)
            sf.write(os.path.join(cp,'l_'+x+'.wav'),r['audio'],r['sr'])
            picks['l_'+x]={'voice':r['voice'],'speed':r['speed'],'carrier':r['carrier'],'crop':'crops/l_'+x+'.wav','heard':r['heard'],'tries':r['tries']}
            print('NAME OK',x,r['voice'],r['speed'],repr(r['carrier']),r['heard'],'tries',r['tries'],flush=True)
        r=find_sound(x)
        if r.get('fail'): picks['ls_'+x]={'fail':True,'tries':[str(t) for t in r['tries']]}; print('SOUND FAIL',x,flush=True)
        else:
            picks['ls_'+x]={'voice':r['voice'],'speed':r['speed'],'ph':r['ph'],'heard':r['heard'],'tries':r['tries']}
            if r.get('only'): picks['lso_'+x]=r['only']
            else: picks['lso_'+x]={'fail':True}; print('SOUND-ONLY FAIL',x,flush=True)
            print('SOUND OK',x,r['voice'],r['speed'],r['ph'],'heard',r['heard'],'tries',r['tries'],flush=True)
        json.dump(picks,open(OUT,'w'),indent=1,ensure_ascii=False)
    
if __name__=='__main__': main()
