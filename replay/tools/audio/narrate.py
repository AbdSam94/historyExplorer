import json,sys,soundfile as sf,numpy as np
from concurrent.futures import ThreadPoolExecutor
from kokoro_onnx import Kokoro
import onnxruntime as ort
src,out,voice,speed=sys.argv[1:5]
so=ort.SessionOptions();so.intra_op_num_threads=1
k=Kokoro.from_session(ort.InferenceSession('kok/m.onnx',so),'kok/v.bin')
# names the phonemizer gets wrong
SAY={'Khalid ibn al-Walid': 'kˈɑːlɪd ˈɪbən ˌalwalˈiːd', 'Vercingetorix': 'vˌɜːsɪndʒˈɛtəɹɪks', 'Themistocles': 'θəmˈɪstəklˌiːz', 'Collingwood': 'kˈɒlɪŋwˌʊd', 'Prokhorovka': 'pɹˈɒkəɹəfkə', 'Giustiniani': 'dʒˌuːstɪnjˈɑːni', 'Cleombrotus': 'klɪˈɒmbɹətəs', 'Epaminondas': 'ɪpˌamɪnˈɒndəs', 'Phoenicians': 'fənˈɪʃənz', 'Callimachus': 'kəlˈɪməkəs', 'Mark Antony': 'mˈɑːk ˈantəni', 'Janissaries': 'dʒˈanɪsəɹiz', 'Redoutable': 'ɹədˈuːtɑːbl', 'Plancenoit': 'plˈɑːnsnwˌɑː', 'Hougoumont': 'hˈuːɡəmˌɒnt', 'Aemilianus': 'ɪmˌɪliˈɑːnəs', 'Sempronius': 'sɛmpɹˈəʊniəs', 'Trasimene': 'tɹˈasɪmˌiːn', 'Constable': 'kˈʌnstəbəl', 'Ephialtes': 'ˌɛfɪˈaltiːz', 'Gaugamela': 'ɡˌɔːɡəmˈiːlə', 'Marcellus': 'mɑːsˈɛləs', 'Miltiades': 'mɪltˈaɪədˌiːz', 'Artemisia': 'ˌɑːtɪmˈɪziə', 'Parmenion': 'pɑːmˈiːniən', 'Chaeronea': 'kˌɛɹəniːˈə', 'Yuan Shao': 'juːˈɛn ʃˈaʊ', 'Huang Gai': 'hwˈɑːŋ ɡˈaɪ', 'Fritigern': 'fɹˈɪtɪɡˌɜːn', 'Taj Mahal': 'tˈɑːdʒ məhˈɑːl', 'Atahualpa': 'ˌatəwˈɑːlpə', 'Belgorod': 'bjˈɛlɡəɹɒd', 'Poitiers': 'pwˈɑːtieɪ', 'Ducarius': 'duːkˈɑːɹɪəs', 'Liu Bang': 'ljˈuː bˈaŋ', 'Labienus': 'lˌabɪˈiːnəs', 'Leonidas': 'liːˈɒnɪdəs', 'Syracuse': 'sˈaɪɹəkjˌuːz', 'Thutmose': 'θuːtmˈəʊsə', 'Thespiae': 'θˈɛspiˌiː', 'Ramesses': 'ɹˈamɪsˌiːz', 'Hydaspes': 'haɪdˈaspiːz', 'al-Akbar': 'alˈakbɑː', 'Suleiman': 'sˈuːleɪmən', 'Augustus': 'ɔːɡˈʌstəs', 'Josephus': 'dʒəʊsˈiːfəs', 'Achille': 'aʃˈiːl', 'Kharkov': 'kˈɑːkɒf', 'Genoese': 'dʒˌɛnəʊˈiːz', 'Lian Po': 'lɪˈɛn pˈɔː', 'Megiddo': 'məɡˈɪdəʊ', 'Orontes': 'ɒɹˈɒntiːz', 'Salamis': 'sˈaləmˌɪs', 'Plataea': 'plətˈiːə', 'Cao Cao': 'tsˈaʊ tsˈaʊ', 'Zhou Yu': 'dʒˈəʊ jˈuː', 'Fu Jian': 'fˈuː dʒiˈɛn', 'Orleans': 'ɔːlˈiːənz', 'Quraysh': 'kʊɹˈaɪʃ', 'Karbala': 'kˈɑːbələ', 'al-Hurr': 'alhˈʊə', 'Roderic': 'ɹˈɒdəɹɪk', 'Agrippa': 'əɡɹˈɪpə', 'Nagumo': 'nəɡˈuːməʊ', 'Mehmed': 'mˈɛhmɛd', 'Darius': 'dəɹˈaɪəs', 'Sainte': 'sˈant', 'Sophia': 'səʊfˈiːə', 'Aegina': 'iːdʒˈaɪnə', 'Bai Qi': 'bˈaɪ tʃˈiː', 'Coenus': 'sˈiːnəs', 'Fabius': 'fˈeɪbɪəs', 'Kadesh': 'kˈɑːdɛʃ', 'Surena': 'sʊɹˈeɪnə', 'Xerxes': 'zˈɜːksiːz', 'Xu You': 'ʃˈuː jˈəʊ', 'Wuchao': 'wˌuːtʃˈaʊ', 'Zhu Xu': 'dʒˈuː ʃˈuː', 'Valens': 'vˈeɪlɛnz', 'Aetius': 'eɪˈiːʃəs', 'Medina': 'mɛdˈiːnə', 'Ubayda': 'uːbˈaɪdə', 'Khalid': 'kˈɑːlɪd', 'Husayn': 'huːsˈeɪn', 'Ashura': 'aʃˈʊəɹə', 'Toledo': 'təlˈeɪdəʊ', 'Ismail': 'ˌɪsmɑːˈiːl', 'Tabriz': 'tabɹˈiːz', 'Mughal': 'mˈuːɡəl', 'Akagi': 'ɐkˈɑːɡi', 'Soryu': 'sˈɔːɹjuː', 'Hiryu': 'hˈɪəɹjuː', 'Kursk': 'kˈɜːsk', 'Xiang': 'ʃiˈaŋ', 'Ionia': 'aɪˈəʊniə', 'Porus': 'pˈɔːɹəs', 'Shang': 'ʃˈaŋ', 'Tegea': 'tˈiːdʒiə', 'Hamza': 'hˈamzə', 'Yazid': 'jazˈiːd', 'Abbas': 'abˈɑːs', 'Tariq': 'tˈaɹɪk', 'Selim': 'səlˈiːm', 'Babur': 'bˈɑːbʊə', 'Varus': 'vˈeəɹəs', 'Kaga': 'kˈɑːɡə', 'Haye': 'ˈeɪ', 'Zhao': 'dʒˈaʊ', 'Zhou': 'dʒˈəʊ', 'Mago': 'mˈɑːɡəʊ', 'Badr': 'bˈadəɹ', 'Shia': 'ʃˈiːə', 'Uhud': 'ˈuːhʊd', 'Xin': 'ʃˈɪn', 'Kuo': 'kwˈɔː', 'Qin': 'tʃˈɪn', 'Ali': 'ˈali'}
import re
def phon(l):                               # speak word by word around the names above
  out='';
  for part in re.split(r"\b((?:"+'|'.join(SAY)+r")(?:'s)?)\b",l):
    n=part[:-2] if part.endswith("'s") else part
    if n in SAY: out+=(' ' if out and out[-1]!=' ' else '')+SAY[n]+('' if n==part else 'ɪz' if SAY[n][-1] in 'sz' else 'z')
    elif part.strip():
      q=k.tokenizer.phonemize(part,'en-gb'); out+=('' if not out or part[0] in "',.;:?!" else ' ')+q
  return out
for i,l in enumerate(json.load(open(src))['lines']):
  if len(sys.argv)>5 and str(i) not in sys.argv[5].split(','): continue
  ph=phon(l)
  a,sr=k.create(ph,voice=voice,speed=float(speed),lang='en-gb',is_phonemes=True)
  sf.write(f'{out}/{i+1}.wav',a,sr); print(i+1,round(len(a)/sr,1),ph)
