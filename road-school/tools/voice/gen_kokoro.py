"""Generate Road School voice clips with Kokoro (local, build time), always from phonemes.
usage: venv/bin/python gen_kokoro.py <out-dir> [ids...]   (KOKORO_DIR=folder with kokoro-v1.0.onnx + voices-v1.0.bin)
Per-clip voice/speed/phoneme choices found by the clip check live in picks.json next to this file.
Writes <id>.mp3 (40 kbps mono 24 kHz, RS_KBPS to change) and jobs.json (id -> text, phonemes, voice, speed)."""
import sys,os,subprocess,json,re
import numpy as np, soundfile as sf
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import clips as C
KD=os.environ.get('KOKORO_DIR','/workspace/road-school-build/kokoro')
SENT=json.load(open(os.path.join(HERE,'sentences.json')))
PICKS=json.load(open(os.path.join(HERE,'picks.json'))) if os.path.exists(os.path.join(HERE,'picks.json')) else {}
_k=None;_tok=None
def kokoro():
    global _k
    if _k is None:
        from kokoro_onnx import Kokoro
        _k=Kokoro(KD+'/kokoro-v1.0.onnx',KD+'/voices-v1.0.bin')
    return _k
def espeak(text):
    global _tok
    if _tok is None:
        from kokoro_onnx.tokenizer import Tokenizer
        _tok=Tokenizer()
    return _tok.phonemize(text)
# espeak IPA -> Kokoro's training symbols (misaki, American)
def to_misaki(p):
    for a,b in [('eɪ','A'),('aɪ','I'),('oʊ','O'),('aʊ','W'),('ɔɪ','Y'),('dʒ','ʤ'),('tʃ','ʧ'),('ɝ','ɜɹ'),('ɚ','əɹ'),('ɐ','ə'),('ᵻ','ɪ'),('ː','')]:
        p=p.replace(a,b)
    return p
def ph(text): return to_misaki(espeak(text))
def letter_sound(x,variant=0,anchor=None):
    v=C.LSND[x][min(variant,len(C.LSND[x])-1)]
    return C.LNAME[x]+' sˈɛz '+v+', lˌIk '+ph(anchor or C.ANCHOR[x]).rstrip('.')+'.'
def jobs():
    J={}
    for w in C.WORDS: J['w_'+w]=(w, C.WORD_PH.get(w) or ph(w+'.'))
    for x,n in C.LNAME.items(): J['l_'+x]=('letter '+x.upper(), n+'.')
    for i,t in enumerate(C.NUMS): J['n_%d'%(i+1)]=(t, ph(t+'.'))
    for k,t in C.PROMPTS.items(): J['p_'+k]=(t, ph(t))
    for e in SENT: J['s_'+e['k']]=(e['t'], ph(e['t']))
    for n in C.NOUNS: J['nw_'+n]=(n, ph(n+'.'))
    for x in C.LNAME: J['ls_'+x]=('%s says /%s/, like %s.'%(x.upper(),C.LSND[x][0],C.ANCHOR[x]), letter_sound(x))
    for x in C.LNAME: J['lso_'+x]=('/%s/, like %s.'%(C.LSND[x][0],C.ANCHOR[x]), C.LSND[x][0]+', lˌIk '+ph(C.ANCHOR[x]+'.').rstrip('.')+'.')
    for cid,p in PICKS.items():  # overrides chosen by the clip check
        if cid in J and p.get('ph'): J[cid]=(J[cid][0],p['ph'])
        if cid in J and p.get('crop'):  # word said at the end of a lead-in phrase, cut out at the pause
            J[cid]=(J[cid][0],J[cid][1].rstrip('.!?')+'.')
    return J
def render(phon,voice,speed):
    s,sr=kokoro().create(phon,voice=voice,speed=speed,lang='en-us',is_phonemes=True)
    s=np.asarray(s,dtype=np.float32)
    thr=10**(-45/20); idx=np.where(np.abs(s)>thr)[0]
    if len(idx): s=s[max(0,idx[0]-int(.02*sr)):min(len(s),idx[-1]+int(.06*sr))]
    f=int(.01*sr); s[:f]*=np.linspace(0,1,f); s[-f:]*=np.linspace(1,0,f)
    pk=float(np.max(np.abs(s))) or 1; s=s*(10**(-3/20))/pk
    pad=np.zeros(int(.04*sr),dtype=np.float32); return np.concatenate([pad,s,pad]),sr
def write_mp3(s,sr,path):
    wav=path[:-4]+'.tmp.wav'; sf.write(wav,s,sr)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-ac','1','-ar','24000','-c:a','libmp3lame','-b:a',os.environ.get('RS_KBPS','40')+'k',path],check=True)
    os.remove(wav)
def main():
    out=sys.argv[1]; only=sys.argv[2:]; os.makedirs(out,exist_ok=True)
    J=jobs(); rep={}
    for cid,(txt,phon) in J.items():
        if only and cid not in only: continue
        p=PICKS.get(cid,{}); voice=p.get('voice',C.VOICE); speed=p.get('speed',C.SPEED)
        if p.get('crop'):
            s,sr=sf.read(os.path.join(HERE,p['crop']),dtype='float32'); pk=float(np.max(np.abs(s))) or 1; s=s*(10**(-3/20))/pk
        else: s,sr=render(phon,voice,speed)
        write_mp3(s,sr,os.path.join(out,cid+'.mp3'))
        rep[cid]={'text':txt,'ph':phon,'voice':voice,'speed':speed,'dur':round(len(s)/sr,2),'how':('cut from "'+p['carrier']+'…"') if p.get('crop') else 'phonemes'}
    old=json.load(open(os.path.join(out,'jobs.json'))) if os.path.exists(os.path.join(out,'jobs.json')) else {}
    old.update(rep); json.dump(old,open(os.path.join(out,'jobs.json'),'w'),indent=0,ensure_ascii=False)
    print(len(rep),'clips')
if __name__=='__main__': main()
