# Joins one battle's recorded lines into audio/<id>.mp3 and writes where each line starts into battles/<id>-voice.json.
# Usage: join-narration.py <project folder> <folder with <id>/1.wav, 2.wav ...> <id> [<id> ...]
import json,os,subprocess,sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
SR,GAP=24000,0.8                           # seconds of silence between lines
root,rec=sys.argv[1:3]
def line(f):
  r=subprocess.run(['ffmpeg','-v','error','-i',f,'-af','loudnorm=I=-16:TP=-1.5','-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True,check=True);return np.frombuffer(r.stdout,np.int16)
def join(b):
  script=json.load(open(f'{root}/audio/scripts/{b}-voice.json'));phases=len(json.load(open(f'{root}/battles/{b}.json'))['phases']);n=len(script['lines'])
  assert n==phases,f'{b}: {n} lines, {phases} phases'
  quiet=np.zeros(int(SR*GAP),np.int16);parts=[quiet];at=[];pos=len(quiet)
  for i in range(n):
    a=line(f'{rec}/{b}/{i+1}.wav');at.append([round(pos/SR,2),round(len(a)/SR,2)]);parts+=[a,quiet];pos+=len(a)+len(quiet)
  os.makedirs(f'{root}/audio/en',exist_ok=True)   # the small copy that the app uses, with the same times
  subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libopus','-b:a','20k','-application','voip',f'{root}/audio/en/{b}.webm'],input=np.concatenate(parts).tobytes(),check=True)
  subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-b:a','64k',f'{root}/audio/{b}.mp3'],input=np.concatenate(parts).tobytes(),check=True)
  try:old={k:v for k,v in json.load(open(f'{root}/battles/{b}-voice.json')).items() if k in('ar','tr')}   # keep the other languages
  except FileNotFoundError:old={}
  json.dump({'voice':script['voice'],'at':at,'lines':script['lines'],**old},open(f'{root}/battles/{b}-voice.json','w'),indent=1,ensure_ascii=False)
  return b,n,round(pos/SR,1)
with ThreadPoolExecutor(4) as e:
  for r in e.map(join,sys.argv[3:]):print(*r)
