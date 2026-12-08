"""Check every Road School clip with two local recognizers (no internet at check time):
 - faster-whisper small.en (float32): what words are heard (words, sentences, prompts, anchors)
 - wav2vec2 phoneme CTC (facebook/wav2vec2-lv-60-espeak-cv-ft): which sounds are heard (letters, sounds, words)
usage: asr-venv/bin/python check_clips.py <mp3-dir> <out.json> [ids...]  (reads <mp3-dir>/jobs.json)"""
import sys,os,json,re,subprocess
import numpy as np
if __name__=='__main__': D=sys.argv[1]; OUT=sys.argv[2]; ONLY=set(sys.argv[3:])
else: D=os.environ.get('RS_CLIPS',''); OUT=''; ONLY=set()  # imported by fix_clips.py
NOWHISPER=os.environ.get('NOWHISPER')=='1'
J=json.load(open(os.path.join(D,'jobs.json'))) if D else {}
def audio(p):
    r=subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True,check=True)
    return np.frombuffer(r.stdout,dtype=np.float32).copy()
import torch
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
torch.set_num_threads(8)
PM='facebook/wav2vec2-lv-60-espeak-cv-ft'; proc=Wav2Vec2Processor.from_pretrained(PM); w2v=Wav2Vec2ForCTC.from_pretrained(PM).eval()
def phones(a):
    a=np.concatenate([np.zeros(3200,np.float32),a,np.zeros(3200,np.float32)])
    x=proc(a,sampling_rate=16000,return_tensors='pt').input_values
    with torch.no_grad(): ids=torch.argmax(w2v(x).logits,-1)
    return proc.batch_decode(ids)[0]
wm=None
if not NOWHISPER:
    from faster_whisper import WhisperModel
    # int8 on this CPU garbles and truncates text (even clean full sentences); float32 is reliable
    wm=WhisperModel(os.environ.get('RS_WHISPER','small.en'),device='cpu',compute_type='float32',cpu_threads=8)
def hear(a):
    z=np.zeros(8000,np.float32); a=np.concatenate([z,a,z])
    segs,_=wm.transcribe(a,language='en',beam_size=5,temperature=0.0,condition_on_previous_text=False,vad_filter=False)
    return ' '.join(s.text.strip() for s in segs).strip()
# ---- phoneme normalisation (both sides end up in one espeak-like alphabet) ----
MIS={'A':'eɪ','I':'aɪ','O':'oʊ','W':'aʊ','Y':'ɔɪ','ʤ':'dʒ','ʧ':'tʃ','ᵊ':'ə'}
UNITS=['eɪ','aɪ','oʊ','aʊ','ɔɪ','dʒ','tʃ']
def norm(p,mis=False):
    if mis: p=''.join(MIS.get(c,c) for c in p)
    p=re.sub(r'[ˈˌː\.\,\!\?\s;:\u0303]','',p)
    for a,b in [('ɡ','g'),('ɐ','ə'),('ɚ','ər'),('ɝ','ɜr'),('ɹ','r'),('ɾ','t'),('ᵻ','ɪ'),('ɒ','ɑ'),('ɫ','l'),('l̩','əl'),('n̩','ən'),('ʔ','')]:
        p=p.replace(a,b)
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
LIGHT={'ə','ʌ','ɪ','ɨ','ʊ','ø','ɜ'}
def wnorm(u):
    s=' '.join(u).replace('ʌ','ə').replace('ɔ','ɑ').replace('tʃ r','t r').replace('dʒ r','d r').replace('ɪ r','i r')
    return s.split(' ')
def seg_ok(e,r,a,b,allow_schwa=False,strict=False):
    """expected units e[a:b] must each be matched exactly (a light vowel may stand for a schwa).
    strict: nothing extra may be heard from the lead-in's end on (catches a cut that kept a bit of the lead-in,
    like "the" before O or "big" before U, or a stray sound after the letter, like "A-d" heard as "8")"""
    _,pairs=align(e,r); got=[]; ok=True; after=False
    for k,(i,j) in enumerate(pairs):
        if i is not None and i>=a-1: after=True
        if strict and after and i is None: ok=False; got.append('+'+r[j]); continue
        if i is not None and a<=i<b:
            if j is None or not (r[j]==e[i] or (e[i]=='ə' and r[j] in LIGHT)): ok=False
            got.append(r[j] if j is not None else '-')
    return ok,''.join(got)
HOMO={'two':'to','too':'to','2':'to','four':'for','4':'for','1':'one','won':'one','3':'three','eye':'i','sea':'see','hear':'here','read':'red','blew':'blue','uh':'a','c':'see','5':'five','6':'six','7':'seven','8':'eight','9':'nine'}
def lead_breath_only(e,r,a,g):
    """the only extra sound is one light vowel right at the start (a breath after the pause) and the rest matches"""
    if not g.startswith('+') or g[1:2] not in LIGHT: return False
    rest=g[2:]
    return '+' not in rest and '-' not in rest and seg_ok(e,r,a,len(e))[0]
def words(t):
    t=t.lower().replace("'",'')
    w=re.findall(r'[a-z0-9]+',t)
    return [HOMO.get(x,x) for x in w]
VOW={'a':'æ','e':'ɛ','i':'ɪ','o':'ɑ','u':'ʌ'}
rows=[]
# each short clip is checked the way the app plays it: after its lead-in clips (e.g. "Which car says" + word),
# because recognizers guess wildly on a lone half-second sound. Only the clip's own part is judged.
def ctx(cid):
    if cid.startswith('l_'): return ['p_letstrace','w_big']
    if cid.startswith(('w_','nw_')): return ['p_which']
    if cid.startswith('n_'): return ['p_letstrace','p_number']
    return []
GAP=np.zeros(1120,np.float32)
LN={'a':'a','b':'b bee be','c':'c see sea','d':'d dee','e':'e','f':'f','g':'g gee','h':'h','i':'i eye','j':'j jay','k':'k kay','l':'l el','m':'m em','n':'n en','o':'o oh','p':'p pee','q':'q cue queue','r':'r are','s':'s','t':'t tee tea','u':'u you','v':'v vee','w':'w','x':'x ex','y':'y why','z':'z zee'}
def evaluate(cid,j,a0,clipdir=None):
    """check one clip (a0 = its audio, j = its jobs.json entry) the way the app plays it; returns the table row"""
    pre=ctx(cid); D2=clipdir or D
    parts=[];pph=''
    for q in pre: parts+= [audio(os.path.join(D2,q+'.mp3')),GAP]; pph+=J[q]['ph']+' '
    a=np.concatenate(parts+[a0]); rp=phones(a); rn=norm(rp); en=norm(pph+j['ph'],mis=True); k0=len(norm(pph,mis=True))
    if cid[:2] in ('w_','n_') or cid.startswith(('nw_','s_','p_')): rn=wnorm(rn); en=wnorm(en)
    dist,_=align(en,rn); per=dist/max(1,len(en))
    heard=hear(a) if wm else ''
    row={'id':cid,'text':j['text'],'ipa':''.join(MIS.get(c,c) for c in j['ph']),'voice':j['voice'],'speed':j['speed'],'heard':heard,'phones':rp,'per':round(per,2)}
    why=[]
    if pre and not cid.startswith('l_'):
        ok,g=seg_ok(en,rn,k0,len(en),strict=True)
        row['clip_heard']=g
        wok=True
        if wm:
            ew=words(' '.join(J[q]['text'] for q in pre)+' '+j['text']); hw=words(heard)
            wok=''.join(ew)==''.join(hw)
            if not wok: why.append('words heard differ')
        if not ok and wok and lead_breath_only(en,rn,k0,g): ok=True  # a breath-like schwa after the pause, the words are right
        if not ok: why.append('word sounds heard as /%s/'%g)
    elif cid.startswith('l_'):
        ok,g=seg_ok(en,rn,k0,len(en),strict=True); row['clip_heard']=g
        wok=True
        if wm:
            hw=words(heard); x=cid[2:]
            hw2=hw[:-2]+['w'] if x=='w' and hw[-2:] in (['double','u'],['double','you'],['doubleu','x']) else hw
            if not hw2 or hw2[-1] not in LN[x].split() or hw2[:-1]!=words("let's trace big"): why.append('whisper heard "%s"'%heard); wok=False
        if not ok and wok and lead_breath_only(en,rn,k0,g): ok=True
        if not ok: why.append('letter name heard as /%s/'%g)
    elif cid.startswith('lso_'):
        snd=re.match(r'(.+?)(?:\.\.\.|,|\.) ',j['ph']).group(1); sn=norm(snd,mis=True); ok2,g2=seg_ok(en,rn,0,len(sn)); row['sound_heard']=g2
        if not ok2: why.append('sound heard as /%s/'%g2)
        anc=re.search(r'like (\w+)',j['text']).group(1)
        if wm and anc not in words(heard): why.append('anchor word "%s" not heard'%anc)
    elif cid.startswith('ls_'):
        x=cid[3:]; nm=norm(J['l_'+x]['ph'] if 'l_'+x in J else j['ph'].split(' ')[0],mis=True)
        snd=re.search(r'sˈɛz,? (.+?)(?:\.\.\.|,|\.) lˌIk',j['ph']).group(1); sn=norm(snd,mis=True)
        start=len(nm)+3  # name + s ɛ z
        ok1,g1=seg_ok(en,rn,0,len(nm)-(1 if x=='x' else 0)); ok2,g2=seg_ok(en,rn,start,start+len(sn))
        hw=words(heard) if wm else []
        if not ok1 and hw and hw[0] in LN[x].split(): ok1=True; g1+=' (whisper heard "%s")'%hw[0]  # e.g. the j in Q's name merging into "says"
        row['name_heard']=g1
        if not ok1: why.append('name heard as /%s/'%g1)
        if not ok2: why.append('sound heard as /%s/'%g2)
        row['sound_heard']=g2
        anc=re.search(r'like (\w+)',j['text']).group(1)
        if wm and anc not in words(heard): why.append('anchor word "%s" not heard'%anc)
        if per>0.35: why.append('too many sound differences (%.0f%%)'%(per*100))
    else:
        if wm:
            ew=words(j['text']); hw=words(heard)
            if ''.join(ew)!=''.join(hw): why.append('words heard differ')
        if cid.startswith(('s_','p_')) and per>(0.5 if wm and not why else 0.3): why.append('sounds differ (%.0f%%)'%(per*100))
    row['pass']=not why; row['why']='; '.join(why)
    return row

def main():
    rows=[]
    for cid in sorted(J):
        if ONLY and cid not in ONLY: continue
        row=evaluate(cid,J[cid],audio(os.path.join(D,cid+'.mp3'))); rows.append(row)
        print(('PASS ' if row['pass'] else 'FAIL ')+cid,'|',row['heard'],'|',row['phones'],'|',row['why'],flush=True)
    old={}
    if os.path.exists(OUT): old={r['id']:r for r in json.load(open(OUT))}
    for r in rows: old[r['id']]=r
    json.dump(sorted(old.values(),key=lambda r:r['id']),open(OUT,'w'),indent=1,ensure_ascii=False)
    print('passed',sum(r['pass'] for r in rows),'of',len(rows))

if __name__=='__main__': main()
