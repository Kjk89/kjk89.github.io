"""Generate all Road School voice clips with Kokoro (local, build time).
usage: venv/bin/python gen_kokoro.py <out-mp3-dir> [voice] [speed]
Add new clips by adding entries to clips.py (PROMPTS, WORDS, ...)."""
import sys,os,subprocess,json,wave,re
import numpy as np, soundfile as sf
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from clips import *
from kokoro_onnx import Kokoro
KD=os.environ.get('KOKORO_DIR','/workspace/road-school-build/kokoro')
HERE=os.path.dirname(os.path.abspath(__file__))
SENT=json.load(open(os.path.join(HERE,'sentences.json')))
out=sys.argv[1]; rest=sys.argv[2:]; voice=VOICE_V2; speed=SPEED
if rest and rest[0].startswith('af_'): voice=rest.pop(0)
if rest and re.match(r'^[0-9.]+$',rest[0]): speed=float(rest.pop(0))
ONLY=rest
os.makedirs(out,exist_ok=True)
k=Kokoro(KD+'/kokoro-v1.0.onnx',KD+'/voices-v1.0.bin')
jobs={}
for w in WORDS: jobs['w_'+w]=SAY_WORD_V2.get(w,w+'.')
for key,t in LET.items(): jobs['l_'+key]=t+'.'
for i,t in enumerate(NUMS): jobs['n_%d'%(i+1)]=t+'.'
for key,t in PROMPTS.items(): jobs['p_'+key]=t
rep={}
# v3 clips: picture sentences (s_<key>), nouns (n_<noun>), letter sounds (ls_<x>: "B. B says buh."), new prompts
for e in SENT: jobs['s_'+e['k']]=e['t']
for n in NOUNS: jobs['nw_'+n]=n+'.'
for key,t in LSOUND.items(): jobs['ls_'+key]=t
if ONLY: jobs={k:v for k,v in jobs.items() if k in ONLY}
for cid,txt in jobs.items():
    # v3: inline phonemes between slashes, e.g. "B. B says [bxhxuh](/bʌ/).": force a letter sound
    s=np.zeros(0,dtype=np.float32); sr=24000; pos=0
    for m in re.finditer(r"\[([^\]]*)\]\(/([^/]*)/\)",txt):
        a=txt[pos:m.start()].strip()
        if a: x,sr=k.create(a,voice=voice,speed=speed,lang='en-us'); s=np.concatenate([s,np.asarray(x,dtype=np.float32)])
        x,sr=k.create(m.group(2),voice=voice,speed=speed,lang='en-us',is_phonemes=True); s=np.concatenate([s,np.asarray(x,dtype=np.float32)])
        pos=m.end()
    a=txt[pos:].strip()
    if a or not len(s): x,sr=k.create(a or txt,voice=voice,speed=speed,lang='en-us'); s=np.concatenate([s,np.asarray(x,dtype=np.float32)])
    s=np.asarray(s,dtype=np.float32)
    # trim silence, tiny fades, normalise peak to -3 dBFS (no clipping)
    thr=10**(-45/20); idx=np.where(np.abs(s)>thr)[0]
    if len(idx): s=s[max(0,idx[0]-int(.02*sr)):min(len(s),idx[-1]+int(.06*sr))]
    f=int(.01*sr); s[:f]*=np.linspace(0,1,f); s[-f:]*=np.linspace(1,0,f)
    pk=float(np.max(np.abs(s))) or 1; s=s*(10**(-3/20))/pk
    pad=np.zeros(int(.04*sr),dtype=np.float32); s=np.concatenate([pad,s,pad])
    wav='/tmp/kk.wav'; sf.write(wav,s,sr)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-ac','1','-ar','24000','-c:a','libmp3lame','-b:a',os.environ.get('RS_KBPS','48')+'k',os.path.join(out,cid+'.mp3')],check=True)
    rep[cid]={'text':txt,'dur':round(len(s)/sr,2)}
json.dump(rep,open(os.path.join(out,'report.json'),'w'),indent=0)
print(len(jobs),'clips',voice,speed)
