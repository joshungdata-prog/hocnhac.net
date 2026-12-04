import sys,os,subprocess,json,pathlib,math,shutil,tempfile
import numpy as np,pyworld
from scipy.io import wavfile
root=pathlib.Path(__file__).resolve().parent;root.mkdir(exist_ok=True)
work=tempfile.TemporaryDirectory();tmp=pathlib.Path(work.name)
env=dict(os.environ);espeak=os.environ.get('ESPEAK_BINARY') or shutil.which('espeak-ng');assert espeak,'Install espeak-ng first'
words={'do':'đô','re':'rê','mi':'mi','fa':'pha','sol':'son','la':'la','si':'si'};manifest={}
for gender,voice,anchors in [('male','vi+m3',[24,36,48,60,72]),('female','vi+f3',[48,60,72,84,96])]:
 for word,text in words.items():
  raw=tmp/(gender+'-'+word+'.wav');subprocess.run([espeak,'-v',voice,'-s','135','-z','-w',str(raw),text],env=env,check=True,stdout=subprocess.DEVNULL)
  fs,x=wavfile.read(raw);x=x.astype(np.float64)/32768
  active=np.flatnonzero(np.abs(x)>.003)
  x=x[max(0,active[0]-int(fs*.008)):active[-1]+1].copy()
  f0,t=pyworld.harvest(x,fs,f0_floor=45,f0_ceil=750,frame_period=5)
  ids=np.flatnonzero(f0>0)
  if len(ids)<3: f0,t=pyworld.dio(x,fs,f0_floor=45,f0_ceil=750,frame_period=5);f0=pyworld.stonemask(x,f0,t,fs);ids=np.flatnonzero(f0>0)
  if len(ids)<3:raise Exception(('no voiced vowel',raw))
  sp=pyworld.cheaptrick(x,f0,t,fs);ap=pyworld.d4c(x,f0,t,fs)
  vowel_ids=ids[int(len(ids)*.4):max(int(len(ids)*.8),int(len(ids)*.4)+1)]
  envelope=np.mean(sp[vowel_ids],axis=0);freqs=np.linspace(0,fs/2,len(envelope))
  cut=min(len(f0),max(ids[0]+12,round(.11/.005)))
  for anchor in anchors:
   hz=440*2**((anchor-69)/12)
   harmonics=np.arange(1,int(min(fs/2-100,9000)/hz)+1)
   amp=np.sqrt(np.interp(harmonics*hz,freqs,envelope));amp/=max(np.sum(amp),1e-12)
   for speed in ['normal','fast']:
    chosen=np.arange(cut) if speed=='normal' else np.linspace(0,cut-1,max(5,int(cut*.45))).astype(int)
    voiced=f0[chosen]>0;flat=np.where(voiced,hz,0).astype(np.float64)
    attack=pyworld.synthesize(flat,np.ascontiguousarray(sp[chosen]),np.ascontiguousarray(ap[chosen]),fs,frame_period=5)
    attack=attack[:max(1,round(len(chosen)*.005*fs))]
    if len(attack):attack=attack/max(np.max(np.abs(attack)),.001)*.65
    cycles=max(6,math.ceil(.18*hz));precycles=max(2,math.ceil(.04*hz));sustain_len=round((precycles+cycles)/hz*fs)+int(.025*fs)
    tt=np.arange(sustain_len)/fs
    sustain=sum(a*np.sin(2*np.pi*hz*k*tt-.4*k) for a,k in zip(amp,harmonics));sustain=sustain/max(np.max(np.abs(sustain)),.001)*.65
    cross=min(round(fs*.008),len(attack));audio=np.concatenate([attack[:-cross],attack[-cross:]*np.linspace(1,0,cross)+sustain[:cross]*np.linspace(0,1,cross),sustain[cross:]])
    start=(len(attack)-cross)+round(precycles/hz*fs);end=start+round(cycles/hz*fs)
    wavfile.write(root/(f'{gender}-{word}-{anchor}-{speed}.wav'),fs,np.int16(np.clip(audio,-1,1)*32767))
    manifest[f'{gender}-{word}-{anchor}-{speed}']={'loopStart':start/fs,'loopEnd':end/fs,'midi':anchor,'hz':hz,'syllable':text,'originalClef':'F' if gender=='male' else 'G'}
  print(gender,word,'ready',flush=True)
(root/'manifest.txt').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')))
print('Generated',len(manifest),'samples',sum(p.stat().st_size for p in root.glob('*.wav')),flush=True)
