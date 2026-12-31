// /tmp/data/raw.json 에 한글 발음을 붙여 data/words.json 을 만듭니다. (kuromoji 필요)
import { readFileSync, writeFileSync } from "node:fs";
import { hangul, loadReader } from "../pron.mjs";
const { words, sentences } = JSON.parse(readFileSync("/tmp/data/raw.json", "utf8"));
const read = await loadReader();
const kata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
// [일본어, 읽기, 한글 발음, 뜻, 품사, 설명, 레벨]
const W = words.map((w) => [w.ja, w.kana, hangul(kata(w.kana)), w.ko, w.pos, w.def, w.level]);
// [일본어, 읽기, 한글 발음, 뜻]
const E = sentences.map((s) => { const r = read(s.ja); return [s.ja, r.kana, r.pron, s.ko]; });
writeFileSync(new URL("../data/words.json", import.meta.url), JSON.stringify({ words: W, sentences: E }));
console.log(W.length, E.length, W.slice(0, 5), E.slice(0, 5));
