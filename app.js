// 학습 구조(목표 설정, 3회 카드, 퀴즈, 간격 복습, 학습 달력)는 같은 제작자의 단어 앱 Le Mot을 바탕으로 했습니다.
const $ = (s) => document.querySelector(s);
const DAY = 864e5, STEP = [1, 3, 7, 14, 30, 60], RATES = [0.6, 0.8, 1], RN = ["모름", "헷갈림", "알아요"];
const PAGES_URL = "https://hdong3512.github.io/nihongo-10/data/answers.json";
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const shuf = (a) => a.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

let PLACES = [], ALL = [], AI = {}, TIPS = {}, BACK = null, busy = false, MON = 0, place = "ramen";
let S = { setup: 0, pick: [], days: 30, start: 0, theme: "system", rate: 0.8, sound: true, c: {}, hist: {}, mark: [], plan: null };
try { Object.assign(S, JSON.parse(localStorage.getItem("n10"))); } catch {}
const save = () => { try { localStorage.setItem("n10", JSON.stringify(S)); } catch {} };

const byId = (id) => ALL.find((s) => s.ja === id);
const pool = () => ALL.filter((s) => S.pick.includes(s.place));
const left = () => Math.max(1, S.days - (today() - S.start));
const due = () => ALL.filter((s) => S.c[s.ja] && S.c[s.ja].due <= today());
function plan() {
  if (!S.plan || S.plan.d !== today()) {
    const rest = pool().filter((s) => !S.c[s.ja]);
    S.plan = { d: today(), ids: rest.slice(0, Math.ceil(rest.length / left())).map((s) => s.ja) }; save();
  }
  return S.plan.ids.map(byId).filter(Boolean);
}
const theme = () => document.documentElement.classList.toggle("dark", S.theme === "dark" || (S.theme === "system" && matchMedia("(prefers-color-scheme:dark)").matches));
function say(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "ja-JP"; u.rate = S.rate; speechSynthesis.speak(u);
}

function modal(html, cancel = false, cls = "") {
  return new Promise((done) => {
    const d = $("#dlg"); d.className = cls;
    d.innerHTML = `${html}<div class="row">${cancel ? '<button data-v="">취소</button>' : ""}<button class="p" data-v="1">확인</button></div>`;
    d.querySelectorAll("button").forEach((b) => (b.onclick = () => { d.close(); done(!!b.dataset.v); }));
    d.oncancel = () => done(false);
    d.showModal();
  });
}

const tabs = { home: ["학습", () => home()], book: ["회화", () => book()], map: ["지도", () => mapPage()], ai: ["AI 추천", () => aiPage()] };
async function leave(to) {
  if (busy && !(await modal("<p>학습을 그만할까요? 퀴즈까지 마쳐야 외운 문장으로 세요.</p>", true))) return;
  busy = false; window.speechSynthesis?.cancel(); to();
}
function view(html, on = {}, back = null, tab = "home") {
  BACK = back; theme();
  $("#hd").innerHTML = `${back ? '<button class="g" id="bk" aria-label="뒤로">←</button>' : ""}<span>10 PHRASES</span><button class="g" id="set" aria-label="설정">⚙</button>`;
  $("#nv").innerHTML = S.setup ? Object.entries(tabs).map(([k, [n]]) => `<button data-t="${k}" class="${k === tab ? "on" : ""}">${n}</button>`).join("") : "";
  $("#m").innerHTML = html;
  if (back) $("#bk").onclick = () => leave(back);
  $("#set").onclick = () => leave(settings);
  if (!S.setup) $("#set").remove();
  document.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => leave(tabs[b.dataset.t][1])));
  for (const k in on) document.querySelectorAll(k).forEach((e) => (e.onclick = (ev) => on[k](e, ev)));
  document.querySelectorAll("[data-say]").forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); say(b.dataset.say); }));
  document.querySelectorAll("[data-big]").forEach((b) => (b.onclick = () => modal(`<p class="ja">${esc(b.dataset.big)}</p>`, false, "big")));
  document.querySelectorAll("[data-mark]").forEach((b) => (b.onclick = (ev) => {
    ev.stopPropagation(); const id = b.dataset.mark, on = !S.mark.includes(id);
    S.mark = on ? [...S.mark, id] : S.mark.filter((x) => x !== id); save(); b.textContent = on ? "★" : "☆";
  }));
  scrollTo(0, 0);
}

const star = (id) => `<button class="g" data-mark="${esc(id)}" aria-label="저장">${S.mark.includes(id) ? "★" : "☆"}</button>`;
const words = (s) => (s.words || []).map((w) => `<span class="tag">${esc(w.w)}（${esc(w.r)}）${esc(w.m)}</span>`).join("");
const row = (s, extra = "") => `<div class="card"><div class="ja">${esc(s.ja)}</div>${s.kana ? `<small>${esc(s.kana)}</small>` : ""}${s.pron ? `<div class="pron">${esc(s.pron)}</div>` : ""}${s.ko ? `<div>${esc(s.ko)}</div>` : ""}${extra}<div>${words(s)}</div><div class="b"><span><button data-say="${esc(s.ja)}">▶ 듣기</button> <button data-big="${esc(s.ja)}">크게 보여주기</button></span>${star(s.ja)}</div></div>`;

// 첫 설정: 갈 장소와 여행까지 남은 날
function setup(pick = PLACES.map((p) => p.id), days = 30) {
  const n = ALL.filter((s) => pick.includes(s.place) && !S.c[s.ja]).length;
  view(`<h1>ようこそ.</h1><p>여행까지 남은 날에 맞춰 하루 분량을 정해 드려요.</p>
    <h2>자주 갈 장소</h2><div class="chips" style="flex-wrap:wrap">${PLACES.map((p) => `<button data-p="${p.id}" class="${pick.includes(p.id) ? "on" : ""}">${p.icon} ${p.name}</button>`).join("")}</div>
    <h2>여행까지</h2><div class="row seg">${[3, 7, 14, 30, 60].map((d) => `<button data-d="${d}" class="${d === days ? "on" : ""}">${d}일</button>`).join("")}</div>
    <div class="card">하루 새 문장 <b>${Math.ceil(n / days)}개</b><br><small>남은 ${n}개를 ${days}일 동안 배워요.</small></div><button class="p" id="go" ${pick.length ? "" : "disabled"}>시작하기 →</button>`,
  {
    "[data-p]": (e) => setup(pick.includes(e.dataset.p) ? pick.filter((x) => x !== e.dataset.p) : [...pick, e.dataset.p], days),
    "[data-d]": (e) => setup(pick, +e.dataset.d),
    "#go": () => { Object.assign(S, { setup: 1, pick, days, start: today(), plan: null }); save(); home(); },
  });
}

const quarts = (d) => { const h = S.hist[d] || {}; return [0, 1, 2].map((k) => (h.r || []).includes(k)).concat(!!h.quiz); };
function ring(q) {
  const pt = (a) => { const x = (a * Math.PI) / 180; return `${(20 + 17 * Math.sin(x)).toFixed(1)} ${(20 - 17 * Math.cos(x)).toFixed(1)}`; };
  return q.some(Boolean) ? `<svg viewBox="0 0 40 40">${q.map((o, k) => `<path class="${o ? "" : "q0"}" d="M${pt(k * 90 + 8)}A17 17 0 0 1 ${pt(k * 90 + 82)}"/>`).join("")}</svg>` : "";
}
function calendar() {
  const t = new Date(), m = new Date(t.getFullYear(), t.getMonth() + MON, 1), base = Date.UTC(m.getFullYear(), m.getMonth(), 1) / DAY;
  const n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  return `<div class="b"><button class="g" data-m="-1">‹</button><b>${m.getFullYear()}년 ${m.getMonth() + 1}월</b><button class="g" data-m="1">›</button></div>
    <div class="cal">${[..."일월화수목금토"].map((x) => `<small>${x}</small>`).join("")}${"<i></i>".repeat(m.getDay())}${Array.from({ length: n }, (_, i) => `<button class="${base + i === today() ? "now" : ""}">${ring(quarts(base + i))}${i + 1}</button>`).join("")}</div>
    <small>원 네 칸: 카드 1회차, 2회차, 3회차, 퀴즈</small>`;
}

function home() {
  if (!S.setup) return setup();
  const p = plan(), rest = p.filter((s) => !S.c[s.ja]), learned = pool().filter((s) => S.c[s.ja]).length, goal = pool().length, h = new Date().getHours();
  view(`<small>${new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" })}</small>
    <h1>${h < 11 ? "おはよう." : h < 18 ? "こんにちは." : "こんばんは."}</h1>
    <div class="sec"><h2>오늘의 문장</h2><div class="b"><span>${p.length - rest.length} / ${p.length}개</span><small>새 문장 ${rest.length}</small></div><progress max="${p.length || 1}" value="${p.length - rest.length}"></progress><button class="p" id="go">${rest.length ? "학습 시작" : "다시 학습"} →</button></div>
    <div class="row"><button id="rev">↻ 복습 ${due().length}</button><button id="bm">★ 저장 ${S.mark.length}</button><button id="stat">📊 현황</button></div>
    <p class="b"><span>여행까지 ${left()}일</span><small>${learned} / ${goal}개</small></p><progress max="${goal || 1}" value="${learned}"></progress>${calendar()}`,
  {
    "#go": () => study(rest.length ? rest : p.length ? p : shuf(pool()).slice(0, 10)),
    "#rev": () => study(due().slice(0, 30)),
    "#bm": saved, "#stat": status,
    "[data-m]": (e) => { MON += +e.dataset.m; home(); },
  });
}

function study(set) {
  if (!set.length) return modal("<p>지금 학습할 문장이 없어요.</p>");
  busy = true;
  const worst = {}, day = (S.hist[today()] = S.hist[today()] || { r: [] });
  let round = 1;
  const run = () => {
    const q = shuf(set), res = {}; let i = 0;
    const front = () => {
      const s = q[i];
      view(`<p>${round}회차 ${i + 1}/${q.length}</p><div class="card flip" id="f"><div class="ja">${esc(s.ja)}</div><button data-say="${esc(s.ja)}">▶ 듣기</button><small>터치해서 뒤집기</small></div>`, { "#f": back }, home);
      if (S.sound) say(s.ja);
    };
    const back = () => {
      const s = q[i];
      view(`<p>${round}회차 ${i + 1}/${q.length}</p><div class="card flip"><div class="ja">${esc(s.ja)}</div><small>${esc(s.kana)}</small><div class="pron">${esc(s.pron)}</div><h2>${esc(s.ko)}</h2><div>${words(s)}</div><button data-say="${esc(s.ja)}">▶ 듣기</button></div>
        <div class="row">${RN.map((n, r) => `<button class="r${r}" data-r="${r}">${n}</button>`).join("")}</div>`,
      { "[data-r]": (e) => { const r = +e.dataset.r; res[s.ja] = r; worst[s.ja] = Math.min(r, worst[s.ja] ?? 2); ++i < q.length ? front() : stats(); } }, home);
    };
    const stats = () => {
      if (!day.r.includes(round - 1)) day.r.push(round - 1); save();
      const n = (k) => q.filter((s) => res[s.ja] === k).length;
      view(`<h1>${round}회차 결과</h1><div class="card">${RN.map((k, i) => `<div class="b"><span>${k}</span><b>${n(i)}</b></div><progress max="${q.length}" value="${n(i)}"></progress>`).join("")}</div>
        <button class="p" id="n">${round < 3 ? `${round + 1}회차 시작` : "퀴즈 시작"} →</button>`, { "#n": () => (++round < 4 ? run() : quiz(set, finish)) }, home);
    };
    front();
  };
  // Le Mot과 같은 간격 복습: 1, 3, 7, 14, 30, 60일
  const finish = (wrong) => {
    wrong.forEach((s) => (worst[s.ja] = 0));
    for (const s of set) {
      const old = S.c[s.ja], c = old || { box: 0, miss: 0 }, r = worst[s.ja] ?? 2;
      if (old && old.due > today() && r === 2) continue;
      if (r === 0) { c.miss++; c.box = 0; c.due = today() + (c.miss >= 3 ? 0 : 1); }
      else if (r === 1) { c.box = Math.max(0, c.box - 1); c.due = today() + Math.max(1, Math.ceil(STEP[c.box] / 2)); }
      else { c.due = today() + STEP[c.box]; c.box = Math.min(5, c.box + 1); }
      S.c[s.ja] = c;
    }
    day.quiz = 1; busy = false; save();
  };
  run();
}

function quiz(set, done, title = "오늘 학습 완료") {
  const q = shuf(set), wrong = []; let i = 0;
  const ask = () => {
    const s = q[i], opts = shuf([s, ...shuf(ALL.filter((x) => x.ko !== s.ko)).slice(0, 3)]);
    let answered = false;
    view(`<p>퀴즈 ${i + 1}/${q.length}</p><div class="card flip" style="aspect-ratio:auto"><div class="ja">${esc(s.ja)}</div><button data-say="${esc(s.ja)}">▶ 듣기</button></div>
      <div class="choices">${opts.map((o, k) => `<button data-k="${k}">${esc(o.ko)}</button>`).join("")}</div>`,
    {
      "[data-k]": (e) => {
        if (answered) return; answered = true;
        const ok = opts[e.dataset.k] === s;
        if (!ok) wrong.push(s);
        e.classList.add(ok ? "r2" : "r0"); document.querySelectorAll("[data-k]")[opts.indexOf(s)].classList.add("r2");
        setTimeout(() => { if (!e.isConnected) return; ++i < q.length ? ask() : end(); }, ok ? 500 : 1400);
      },
    }, home);
  };
  const end = () => {
    done(wrong);
    view(`<h1>${title}</h1><div class="card"><div class="ja">${q.length - wrong.length} / ${q.length}</div>맞은 문장</div>
      ${wrong.length ? `<h2>틀린 문장</h2>${wrong.map((s) => row(s)).join("")}<button class="p" id="re">틀린 문장만 다시 퀴즈 →</button>` : "<p>모두 맞았어요.</p>"}<button style="width:100%" id="h">처음으로</button>`,
    { "#h": home, "#re": () => quiz(wrong, () => {}, "다시 푼 결과") }, home);
  };
  ask();
}

function status() {
  view(`<h1>학습 현황</h1>${PLACES.map((p) => { const a = p.sentences, n = a.filter((s) => S.c[s.ja]).length; return `<div class="card"><div class="b"><b>${p.icon} ${p.name}</b><small>${n} / ${a.length}</small></div><progress max="${a.length}" value="${n}"></progress></div>`; }).join("")}`, {}, home);
}
function saved() {
  const list = S.mark.map((id) => byId(id) || { ja: id });
  view(`<h1>저장함</h1>${list.length ? list.map((s) => row(s)).join("") : "<p>☆를 누른 문장이 여기에 모여요.</p>"}`, {}, home);
}

const placeChips = () => `<div class="chips">${PLACES.map((p) => `<button data-p="${p.id}" class="${p.id === place ? "on" : ""}">${p.icon} ${p.name}</button>`).join("")}</div>`;
const pickPlace = (page) => ({ "[data-p]": (e) => { place = e.dataset.p; page(); } });

// 더 자연스럽게 들리는 말투 팁 (앱에서 직접 작성)
const tips = () => `<h2>💬 현지인처럼 말하기</h2>${(TIPS[place] || []).map((t) => row(t, `<small>💡 ${esc(t.tip)}</small>`)).join("")}`;

// GenRank.com 데이터: 여러 AI가 함께 언급한 곳
const picks = (data) => !data.picks?.length ? "" : `<h2>AI 추천 한줄평</h2><small>AI의 답변이며 실제 이용자 후기가 아니에요. 언급 수는 품질이나 판매 순위가 아니에요.</small>${data.picks.map((p) => `<div class="card"><div class="b"><b>${esc(p.name)}</b><small>AI ${data.total}곳 중 ${p.models.length}곳 언급</small></div>${p.quote ? `<p class="ja" style="font-size:18px">${esc(p.quote.ja)}</p><div class="pron">${esc(p.quote.pron)}</div><div>${esc(p.quote.ko)}</div><small>${esc(p.quote.model)}의 답변${p.quote.machine ? " · 기계 번역" : ""}</small><br><button data-say="${esc(p.quote.ja)}">▶ 듣기</button>` : ""}</div>`).join("")}`;

function book() {
  view(`<h1>회화</h1><input id="q" type="search" placeholder="한국어나 일본어로 검색 (예: 화장실)" aria-label="문장 검색">${placeChips()}${tips()}<h2>기본 회화</h2><div id="list"></div><small>회화 문장은 앱에서 직접 작성한 예시입니다.</small>`, pickPlace(book), null, "book");
  const draw = () => {
    const q = $("#q").value.trim(), list = q ? ALL.filter((s) => s.ko.includes(q) || s.ja.includes(q)) : ALL.filter((s) => s.place === place);
    $("#list").innerHTML = list.length ? list.map((s) => row(s)).join("") : "<p>찾는 문장이 없어요.</p>";
    $("#list").querySelectorAll("[data-say]").forEach((b) => (b.onclick = () => say(b.dataset.say)));
    $("#list").querySelectorAll("[data-big]").forEach((b) => (b.onclick = () => modal(`<p class="ja">${esc(b.dataset.big)}</p>`, false, "big")));
    $("#list").querySelectorAll("[data-mark]").forEach((b) => (b.onclick = () => { const id = b.dataset.mark, on = !S.mark.includes(id); S.mark = on ? [...S.mark, id] : S.mark.filter((x) => x !== id); save(); b.textContent = on ? "★" : "☆"; }));
  };
  $("#q").oninput = draw; draw();
}

function aiPage() {
  const data = AI[place];
  view(`<h1>AI 추천</h1>${placeChips()}${data
    ? `<div class="card"><small>일본 AI에게 물은 질문</small><div class="ja">${esc(data.question)}</div>${data.questionKo ? `<div>${esc(data.questionKo)}</div>` : ""}<small>${esc(data.category)} · ${esc(data.week)} 측정 · 출처: GenRank.com</small></div>
       <small>AI가 쓴 문장이라 사실과 다를 수 있어요. '기계 번역' 표시가 있는 해석은 틀릴 수 있어요.</small>${picks(data)}<h2>답변 속 문장</h2>${(data.sentences || []).map((s) => row(s, `<small>${esc(s.model)}의 답변${s.machine ? " · 기계 번역" : ""}</small>`)).join("")}`
    : "<p>이 장소는 아직 가져온 AI 답변이 없어요.</p>"}`, pickPlace(aiPage), null, "ai");
}

function settings() {
  view(`<h1>설정</h1><p>테마<select id="theme">${[["system", "시스템 맞춤"], ["light", "밝게"], ["dark", "어둡게"]].map(([v, n]) => `<option value="${v}" ${v === S.theme ? "selected" : ""}>${n}</option>`).join("")}</select></p>
    <p>읽는 속도</p><div class="row seg">${RATES.map((r) => `<button data-r="${r}" class="${r === S.rate ? "on" : ""}">${r}×</button>`).join("")}</div>
    <p class="b"><span>카드 자동 소리</span><button id="snd">${S.sound ? "ON" : "OFF"}</button></p>
    <button style="width:100%" id="goal">목표 다시 정하기</button><p><small>지도 © OpenStreetMap 기여자, Leaflet (BSD-2)</small></p>`,
  {
    "[data-r]": (e) => { S.rate = +e.dataset.r; save(); settings(); say("こんにちは"); },
    "#snd": () => { S.sound = !S.sound; save(); settings(); },
    "#goal": () => setup(S.pick, S.days),
  }, home);
  $("#theme").onchange = (e) => { S.theme = e.target.value; save(); theme(); };
}

const json = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(); return r.json(); });
addEventListener("load", () => {
  json("data/sample.json").then((data) => {
    PLACES = data.places; ALL = PLACES.flatMap((p) => p.sentences.map((s) => ({ ...s, place: p.id })));
    PLACES.forEach((p) => (p.sentences = ALL.filter((s) => s.place === p.id)));
    home();
    json("data/tips.json").then((d) => (TIPS = d)).catch(() => {});
    json("data/answers.json").catch(() => json(PAGES_URL)).then((d) => (AI = d)).catch(() => {});
  }).catch(() => ($("#m").textContent = "문장을 불러오지 못했습니다."));
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
});
