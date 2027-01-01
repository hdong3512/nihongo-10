// GenRank.com 답변(data/answers.json)에서 문장을 뽑아 읽기·한글 발음·한국어 기계 번역을 붙입니다.
import { readFile, writeFile } from "node:fs/promises";
import { loadReader } from "./pron.mjs";

const json = async (f) => JSON.parse(await readFile(f, "utf8"));
const answers = await json("data/answers.json").catch(() => null);
if (!answers) process.exit(0);
const gloss = await json("data/glossary.json");
const read = await loadReader();
// 직접 번역해 둔 문장(문장 앞부분이 키)은 기계 번역 대신 사용합니다.
const manual = Object.entries(await json("data/ko.json")).sort((a, b) => b[0].length - a[0].length);

let translate = null;
try {
  const { pipeline } = await import("@huggingface/transformers");
  const model = await pipeline("translation", "Xenova/m2m100_418M", { dtype: "q8" }); // M2M100 (MIT)
  translate = async (ja) => (await model(ja, { src_lang: "ja", tgt_lang: "ko", max_new_tokens: 128 }))[0].translation_text;
} catch (e) { console.log(`::warning::번역 모델을 불러오지 못했습니다: ${e.message}`); }

for (const [id, data] of Object.entries(answers)) {
  if (!data) continue;
  const seen = new Set(), list = [];
  for (const a of data.answers) {
    const plain = a.text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/[*#>`|_]|^\s*(?:[-・]|\d+\.)\s*/gm, "");
    for (const raw of plain.match(/[^。？！\n]+[。？！]/g) || []) {
      const ja = raw.trim();
      if (ja.length < 10 || ja.length > 60 || !/[ぁ-ん]/.test(ja) || seen.has(ja)) continue;
      seen.add(ja);
      list.push({ ja, words: gloss.filter((g) => ja.includes(g.w)).slice(0, 4), model: a.model });
    }
  }
  data.sentences = list.sort((x, y) => y.words.length - x.words.length).slice(0, 10);
  for (const s of data.sentences) {
    Object.assign(s, read(s.ja));
    s.ko = manual.find(([start]) => s.ja.startsWith(start))?.[1];
    s.machine = !s.ko;
    if (!s.ko && translate) s.ko = await translate(s.ja).catch(() => undefined);
    console.log(`${id} | ${s.ja} | ${s.pron} | ${s.ko ?? "-"}`);
  }
  for (const p of data.picks || []) {
    const s = p.quote;
    if (!s) continue;
    Object.assign(s, read(s.ja));
    s.ko = manual.find(([start]) => s.ja.startsWith(start))?.[1];
    s.machine = !s.ko;
    if (!s.ko && translate) s.ko = await translate(s.ja).catch(() => undefined);
    console.log(`PICK ${id} | ${p.name} | ${p.models.length} | ${s.ja} | ${s.ko ?? "-"}`);
  }
  const q = manual.find(([start]) => data.question?.startsWith(start))?.[1];
  data.questionKo = q ?? (translate ? await translate(data.question).catch(() => undefined) : undefined);
}
await writeFile("data/answers.json", JSON.stringify(answers));

// 앱의 'AI 추천' 탭에 무엇이 뽑히는지 배포 기록에 남깁니다. (app.js 의 aiLesson 과 같은 조건)
const sit = await json("data/situations.json"), dict = await json("data/words.json");
const whole = (ja) => { const c = /^[ァ-ヺー]+$/.test(ja) ? "ァ-ヺー" : "一-龯々ァ-ヺー"; return new RegExp(`(?<![${c}])${ja}(?![${c}])`); };
for (const [id, data] of Object.entries(answers)) {
  if (!data) continue;
  const who = (test) => new Set(data.answers.filter((a) => test(a.text)).map((a) => a.model)).size;
  const hits = (sit.situations[id] || []).map((s) => `${s.title}(${who((t) => new RegExp(s.match).test(t))})`);
  const vocab = [...new Map(dict.words.filter((w) => w[4] !== "x" && w[0].length >= 2 && w[0] !== "ケア" && /^[一-龯々ァ-ヺー]+$/.test(w[0])).map((w) => [w[0], [w[0], w[3], who((t) => whole(w[0]).test(t))]])).values()].filter((w) => w[2] >= 2).sort((a, b) => b[2] - a[2]).slice(0, 14);
  console.log(`LESSON ${id} | ${hits.join(", ")} | ${vocab.map((w) => `${w[0]}=${w[1]}(${w[2]})`).join(", ")}`);
}
