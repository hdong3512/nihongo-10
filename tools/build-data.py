# 단어·예문 데이터를 만듭니다. 사용법: python3 tools/build-data.py <krdict 저장소> <TALPCo 저장소>
# 단어: 국립국어원 한국어기초사전 (CC BY-SA 2.0 KR), 예문: TUFS TALPCo (CC BY 4.0)
import glob, json, re, sys, hashlib
from lxml import etree as ET
krdict, talpco = sys.argv[1], sys.argv[2]
POS = {"동사": "v", "형용사": "adj", "명사": "n", "부사": "adv"}
def feats(e): return {f.get("att"): f.get("val") for f in e.findall("feat")}
def clean(t): return re.sub(r"[\x00-\x08\x0b-\x1f]", "", t)
words, seen = [], set()
for path in glob.glob(krdict + "/*.xml"):
    root = ET.parse(path, ET.XMLParser(recover=True, resolve_entities=False, no_network=True)).getroot()
    for entry in root.iter("LexicalEntry"):
        f = feats(entry); level = f.get("vocabularyLevel")
        if level not in ("초급", "중급", "고급") or entry.find("Lemma") is None: continue
        ko = feats(entry.find("Lemma")).get("writtenForm", "")
        for sense in entry.findall("Sense"):
            eq = next((feats(q) for q in sense.findall("Equivalent") if feats(q).get("language") == "일본어"), None)
            first = re.split(r"[。、，,／/;；]", (eq or {}).get("lemma") or "")[0].strip(" 　.．")
            m = re.fullmatch(r"([ぁ-ゖァ-ヺー]+)(?:【([^】]+)】)?", first.replace("・", "").replace(" ", ""))
            if not m or len(m[1]) > 14 or "-" in ko: continue
            kana, ja = m[1], (m[2] or m[1])
            if not re.fullmatch(r"[ぁ-ゖァ-ヺー一-龯々A-Za-z0-9・]+", ja): ja = kana
            if (ja, ko) in seen: break
            seen.add((ja, ko))
            words.append({"level": level, "ja": ja, "kana": kana, "ko": ko, "pos": POS.get(f.get("partOfSpeech"), "x"), "def": feats(sense).get("definition", "").strip()})
            break
words.sort(key=lambda w: hashlib.md5((w["ja"] + w["ko"]).encode()).hexdigest())
def table(name): return dict(l.rstrip("\n").split("\t", 1) for l in open(f"{talpco}/{name}", encoding="utf-8-sig") if "\t" in l)
j, k = table("jpn/data_jpn.txt"), table("kor/data_kor.txt")
sents, seen_s = [], set()
for i in j:
    ja = re.sub(r"[ 　]", "", j[i]).strip()
    if i in k and ja and ja not in seen_s:
        seen_s.add(ja); sents.append({"ja": ja, "ko": k[i].strip()})
json.dump({"words": words, "sentences": sents}, open("/tmp/data/raw.json", "w"), ensure_ascii=False)
from collections import Counter
print(Counter(w["level"] for w in words), len(words), len(sents))
