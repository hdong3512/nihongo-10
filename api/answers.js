// GenRank.com API v2 호출 (서버 전용). 키는 환경변수 GENRANK_API_KEY에서만 읽습니다.
const BASE = "https://www.genrank.com/api/v2";
const PLACES = { ramen: "ラーメン", drugstore: "ドラッグストア", hotel: "ホテル" };

async function genrank(path, params) {
  const url = `${BASE}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`GenRank ${res.status}`);
  return res.json();
}

export default async function handler(req, res) {
  const place = req.query.place;
  if (!Object.hasOwn(PLACES, place)) return res.status(400).json({ error: "unknown place" });
  if (!process.env.GENRANK_API_KEY) return res.status(503).json({ error: "no key" });
  try {
    const { categories = [] } = await genrank("/categories", { language: "ja", q: PLACES[place], limit: "5" });
    for (const category of categories.slice(0, 2)) {
      const { questions = [] } = await genrank(`/categories/${encodeURIComponent(category.key)}/questions`, { language: "ja", limit: "5" });
      for (const q of questions.slice(0, 2)) {
        const data = await genrank(`/questions/${encodeURIComponent(q.slug)}/results`, { language: "ja" });
        const answers = (data.responses || []).filter((r) => r.response_text).map((r) => ({
          model: data.models?.find((m) => m.model_id === r.model_id)?.name || r.model_id,
          text: r.response_text,
        }));
        if (answers.length) {
          res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");
          return res.status(200).json({ category: category.name_ja, question: data.question?.text, week: data.week_start, answers });
        }
      }
    }
    return res.status(404).json({ error: "no data" });
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}
