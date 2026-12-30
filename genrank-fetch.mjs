// GenRank.com API v2를 호출해 data/answers.json을 만듭니다. 키는 GitHub Actions Secret(GENRANK_API_KEY)에서만 읽습니다.
import { writeFile } from "node:fs/promises";

const BASE = "https://www.genrank.com/api/v2";
const PLACES = { ramen: "レストラン", cafe: "カフェ", convenience: "コンビニ", drugstore: "ドラッグストア", hotel: "ホテル", train: "鉄道" };

async function genrank(path, params) {
  const res = await fetch(`${BASE}${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`GenRank ${res.status} ${path}`);
  return res.json();
}

async function find(word) {
  const { categories = [] } = await genrank("/categories", { language: "ja", q: word, limit: "5" });
  for (const category of categories.slice(0, 2)) {
    const { questions = [] } = await genrank(`/categories/${encodeURIComponent(category.key)}/questions`, { language: "ja", limit: "5" });
    for (const q of questions.slice(0, 2)) {
      const data = await genrank(`/questions/${encodeURIComponent(q.slug)}/results`, { language: "ja" });
      const answers = (data.responses || []).filter((r) => r.response_text).map((r) => ({
        model: data.models?.find((m) => m.model_id === r.model_id)?.name || r.model_id,
        text: r.response_text,
      }));
      if (answers.length) return { category: category.name_ja, question: data.question?.text, week: data.week_start, answers };
    }
  }
  return null;
}

if (!process.env.GENRANK_API_KEY) {
  console.log("::warning::GENRANK_API_KEY가 없어 예시 문장만 배포합니다.");
} else {
  const places = {};
  for (const [id, word] of Object.entries(PLACES)) {
    try { places[id] = await find(word); } catch (e) { console.log(id, e.message); places[id] = null; }
    console.log(id, places[id] ? `${places[id].category} / ${places[id].question} / 답변 ${places[id].answers.length}개` : "데이터 없음");
  }
  if (!Object.values(places).some(Boolean)) throw new Error("가져온 답변이 없습니다.");
  await writeFile("data/answers.json", JSON.stringify(places));
}
