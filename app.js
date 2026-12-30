const $ = (s) => document.querySelector(s);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, onClick) => { const b = el("button", text); b.onclick = onClick; return b; };
let places = [], place, index = 0, show = false;

function speak(text) {
  if (!window.speechSynthesis) return alert("이 브라우저는 음성 읽기를 지원하지 않습니다.");
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "ja-JP"; u.rate = 0.85; speechSynthesis.speak(u);
}

function card() {
  const s = place.sentences[index], c = el("div", "", "card");
  c.append(el("div", `${index + 1} / ${place.sentences.length}`, "sub"), el("p", s.ja, "ja"));
  if (show) {
    c.append(el("p", s.kana, "sub"), el("p", s.ko));
    const ul = el("ul"); s.words.forEach((w) => ul.append(el("li", `${w.w} (${w.r}) ${w.m}`))); c.append(ul);
  }
  const row = el("div", "", "row");
  row.append(button("🔊 듣기", () => speak(s.ja)), button(show ? "뜻 가리기" : "뜻 보기", () => { show = !show; card(); }));
  if (index > 0) row.append(button("이전", () => { index--; show = false; card(); }));
  row.append(index < place.sentences.length - 1
    ? button("다음", () => { index++; show = false; card(); })
    : button("퀴즈 풀기", () => quiz(shuffle(place.sentences), 0, 0)));
  c.append(row); $("#view").replaceChildren(c);
}

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function quiz(list, n, score) {
  const c = el("div", "", "card quiz");
  if (n === list.length) {
    c.append(el("p", `${list.length}문제 중 ${score}개 정답`, "ja"), button("다시 읽기", () => { index = 0; show = false; card(); }));
    return $("#view").replaceChildren(c);
  }
  const s = list[n];
  c.append(el("div", `퀴즈 ${n + 1} / ${list.length}`, "sub"), el("p", s.ja, "ja"));
  const options = shuffle([s, ...shuffle(place.sentences.filter((x) => x !== s)).slice(0, 2)]);
  let done = false;
  const buttons = options.map((o) => button(o.ko, (ev) => {
    if (done) return; done = true;
    ev.target.className = o === s ? "ok" : "no";
    buttons[options.indexOf(s)].className = "ok";
    c.append(button("계속", () => quiz(list, n + 1, score + (o === s ? 1 : 0))));
  }));
  c.append(...buttons); $("#view").replaceChildren(c);
}

function live() {
  // 서버 함수가 있는 배포 주소(Vercel)에서만 버튼을 보여줍니다.
  if (!location.hostname.endsWith(".vercel.app")) return $("#live").replaceChildren();
  const box = el("div");
  const load = button("실제 일본 AI 답변 원문 불러오기", async () => {
    const chosen = place.id; load.disabled = true; load.textContent = "불러오는 중…";
    try {
      const res = await fetch(`/api/answers?place=${chosen}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      box.replaceChildren(el("h2", data.question), el("p", `${data.week} 측정 · 출처: GenRank.com`, "sub"));
      data.answers.forEach((a) => { const d = el("details"); d.append(el("summary", a.model), el("pre", a.text)); box.append(d); });
    } catch { load.disabled = false; load.textContent = "불러오지 못했습니다. 다시 시도"; }
  });
  box.append(load); $("#live").replaceChildren(box);
}

function choose(p) {
  place = p; index = 0; show = false;
  [...$("#places").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === p.id));
  card(); live();
}

fetch("data/sample.json").then((r) => r.json()).then((data) => {
  places = data.places;
  places.forEach((p) => { const b = button(`${p.icon} ${p.name}`, () => choose(p)); b.dataset.id = p.id; $("#places").append(b); });
  choose(places[0]);
}).catch(() => { $("#view").textContent = "문장을 불러오지 못했습니다."; });
