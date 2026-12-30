const $ = (s) => document.querySelector(s);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, onClick, cls) => { const b = el("button", text, cls); b.onclick = onClick; return b; };
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const PAGES_URL = "https://hdong3512.github.io/nihongo-10/data/answers.json";
const TABS = { phrases: "회화", real: "AI 문장", quiz: "퀴즈", saved: "저장함" };
let places = [], glossary = [], answers = {}, place, tab = "phrases", slow = false;
let saved = [];
try { saved = JSON.parse(localStorage.getItem("saved")) || []; } catch {}

function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "ja-JP"; u.rate = slow ? 0.6 : 0.95; speechSynthesis.speak(u);
}
function showBig(text) { $("#big p").textContent = text; $("#big").showModal(); }
function toggleSave(s) {
  saved = saved.some((x) => x.ja === s.ja) ? saved.filter((x) => x.ja !== s.ja) : [...saved, s];
  try { localStorage.setItem("saved", JSON.stringify(saved)); } catch {}
  render();
}

function card(s) {
  const c = el("article", "", "card");
  c.append(el("p", s.ja, "ja"));
  if (s.kana) c.append(el("p", s.kana, "sub"));
  if (s.ko) c.append(el("p", s.ko, "ko"));
  if (s.from) c.append(el("p", s.from, "sub"));
  if (s.words?.length) { const w = el("div", "", "chips"); s.words.forEach((x) => w.append(el("span", `${x.w}（${x.r}）${x.m}`))); c.append(w); }
  const on = saved.some((x) => x.ja === s.ja), row = el("div", "", "row");
  row.append(button("▶ 듣기", () => speak(s.ja)), button("크게 보여주기", () => showBig(s.ja)), button(on ? "★ 저장됨" : "☆ 저장", () => toggleSave(s), on ? "on" : ""));
  c.append(row); return c;
}

// GenRank.com에서 받은 AI 답변을 문장으로 나눠 학습 카드로 만듭니다.
function realSentences(data) {
  const seen = new Set(), out = [];
  for (const a of data.answers) {
    const plain = a.text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/[*#>`|_]|^\s*(?:[-・]|\d+\.)\s*/gm, "");
    for (const raw of plain.match(/[^。？！\n]+[。？！]/g) || []) {
      const ja = raw.trim();
      if (ja.length < 10 || ja.length > 60 || !/[ぁ-ん]/.test(ja) || seen.has(ja)) continue;
      seen.add(ja);
      const words = glossary.filter((g) => ja.includes(g.w)).slice(0, 4);
      out.push({ ja, words, from: `${a.model}의 답변` });
    }
  }
  // 사전에 있는 단어가 많은 문장부터 보여줍니다.
  return out.sort((x, y) => y.words.length - x.words.length).slice(0, 10);
}

const views = {
  phrases(v) {
    const search = el("input"); search.placeholder = "한국어로 찾기 (예: 화장실, 계산)";
    const list = el("div");
    const draw = () => {
      const q = search.value.trim();
      const items = q ? places.flatMap((p) => p.sentences).filter((s) => s.ko.includes(q) || s.ja.includes(q)) : place.sentences;
      list.replaceChildren(...(items.length ? items.map(card) : [el("p", "찾는 문장이 없습니다.", "sub")]));
    };
    search.oninput = draw;
    const speed = button(slow ? "천천히 듣기 켜짐" : "천천히 듣기 꺼짐", () => { slow = !slow; speed.textContent = slow ? "천천히 듣기 켜짐" : "천천히 듣기 꺼짐"; });
    const row = el("div", "", "row"); row.append(speed);
    v.append(search, row, el("p", "회화 문장은 앱에서 직접 작성한 예시입니다.", "sub"), list); draw();
  },
  real(v) {
    const data = answers[place.id];
    if (!data) return v.append(el("p", "이 장소는 아직 가져온 AI 답변이 없습니다.", "sub"));
    v.append(el("h2", "일본 AI에게 물은 질문"), el("p", data.question, "ja"), el("p", `${data.category} · ${data.week} 측정 · 출처: GenRank.com`, "sub"),
      el("p", "AI가 쓴 문장이라 사실과 다를 수 있습니다. 번역 대신 핵심 단어를 표시합니다.", "sub"), ...realSentences(data).map(card));
  },
  quiz(v) {
    const list = shuffle(place.sentences).slice(0, 5);
    let n = 0, score = 0;
    const box = el("div", "", "card quiz"); v.append(box);
    const next = () => {
      if (n === list.length) return box.replaceChildren(el("p", `${list.length}문제 중 ${score}개 정답`, "ja"), button("다시 풀기", render));
      const s = list[n], options = shuffle([s, ...shuffle(place.sentences.filter((x) => x !== s)).slice(0, 3)]);
      let done = false;
      const buttons = options.map((o) => button(o.ko, (ev) => {
        if (done) return; done = true;
        ev.currentTarget.classList.add(o === s ? "ok" : "no"); buttons[options.indexOf(s)].classList.add("ok");
        if (o === s) score++;
        box.append(button("계속", () => { n++; next(); }));
      }));
      box.replaceChildren(el("p", `${n + 1} / ${list.length} · 무슨 뜻일까요?`, "sub"), el("p", s.ja, "ja"), button("▶ 듣기", () => speak(s.ja)), ...buttons);
    };
    next();
  },
  saved(v) {
    v.append(...(saved.length ? saved.map(card) : [el("p", "☆ 저장을 누른 문장이 여기에 모입니다.", "sub")]));
  },
};

function render() {
  const y = scrollY;
  document.querySelectorAll("#places button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === place.id));
  document.querySelectorAll("#tabs button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === tab));
  const v = $("#view"); v.replaceChildren(); views[tab](v); scrollTo(0, y);
}

const json = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(); return r.json(); });
$("#big button").onclick = () => $("#big").close();
Promise.all([json("data/sample.json"), json("data/glossary.json")]).then(([data, words]) => {
  places = data.places; glossary = words; place = places[0];
  places.forEach((p) => { const b = button(`${p.icon} ${p.name}`, () => { place = p; render(); }); b.dataset.id = p.id; $("#places").append(b); });
  Object.entries(TABS).forEach(([id, name]) => { const b = button(name, () => { tab = id; scrollTo(0, 0); render(); }); b.dataset.id = id; $("#tabs").append(b); });
  render();
  // 안드로이드 앱에는 답변 파일이 없어 배포 사이트에서 받습니다.
  json("data/answers.json").catch(() => json(PAGES_URL)).then((d) => { answers = d; render(); }).catch(() => {});
}).catch(() => { $("#view").textContent = "문장을 불러오지 못했습니다."; });
