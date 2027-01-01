// 화면, 설정, 학습 흐름은 같은 제작자의 단어 앱 Le Mot의 코드를 바탕으로 했습니다.
const $ = (s) => document.querySelector(s);
const DAY = 864e5, STEP = [1, 3, 7, 14, 30, 60], RATES = [0.5, 0.75, 1, 1.25, 1.5], RN = ["모름", "헷갈림", "알아요"], DAYS = [30, 60, 90, 180, 365];
const LEVELS = ["여행", "초급", "예문", "중급", "고급"];
const LVT = { 여행: "가게에서 바로 쓰는 회화", 초급: "기초 생활 단어", 예문: "기초 문형 예문", 중급: "일상 대화 단어", 고급: "뉴스와 글 읽기 단어" };
const PAGES_URL = "https://hdong3512.github.io/nihongo-10/data/answers.json";
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const shuf = (a) => a.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

let PLACES = [], ALL = [], ID = new Map(), AI = {}, TIPS = {}, place = "ramen";
let BACK = null, POP = null, busy = false, MON = 0, SEL = null, VIEW = "";
let S = { setup: 0, level: "초급", deep: [], days: 90, start: 0, theme: "system", rate: 1, verb: true, c: {}, stat: {}, hist: {}, mark: [], plan: null };
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
{
  const now = read("n10v2"), old = read("n10"); // 이전 버전의 학습 기록을 이어받습니다.
  Object.assign(S, now || (old ? { c: old.c || {}, mark: old.mark || [], theme: old.theme || "system" } : {}));
}
const save = () => { try { localStorage.setItem("n10v2", JSON.stringify(S)); } catch {} };
const snd = (k) => S[k] ?? true;

const lv = (l) => ALL.filter((w) => w.lv === l);
const deep = () => S.deep || [];
const pool = () => (deep().length ? LEVELS.filter((x) => deep().includes(x)) : LEVELS.slice(0, LEVELS.indexOf(S.level) + 1)).flatMap(lv);
const left = () => { if (!S.start || today() - S.start >= S.days) { S.start = today(); save(); } return Math.max(1, S.days - (today() - S.start)); };
const quota = () => Math.ceil(pool().filter((w) => !S.c[w.id]).length / left());
const due = () => ALL.filter((w) => S.c[w.id] && S.c[w.id].due <= today());
const isV = (w) => w.pos === "v";
function pickNew(n) {
  const l = pool().filter((w) => !S.c[w.id]), first = l.filter((w) => w.lv === "여행").slice(0, n), rest = l.filter((w) => w.lv !== "여행"), m = n - first.length;
  if (S.verb === false) return first.concat(rest.slice(0, m));
  const v = rest.filter(isV), o = rest.filter((w) => !isV(w)), k = Math.min(v.length, Math.max(Math.ceil((m * 2) / 3), m - o.length));
  return first.concat(v.slice(0, k), o.slice(0, m - k));
}
function plan() {
  if (!S.plan || S.plan.d !== today()) { S.plan = { d: today(), ids: pickNew(quota()).map((w) => w.id) }; save(); }
  return S.plan.ids.map((id) => ID.get(id)).filter(Boolean);
}
const theme = () => document.documentElement.classList.toggle("dark", S.theme === "dark" || (S.theme === "system" && matchMedia("(prefers-color-scheme:dark)").matches));

// 음성: 안드로이드 앱(APK)은 기기의 음성 합성을 직접 부르고, 웹은 브라우저 음성을 씁니다.
let toastTimer;
function toast(msg) {
  $("#toast")?.remove(); clearTimeout(toastTimer);
  const d = document.createElement("div"); d.id = "toast"; d.setAttribute("role", "status"); d.textContent = msg; document.body.append(d);
  toastTimer = setTimeout(() => d.remove(), 5000);
}
const native = () => window.Capacitor?.isNativePlatform?.();
const NOVOICE = "일본어 음성이 없어요. 휴대폰 설정의 '텍스트 읽어주기(TTS)'에서 일본어를 설치해 주세요.";
function say(text, add) {
  if (!text) return;
  if (native()) return window.Capacitor.nativePromise("TextToSpeech", "speak", { text, lang: "ja-JP", rate: S.rate, pitch: 1, volume: 1, category: "playback", queueStrategy: add ? 1 : 0 }).catch(() => toast(NOVOICE));
  if (!window.speechSynthesis) return toast("이 브라우저는 소리를 지원하지 않아요. 카카오톡 같은 앱 안이라면 Chrome이나 Safari로 열어 주세요.");
  const voices = speechSynthesis.getVoices(), voice = voices.find((v) => /^ja/i.test(v.lang));
  if (voices.length && !voice) toast(NOVOICE);
  if (!add) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "ja-JP"; u.rate = S.rate; if (voice) u.voice = voice;
  speechSynthesis.speak(u); speechSynthesis.resume();
}
function stop() {
  if (native()) return window.Capacitor.nativePromise("TextToSpeech", "stop", {}).catch(() => {});
  window.speechSynthesis?.cancel();
}

function modal(msg, input, cancel = true) {
  return new Promise((done) => {
    const d = document.createElement("div"); d.className = "ov";
    d.innerHTML = `<div class="card" role="dialog"><p></p><div class="row">${cancel ? '<button class="no">취소</button>' : ""}<button class="p ok">확인</button></div></div>`;
    d.querySelector("p").textContent = msg; document.body.append(d);
    const end = (v) => { d.remove(); POP = null; done(v); };
    POP = () => end(null); d.querySelector(".ok").onclick = () => end(true); if (cancel) d.querySelector(".no").onclick = () => end(null);
  });
}
function big(text) {
  const d = document.createElement("div"); d.className = "ov";
  d.innerHTML = `<div class="card" role="dialog"><p class="ja" style="font-size:36px">${esc(text)}</p><button class="p">닫기</button></div>`;
  document.body.append(d); d.onclick = () => { d.remove(); POP = null; }; POP = () => d.onclick();
}

const spk = (w) => `<button class="spk" data-say="${esc(w.say)}" aria-label="듣기"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg></button>`;
const marked = (id) => S.mark.includes(id);
const star = (id) => `<button class="star ${marked(id) ? "on" : ""}" data-mark="${esc(id)}" aria-label="북마크">${marked(id) ? "★" : "☆"}</button>`;
const rt = () => `<button class="rt" aria-label="읽는 속도 바꾸기">${S.rate}×</button>`;
const kind = (w) => ({ v: "동사", adj: "형용사", n: "명사", adv: "부사" }[w.pos] || (w.lv === "여행" ? "회화" : w.lv === "예문" ? "예문" : "표현"));
const words = (w) => (w.words || []).map((x) => `<span class="tag">${esc(x.w)}（${esc(x.r)}）${esc(x.m)}</span>`).join("");
const sub = (w) => (w.kana && w.kana !== w.ja ? `<small class="ja" style="font-size:14px">${esc(w.kana)}</small>` : "") + (w.pron ? `<div class="pron">${esc(w.pron)}</div>` : "");

function bind(root) {
  root.querySelectorAll("[data-say]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); say(b.dataset.say); }));
  root.querySelectorAll("[data-big]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); big(b.dataset.big); }));
  root.querySelectorAll(".rt").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); S.rate = RATES[(RATES.indexOf(S.rate) + 1) % RATES.length]; save(); b.textContent = `${S.rate}×`; }));
  root.querySelectorAll("[data-mark]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation(); const id = b.dataset.mark, on = !marked(id);
    S.mark = on ? [...S.mark, id] : S.mark.filter((x) => x !== id); save(); b.textContent = on ? "★" : "☆"; b.className = "star " + (on ? "on" : "");
  }));
}
const NAV = { home: ["단어", () => home()], book: ["회화", () => book()], map: ["지도", () => mapPage()], ai: ["AI 추천", () => aiPage()] };
function view(h, on = {}, back = home, tab = "home") {
  BACK = back; theme();
  $("#hd").innerHTML = `${back ? '<button class="g" id="bk" aria-label="뒤로">←</button>' : ""}<img src="icons/icon-192.png" alt="" width="28" height="28" style="border-radius:7px"><span>이쿠조!</span><small>${esc(S.level)}</small><button class="g" id="fd" aria-label="단어 검색"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg></button><button class="g" id="set" aria-label="설정">⚙</button>`;
  $("#nv").innerHTML = Object.entries(NAV).map(([k, [n]]) => `<button data-t="${k}" class="${k === tab ? "on" : ""}">${n}</button>`).join("");
  $("#m").innerHTML = h; $("#m").className = h.includes("card flip") ? "stage" : "";
  if (back) $("#bk").onclick = goBack;
  $("#set").onclick = () => leave(settings); $("#fd").onclick = () => leave(findPage);
  document.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => leave(NAV[b.dataset.t][1])));
  bind($("#m"));
  for (const k in on) document.querySelectorAll(k).forEach((e) => (e.onclick = (ev) => on[k](e, ev)));
  if (VIEW !== h.slice(0, 20)) scrollTo(0, 0); VIEW = h.slice(0, 20);
}
async function leave(to) {
  if (POP) return;
  if (busy && !(await modal("학습을 그만할까요? 한 곳까지는 달력에 남고, 퀴즈까지 마쳐야 외운 것으로 세요."))) return;
  busy = false; stop(); to();
}
function goBack() { if (POP) { POP(); return true; } if (!BACK) return false; leave(BACK); return true; }

// 첫 시작: 목표 레벨과 기간 정하기
function setup(lev = S.level, days = S.days) {
  const size = (l) => LEVELS.slice(0, LEVELS.indexOf(l) + 1).reduce((a, x) => a + lv(x).length, 0), total = size(lev), y = scrollY, own = !DAYS.includes(days);
  const msg = (d) => `하루 새 항목 <b>${Math.ceil(total / d)}개</b>`, info = (d) => `총 ${total.toLocaleString()}개 (여행부터 ${lev}까지)를 ${d}일 동안 배워요.${total / d > 50 ? " 하루 양이 많은 편이에요. 기간을 늘리면 편해요." : ""}`;
  view(`<h1 class="i">ようこそ.</h1><p class="key">목표를 정하면 하루에 배울 양을 계산해 드려요.</p>
    <h2>목표 레벨</h2>${LEVELS.map((x) => `<button class="lvl pk ${x === lev ? "on" : ""}" data-l="${x}" aria-pressed="${x === lev}"><b>${x}</b><span>${LVT[x]}</span><small>${size(x).toLocaleString()}개</small></button>`).join("")}
    <h2>학습 기간</h2><div class="g3 grid dy">${DAYS.map((d) => `<button class="${d === days ? "on" : ""}" data-d="${d}">${d}일</button>`).join("")}</div><label class="own"><span>직접 입력 (일)</span><input id="dd" type="number" inputmode="numeric" min="1" max="3650" value="${own ? days : ""}" placeholder="예: 14"></label>
    <div class="card" style="margin:20px 0 12px"><div id="qn" class="qn">${msg(days)}</div><small id="qs">${info(days)}</small></div><button class="p" id="go">시작하기 →</button><p class="tn" style="text-align:center;margin-top:8px">나중에 설정에서 바꿀 수 있어요.</p>`,
  {
    "[data-l]": (e) => setup(e.dataset.l, days), "[data-d]": (e) => setup(lev, +e.dataset.d),
    "#go": () => { Object.assign(S, { level: lev, days, start: today(), plan: null, setup: 1 }); save(); home(); },
  }, null);
  $("#nv").innerHTML = ""; $("#set").remove(); $("#fd").remove(); $("#hd small").textContent = lev; scrollTo(0, y);
  $("#dd").oninput = (e) => { const v = Math.min(3650, Math.floor(+e.target.value)); if (v >= 1) { days = v; document.querySelectorAll("[data-d]").forEach((b) => (b.className = +b.dataset.d === v ? "on" : "")); $("#qn").innerHTML = msg(v); $("#qs").textContent = info(v); } };
}

// 학습 달력
const dayRec = (d) => S.hist[d] || (S.hist[d] = {});
const quarts = (x) => [0, 1, 2].map((k) => !!x.r[k] && !x.r[k].includes("-")).concat(!!x.q && x.q.length === x.w.length);
const dayQ = (d) => (S.hist[d]?.s || []).map(quarts).sort((a, b) => b.filter(Boolean).length - a.filter(Boolean).length)[0] || [];
function ring(q, c = "") {
  if (!q.length) return "";
  if (q.every(Boolean)) return `<svg class="rg ${c}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17.5"/></svg>`;
  const pt = (a) => { const x = (a * Math.PI) / 180; return `${(20 + 17.5 * Math.sin(x)).toFixed(2)} ${(20 - 17.5 * Math.cos(x)).toFixed(2)}`; };
  return `<svg class="rg ${c}" viewBox="0 0 40 40" aria-hidden="true">${q.map((o, k) => `<path class="${o ? "" : "q0"}" d="M${pt(k * 90 + 7)}A17.5 17.5 0 0 1 ${pt(k * 90 + 83)}"/>`).join("")}</svg>`;
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
function dayHTML(d) {
  const h = S.hist[d] || {}, T = new Date(d * DAY).toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long", timeZone: "UTC" }), B = [];
  (h.s || []).forEach((x, n) => {
    const Q = quarts(x), ok = (x.q || []).filter((y) => !y[1]).length, t = new Date(x.t), bad = new Map((x.q || []).filter((y) => y[1])), seen = new Set((x.q || []).map((y) => y[0]));
    B.push(`<div class="card ds">${ring(Q, "lg")}<div><b>${h.s.length > 1 ? `${n + 1}번째 ` : ""}학습 ${x.w.length}개</b><br><small>${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")} 시작</small></div></div>`);
    B.push(`<table class="dr">${[0, 1, 2].map((k) => { const r = x.r[k]; if (!r) return `<tr class="off"><td>카드 ${k + 1}회차</td><td>안 함</td></tr>`; const N = (c) => [...r].filter((y) => y == c).length; return `<tr><td>카드 ${k + 1}회차</td><td>${[2, 1, 0].filter((c) => N(c)).map((c) => `<em class="r${c}">${RN[c]} ${N(c)}</em>`).join(" ")}${x.s[k] ? ` <small>${mmss(x.s[k])}</small>` : ""}</td></tr>`; }).join("")}<tr class="${x.q ? "" : "off"}"><td>퀴즈</td><td>${x.q?.length ? `${ok}/${x.w.length} 정답` : "안 함"}</td></tr></table>`);
    x.w.forEach((id, k) => { const w = ID.get(id); if (!w) return; const b = bad.get(id), o = b && ID.get(b); B.push(`<div class="dw" data-dw="${esc(id)}" role="button" tabindex="0"><span class="ja">${esc(w.ja)}</span><span>${esc(w.ko)}${o ? `<br><small>고른 답: ${esc(o.ko)}</small>` : ""}</span><span class="dg">${x.r.map((r) => `<i class="d${r[k]}"></i>`).join("")}<b class="${b ? "x0" : "x2"}">${seen.has(id) ? (b ? "✗" : "✓") : ""}</b></span></div>`); });
    if (x.q?.length) B.push(`<button data-qz="${n}" style="width:100%">퀴즈 결과 자세히, 틀린 것 ${bad.size}</button>`);
  });
  return `<div id="day"><h2>${T}</h2>${B.length ? `<p class="lg"><i class="d2"></i>알아요 <i class="d1"></i>헷갈림 <i class="d0"></i>모름</p>${B.join("")}` : '<p class="m">학습 기록이 없어요.</p>'}</div>`;
}
function calendar() {
  const t = new Date(), m = new Date(t.getFullYear(), t.getMonth() + MON, 1), base = Date.UTC(m.getFullYear(), m.getMonth(), 1) / DAY, n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  return `<div class="b"><button class="g" data-m="-1">‹</button><b>${m.getFullYear()}년 ${m.getMonth() + 1}월</b><button class="g" data-m="1">›</button></div><div class="cal">${[..."일월화수목금토"].map((x) => `<small>${x}</small>`).join("")}${"<i></i>".repeat(m.getDay())}${Array.from({ length: n }, (_, i) => { const d = base + i, q = dayQ(d); return `<button data-d="${d}" aria-label="${i + 1}일, 4칸 중 ${q.filter(Boolean).length}칸" class="${SEL === d ? "sel" : ""} ${d === today() ? "now" : ""}">${ring(q)}<span>${i + 1}</span></button>`; }).join("")}</div><p class="m cl">원 네 칸: 카드 1회차, 2회차, 3회차, 퀴즈</p>${SEL ? dayHTML(SEL) : ""}`;
}

function home() {
  busy = false;
  if (!S.setup) return setup();
  const p = plan(), rest = p.filter((w) => !S.c[w.id]), done = p.length - rest.length, h = new Date().getHours(), P = pool(), learned = P.filter((w) => S.c[w.id]).length;
  view(`<small>${new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" })}</small><h1 class="i">${h < 11 ? "おはよう." : h < 18 ? "こんにちは." : "こんばんは."}</h1>
    <div class="sec"><h2>오늘의 단어</h2><div class="b"><span>${done} / ${p.length}개</span><small>새 항목 ${rest.length}, 동사 ${p.filter(isV).length}</small></div><progress max="${p.length || 1}" value="${done}"></progress><button class="p" id="go">${rest.length ? "학습 시작" : "다시 학습"} →</button></div>
    <div class="row"><button id="rev">↻ 복습 ${due().length}</button><button id="book">단어장</button></div><div class="row"><button id="stat">📊 학습현황</button><button id="bm">★ 북마크 ${S.mark.filter((id) => ID.has(id)).length}</button></div>
    <p class="b"><span>${deep().length ? `심화 ${deep().join(", ")}` : `${S.level} 목표`}, ${left()}일 남음</span><small>${learned} / ${P.length}개</small></p><progress max="${P.length || 1}" value="${learned}"></progress>
    ${calendar()}`,
  {
    "#go": () => study(rest.length ? rest : p),
    "#rev": () => study(due().sort((a, b) => S.c[a.id].due - S.c[b.id].due).slice(0, 30)),
    "#book": () => wordbook(""), "#stat": status, "#bm": () => list("★"),
    "[data-m]": (e) => { MON += +e.dataset.m; SEL = null; home(); },
    "[data-d]": (e) => { const d = +e.dataset.d; SEL = SEL === d ? null : d; const y = scrollY; home(); scrollTo(0, y); $("#day")?.scrollIntoView({ behavior: "smooth", block: "start" }); },
    "[data-dw]": (e) => detail(e.dataset.dw, home),
    "[data-qz]": (e) => quizResult("퀴즈 결과", S.hist[SEL].s[e.dataset.qz].q, home),
  }, null);
}

// 단어가 들어 있는 예문 찾기 (한자가 있거나 세 글자 이상인 단어만)
function example(w) {
  if (w.lv === "여행" || w.lv === "예문" || !(w.ja.length >= 3 || /[一-龯]/.test(w.ja))) return null;
  return ALL.find((s) => (s.lv === "여행" || s.lv === "예문") && s.ja.includes(w.ja));
}
const exHTML = (w) => { const s = example(w); return s ? `<div class="qx"><span class="ja" style="font-size:17px">${esc(s.ja)}</span>${spk(s)}<div class="pron">${esc(s.pron)}</div>${esc(s.ko)}</div>` : ""; };

function study(set) {
  if (!set.length) return modal("지금 학습할 것이 없어요.", false, false);
  const worst = {}, D = today(), ses = { t: Date.now(), w: set.map((w) => w.id), r: [], s: [] };
  let round = 1; busy = true;
  const run = () => {
    const q = shuf(set), res = {}, t = Date.now(); let i = 0;
    const front = () => {
      const w = q[i];
      view(`<p>${round}회차 ${i + 1}/${q.length}</p><div class="card flip" id="f">${star(w.id)}${rt()}<small>${kind(w)}</small><div class="ja">${esc(w.ja)}</div>${spk(w)}<p>터치해서 뒤집기</p></div>`, { "#f": back }, home);
      stop(); if (snd("sFront")) say(w.say);
    };
    const back = () => {
      const w = q[i], s = example(w);
      view(`<p>${round}회차 ${i + 1}/${q.length}</p><div class="card flip">${star(w.id)}${rt()}<small>${kind(w)}</small><div class="ja">${esc(w.ja)}</div>${spk(w)}${sub(w)}<h2>${esc(w.ko)}</h2>${w.def ? `<small>${esc(w.def)}</small>` : ""}<div>${words(w)}</div>${exHTML(w)}</div><div class="row">${RN.map((n, r) => `<button class="r${r}" data-r="${r}">${n}</button>`).join("")}</div>`,
      { "[data-r]": (e) => {
        const r = +e.dataset.r; res[w.id] = r;
        (S.stat[w.id] || (S.stat[w.id] = [0, 0, 0]))[r]++;
        if (!ses.r.length) { const h = dayRec(D); (h.s = h.s || []).push(ses); }
        const a = [...(ses.r[round - 1] || "-".repeat(set.length))]; a[ses.w.indexOf(w.id)] = r; ses.r[round - 1] = a.join(""); save();
        worst[w.id] = Math.min(r, worst[w.id] ?? 2); ++i < q.length ? front() : stats();
      } }, home);
      stop(); const b = snd("sBack"); if (b) say(w.say); if (snd("sEx") && s) say(s.say, b);
    };
    const stats = () => {
      const n = (k) => q.filter((w) => res[w.id] === k), sec = Math.round((Date.now() - t) / 1000), p = Math.round((n(2).length / q.length) * 100);
      ses.s[round - 1] = sec; save();
      const nx = round < 3 ? `${round + 1}회차 시작` : "퀴즈 시작", go = () => (++round < 4 ? run() : quiz());
      view(`<h1>${round}회차 결과</h1><div class="row big"><div class="card"><b>${mmss(sec)}</b><small>걸린 시간</small></div><div class="card"><b>${p}%</b><small>외움</small></div></div><div class="sec">${RN.map((k, i) => `<div class="bar"><span>${k}</span><div><i class="r${i}" style="width:${(n(i).length / q.length) * 100}%"></i></div><b>${n(i).length}</b></div>`).join("")}</div><button class="p" id="n">${nx}</button><table>${q.slice().sort((a, b) => res[a.id] - res[b.id]).map((w) => `<tr><td><span class="ja">${esc(w.ja)}</span></td><td>${esc(w.ko)}</td><td><em class="r${res[w.id]}">${RN[res[w.id]]}</em></td></tr>`).join("")}</table><button class="p" id="n2">${nx}</button>`, { "#n": go, "#n2": go }, home);
    };
    front();
  };
  const quiz = () => ask(shuf(set), (log) => {
    // 간격 복습: 1, 3, 7, 14, 30, 60일
    for (const w of set) {
      const old = S.c[w.id], c = old || { box: 0, miss: 0 }, r = worst[w.id] ?? 2;
      if (old && old.due > today() && r === 2) continue;
      if (r === 0) { c.miss++; c.box = 0; c.due = today() + (c.miss >= 3 ? 0 : 1); }
      else if (r === 1) { c.box = Math.max(0, c.box - 1); c.due = today() + Math.max(1, Math.ceil(STEP[c.box] / 2)); }
      else { c.due = today() + STEP[c.box]; c.box = Math.min(5, c.box + 1); }
      S.c[w.id] = c;
    }
    busy = false; save(); quizResult("오늘 학습 완료", log, home);
  }, "퀴즈", (log) => { ses.q = log; const p = log[log.length - 1]; if (p[1]) worst[p[0]] = 0; save(); });
  run();
}

// 보기는 같은 품사·같은 레벨에서 뜻이 겹치지 않게 고릅니다.
function others(w) {
  const seen = new Set([w.ko]), out = [];
  for (const same of [true, false]) for (const x of shuf(ALL)) {
    if (out.length === 3) return out;
    if ((same && (x.pos !== w.pos || x.lv !== w.lv)) || seen.has(x.ko)) continue;
    seen.add(x.ko); out.push(x);
  }
  return out;
}
function ask(q, done, label, onAnswer) {
  const log = []; let i = 0;
  const next = () => {
    const w = q[i], opts = shuf([w, ...others(w)]);
    view(`<p>${label} ${i + 1}/${q.length}</p><div class="card qw"><div class="w ja">${esc(w.ja)}</div>${spk(w)}</div><div class="choices">${opts.map((o, k) => `<button data-k="${k}">${esc(o.ko)}</button>`).join("")}</div>`, {
      "[data-k]": async (e) => {
        if (POP) return;
        const p = opts[e.dataset.k], right = p === w; log.push([w.id, right ? 0 : p.id]); onAnswer?.(log);
        if (!right) await modal("정답: " + w.ko, false, false);
        if (!e.isConnected) return; ++i < q.length ? next() : done(log);
      },
    }, home);
  };
  next();
}
function quizResult(title, log, back) {
  const bad = log.filter((x) => x[1] && ID.has(x[0])), good = log.filter((x) => !x[1] && ID.has(x[0])), self = () => quizResult(title, log, back);
  const row = ([id, p]) => { const w = ID.get(id), o = p && ID.get(p); return `<div class="li qw" data-w="${esc(id)}" role="button" tabindex="0">${star(id)}<span class="ja">${esc(w.ja)}</span>${spk(w)}${o ? `<div class="qa2"><em class="r0">고른 답</em> ${esc(o.ko)} <small>(${esc(o.ja)})</small></div><div class="qa2"><em class="r2">정답</em> <b>${esc(w.ko)}</b></div>` : `<div class="qa2">${esc(w.ko)}</div>`}</div>`; };
  view(`<h1 class="t">${title}</h1><div class="row big"><div class="card"><b>${good.length}/${log.length}</b><small>맞은 것</small></div><div class="card"><b>${bad.length}</b><small>틀린 것</small></div></div>${bad.length ? `<h2>틀린 것 ${bad.length}</h2>${bad.map(row).join("")}<button class="p" id="re">틀린 것만 다시 퀴즈 →</button>` : '<p class="key">모두 맞았어요.</p>'}${good.length ? `<details><summary>맞은 것 ${good.length}</summary>${good.map(row).join("")}</details>` : ""}<button class="${bad.length ? "" : "p"}" style="width:100%" id="h">처음으로</button>`,
  { "#h": home, "#re": () => ask(shuf(bad.map((x) => ID.get(x[0]))), (l) => quizResult("다시 푼 결과", l, back), "다시 퀴즈"), "[data-w]": (e) => detail(e.dataset.w, self) }, back);
}

const counts = (id) => { const c = S.stat[id] || [0, 0, 0], n = c[0] + c[1] + c[2]; return ["틀림", "헷갈림", "맞음"].map((k, i) => ({ i, k, c: c[i], p: n ? Math.round((c[i] / n) * 100) : 0 })); };
const pct = (n, t) => (t ? Math.round((n / t) * 1000) / 10 : 0);
const bar = (n, t) => `<progress max="${t || 1}" value="${n}"></progress><span class="b"><small>외운 카드 ${n} / 총 ${t}개</small><b class="pct">${pct(n, t)}%</b></span>`;
function status() {
  const done = (x) => lv(x).filter((w) => S.c[w.id]).length;
  view(`<h1>학습현황</h1>${LEVELS.map((x) => `<button class="lvl" data-l="${x}"><b>${x}</b>${bar(done(x), lv(x).length)}</button>`).join("")}<div class="sec"><b>전체</b>${bar(LEVELS.reduce((a, x) => a + done(x), 0), ALL.length)}</div>`, { "[data-l]": (e) => list(e.dataset.l) });
}
const row = (w, extra = "") => `<div class="li" data-w="${esc(w.id)}" role="button" tabindex="0">${star(w.id)}<span class="ja">${esc(w.ja)}</span>${spk(w)}${sub(w)}<small>${w.lv} · ${kind(w)}</small> ${esc(w.ko)}${extra}</div>`;
function list(x, n = 100) {
  const all = x === "★" ? S.mark.map((id) => ID.get(id)).filter(Boolean) : lv(x), l = S.only === "v" ? all.filter(isV) : all, m = x === "★" ? "3" : S.layout || "list", shown = l.slice(0, n);
  const body = m === "list"
    ? shown.map((w) => row(w, `<div class="cnt">${counts(w.id).map((o) => `<em class="${o.c ? "r" + o.i : "z"}">${o.k} ${o.c}회 ${o.p}%</em>`).join("")}</div>`)).join("")
    : `<div class="grid g${m}">${shown.map((w) => `<div class="mini" data-w="${esc(w.id)}" role="button" tabindex="0">${star(w.id)}<span class="ja">${esc(w.ja)}</span><small>${esc(w.ko)}</small><div class="dots">${counts(w.id).map((o) => `<em class="${o.c ? "r" + o.i : "z"}">${o.c}</em>`).join("")}</div></div>`).join("")}</div>`;
  view(`<h1>${x === "★" ? "북마크" : x}</h1>${x === "★" ? "" : `<div class="row seg">${[["list", "목록"], ["3", "카드 3칸"], ["4", "카드 4칸"]].map(([k, t]) => `<button class="${m === k ? "on" : ""}" data-view="${k}">${t}</button>`).join("")}</div>`}<div class="row seg">${[["", `전체 ${all.length}`], ["v", `동사만 ${all.filter(isV).length}`]].map(([k, t]) => `<button class="${(S.only || "") === k ? "on" : ""}" data-only="${k}">${t}</button>`).join("")}</div>${x === "★" && l.length ? '<button class="p" id="go">북마크 학습 →</button>' : ""}${l.length ? body : x === "★" ? "<p>☆를 누르면 여기에 모여요.</p>" : "<p>해당하는 항목이 없어요.</p>"}${l.length > n ? `<button style="width:100%" id="more">더 보기 (${n} / ${l.length})</button>` : ""}`,
  {
    "#go": () => study(l.slice(0, 30)), "#more": () => { const y = scrollY; list(x, n + 100); scrollTo(0, y); },
    "[data-only]": (e) => { S.only = e.dataset.only; save(); list(x); }, "[data-view]": (e) => { S.layout = e.dataset.view; save(); list(x); },
    "[data-w]": (e) => detail(e.dataset.w, () => list(x, n)),
  }, x === "★" ? home : status);
}
function detail(id, from) {
  const w = ID.get(id); if (!w) return; const y = scrollY;
  view(`<div class="dhead">${star(w.id)}<h1 class="ja">${esc(w.ja)}${spk(w)}</h1></div>${sub(w)}<p><small>${w.lv} · ${kind(w)}</small></p><h2>${esc(w.ko)}</h2>${w.def ? `<p>${esc(w.def)}</p>` : ""}${w.tip ? `<p class="pn">💡 ${esc(w.tip)}</p>` : ""}<div>${words(w)}</div>${exHTML(w)}<div class="cnt">${counts(w.id).map((o) => `<em class="${o.c ? "r" + o.i : "z"}">${o.k} ${o.c}회</em>`).join("")}</div><button class="p" data-big="${esc(w.ja)}">크게 보여주기</button>`, {}, () => { from(); scrollTo(0, y); });
}
const hit = (w, q) => !q || w.ja.includes(q) || w.kana.includes(q) || w.ko.includes(q) || w.pron.includes(q);
const rows = (l, q) => l.slice(0, 100).map((w) => row(w)).join("") + (l.length > 100 ? `<p class="m">${l.length}개 중 100개만 표시해요. 검색어를 더 입력해 주세요.</p>` : "") || `<p>${q ? "찾는 단어가 없어요." : "아직 학습한 것이 없어요."}</p>`;
function searchBox(html, source, back) {
  view(html, {}, back);
  const draw = () => {
    const q = $("#q").value.trim(), l = source().filter((w) => hit(w, q));
    l.sort((a, b) => (b.ko === q || b.ja === q) - (a.ko === q || a.ja === q));
    $("#bl").innerHTML = rows(l, q); bind($("#bl"));
    $("#bl").querySelectorAll("[data-w]").forEach((e) => (e.onclick = () => detail(e.dataset.w, () => { searchBox(html, source, back); $("#q").value = q; $("#q").oninput(); })));
  };
  let t; $("#q").oninput = () => { clearTimeout(t); t = setTimeout(() => $("#q") && draw(), 120); }; draw();
}
function findPage() {
  searchBox('<h1>검색</h1><input id="q" type="search" placeholder="일본어, 읽기, 발음, 한국어 뜻"><div id="bl"></div>', () => ($("#q").value.trim() ? ALL : []), home);
}
function wordbook(q) {
  const mine = () => ALL.filter((w) => S.c[w.id]);
  searchBox(`<h1>단어장</h1><div class="row seg"><button class="${S.bookAll ? "" : "on"}" data-all="">배운 것 ${mine().length}</button><button class="${S.bookAll ? "on" : ""}" data-all="1">전체 ${ALL.length}</button></div><input id="q" type="search" placeholder="일본어나 뜻으로 검색" value="${esc(q)}"><div id="bl"></div>`, () => (S.bookAll ? ALL : mine()), home);
  document.querySelectorAll("[data-all]").forEach((e) => (e.onclick = () => { S.bookAll = !!e.dataset.all; save(); wordbook($("#q").value); }));
}

const placeChips = () => `<div class="chips">${PLACES.map((p) => `<button data-p="${p.id}" class="${p.id === place ? "on" : ""}">${p.icon} ${p.name}</button>`).join("")}</div>`;
const pickPlace = (page) => ({ "[data-p]": (e) => { place = e.dataset.p; page(); } });

const talk = (s, extra = "") => `<div class="card"><div class="ja">${esc(s.ja)}</div>${s.kana ? `<small>${esc(s.kana)}</small>` : ""}${s.pron ? `<div class="pron">${esc(s.pron)}</div>` : ""}${s.ko ? `<div>${esc(s.ko)}</div>` : ""}${extra}<div>${words(s)}</div><div class="b"><span><button data-say="${esc(s.ja)}">▶ 듣기</button> <button data-big="${esc(s.ja)}">크게 보여주기</button></span>${star(s.ja)}</div></div>`;

// 더 자연스럽게 들리는 말투 팁 (앱에서 직접 작성)
const tips = () => `<h2>💬 현지인처럼 말하기</h2>${(TIPS[place] || []).map((t) => talk(t, `<small>💡 ${esc(t.tip)}</small>`)).join("")}`;

function book() {
  view(`<h1>회화</h1>${placeChips()}${tips()}<h2>기본 회화</h2>${ALL.filter((s) => s.place === place && !s.tip).map((s) => talk(s)).join("")}<small>회화 문장은 앱에서 직접 작성한 예시입니다.</small>`, pickPlace(book), null, "book");
}

// AI 추천: GenRank.com의 일본 AI 답변에 나온 내용으로, 현지에서 쓸 말과 단어를 골라 학습합니다.
let SIT = { situations: {}, names: {} };
const register = (w) => { if (!ID.has(w.id)) { ID.set(w.id, w); ALL.push(w); } return ID.get(w.id); };
const phrase = (ja, ko, pron, kana = "") => register({ id: ja, ja, ko, pron, kana, say: ja, lv: "AI" });

function aiLesson(data) {
  const answers = data.answers || [], models = new Set(answers.map((a) => a.model)).size;
  const who = (test) => new Set(answers.filter((a) => test(a.text)).map((a) => a.model)).size;
  // 1. AI 답변에서 언급된 상황만 골라, 그때 쓸 표현을 보여줍니다.
  const situations = (SIT.situations[place] || []).map((s) => {
    const re = new RegExp(s.match), n = who((t) => re.test(t));
    const proof = (data.sentences || []).find((x) => re.test(x.ja) && x.ko && !x.machine);
    return n ? { ...s, n, proof, item: phrase(s.ja, s.ko, s.pron, s.kana) } : null;
  }).filter(Boolean).sort((a, b) => b.n - a.n);
  // 2. AI가 추천한 이름을 넣은 문장
  const names = (data.picks || []).slice(0, 3).map((p) => ({
    ...p,
    lines: (SIT.names[place] || SIT.names.default || []).map((f) => phrase(f.ja.replaceAll("{n}", p.name), f.ko.replaceAll("{n}", p.name), f.pron.replaceAll("○○", p.name))),
  }));
  // 3. AI 답변에 자주 나온 단어 (사전에 있는 두 글자 이상의 한자·가타카나 단어)
  const seen = new Set();
  // 긴 단어의 일부(タイプ 속 タイ, 化粧品 속 化粧)는 세지 않습니다.
  const whole = (ja) => { const c = /^[ァ-ヺー]+$/.test(ja) ? "ァ-ヺー" : "一-龯々ァ-ヺー"; return new RegExp(`(?<![${c}])${ja}(?![${c}])`); };
  const vocab = ALL.filter((w) => w.pos && w.ja.length >= 2 && /^[一-龯々ァ-ヺー]+$/.test(w.ja))
    .filter((w) => !["ケア"].includes(w.ja) && answers.some((x) => x.text.includes(w.ja)))
    .map((w) => { const re = whole(w.ja); return { w, n: who((t) => re.test(t)) }; }).filter((x) => x.n >= 2)
    .sort((a, b) => b.n - a.n || LEVELS.indexOf(a.w.lv) - LEVELS.indexOf(b.w.lv))
    .filter(({ w }) => !seen.has(w.ja) && seen.add(w.ja)).slice(0, 10);
  return { models, situations, names, vocab };
}

function aiPage() {
  const data = AI[place], x = data && aiLesson(data);
  const card = (w, head = "", foot = "") => `<div class="card">${head}<div class="ja">${esc(w.ja)}</div>${w.pron ? `<div class="pron">${esc(w.pron)}</div>` : ""}<div><b>${esc(w.ko)}</b></div>${foot}<div class="b"><span><button data-say="${esc(w.say)}">▶ 듣기</button> <button data-big="${esc(w.ja)}">크게 보여주기</button></span>${star(w.id)}</div></div>`;
  const body = !x ? "<p>이 장소는 아직 가져온 AI 답변이 없어요.</p>" : `
    <div class="sec"><small>일본 AI ${x.models}곳에 물어본 질문</small><p class="ja" style="margin:4px 0">${esc(data.question)}</p>${data.questionKo ? `<div>${esc(data.questionKo)}</div>` : ""}
      ${x.situations.length ? '<button class="p" id="learn">이 상황 표현 학습하기 →</button>' : ""}</div>
    ${x.situations.length ? `<h2>💬 현지에서 이렇게 말해요</h2>${x.situations.map((s) => card(s.item, `<small>AI ${x.models}곳 중 ${s.n}곳이 말한 상황</small><h2 style="margin:4px 0 8px">${esc(s.title)}</h2>`, s.proof ? `<div class="qx"><small>AI의 설명</small><br>${esc(s.proof.ko)}</div>` : "")).join("")}` : ""}
    ${x.names.length ? `<h2>📍 AI가 추천한 곳, 이렇게 물어요</h2>${x.names.map((p) => `<div class="card"><div class="b"><b>${esc(p.name)}</b><small>AI ${p.models.length}곳 추천</small></div>${p.lines.map((w) => `<div class="li"><span class="ja" style="font-size:18px">${esc(w.ja)}</span>${spk(w)}<div class="pron">${esc(w.pron)}</div>${esc(w.ko)}</div>`).join("")}</div>`).join("")}` : ""}
    ${x.vocab.length ? `<h2>📝 AI 답변에 자주 나온 단어</h2>${x.vocab.map(({ w }) => row(w)).join("")}<button class="p" id="vocab">이 단어 ${x.vocab.length}개 학습하기 →</button>` : ""}
    <p><small>상황과 추천한 곳, 단어는 AI 답변에서 골랐고, 말하기 표현은 앱에서 작성했어요. AI 답변은 사실과 다를 수 있고 실제 이용자 후기가 아니에요.<br>${esc(data.category)} · ${esc(data.week)} 측정 · 출처: GenRank.com</small></p>`;
  view(`<h1>AI 추천</h1>${placeChips()}${body}`, {
    ...pickPlace(aiPage),
    "#learn": () => study(x.situations.map((s) => s.item)),
    "#vocab": () => study(x.vocab.map((v) => v.w)),
    "[data-w]": (e) => detail(e.dataset.w, aiPage),
  }, null, "ai");
}

function settings() {
  const opt = (a, v) => a.map(([k, n]) => `<option value="${k}" ${k === v ? "selected" : ""}>${n}</option>`).join("");
  const sw = (on, attr) => `<button class="sw ${on ? "on" : ""}" role="switch" aria-checked="${on}" ${attr}>${on ? "ON" : "OFF"}</button>`;
  const again = () => { const y = scrollY; settings(); scrollTo(0, y); };
  view(`<h1>설정</h1><div class="set"><p>목표 레벨<select id="level">${opt(LEVELS.map((x) => [x, x]), S.level)}</select></p><p>학습 기간(일)<input id="days" type="number" min="1" value="${S.days}"></p>
    <div><p>심화 학습</p>${LEVELS.map((x) => `<div class="b li"><span>${x}</span>${sw(deep().includes(x), `data-l="${x}"`)}</div>`).join("")}<small>켠 레벨만 새로 배워요. 모두 끄면 목표 레벨까지 배워요.</small></div>
    <div><p>학습 순서</p><div class="b li"><span>동사 위주로 배우기</span>${sw(S.verb !== false, 'id="vf"')}</div><small>켜면 하루 새 단어의 3분의 2가 동사예요.</small></div>
    <p>테마<select id="theme">${opt([["system", "시스템 맞춤"], ["light", "밝게"], ["dark", "어둡게"]], S.theme)}</select></p>
    <p>읽는 속도</p><div class="row seg">${RATES.map((r) => `<button class="${r === S.rate ? "on" : ""}" data-rate="${r}">${r}×</button>`).join("")}</div>
    <p>소리</p>${[["sFront", "앞장 단어 소리"], ["sBack", "뒷장 단어 소리"], ["sEx", "예문 소리"]].map(([k, n]) => `<div class="b li"><span>${n}</span>${sw(snd(k), `data-s="${k}"`)}</div>`).join("")}<button style="width:100%" id="test">🔊 소리 시험</button>
    <details><summary>GenRank API가 쓰이는 곳</summary><p>① AI 추천 탭: 질문, AI가 말한 상황, 추천한 곳, 자주 나온 단어<br>② 지도 탭: AI 답변에 이름이 나온 가게에 ★<br><br>단어·예문·회화·퀴즈·복습·음성에는 쓰지 않아요.</p></details></div>
    <p><small>단어: 국립국어원 한국어기초사전 (CC BY-SA 2.0 KR)<br>예문: TUFS Asian Language Parallel Corpus (CC BY 4.0)<br>지도: OpenFreeMap, OpenMapTiles, © OpenStreetMap, Leaflet, MapLibre<br>AI 답변: GenRank.com</small></p>`,
  {
    "#vf": () => { S.verb = S.verb === false; S.plan = null; save(); again(); },
    "[data-s]": (e) => { S[e.dataset.s] = !snd(e.dataset.s); save(); again(); },
    "[data-l]": (e) => { const x = e.dataset.l; S.deep = deep().includes(x) ? deep().filter((y) => y !== x) : [...deep(), x]; S.plan = null; S.start = today(); save(); again(); },
    "[data-rate]": (e) => { S.rate = +e.dataset.rate; save(); again(); say("こんにちは"); },
    "#test": () => say("こんにちは。よろしくお願いします。"),
  });
  document.querySelectorAll("#level,#days,#theme").forEach((e) => (e.onchange = () => {
    S[e.id] = e.id === "days" ? Math.max(1, Math.floor(+e.value) || 1) : e.value;
    if (e.id !== "theme") { S.plan = null; S.start = today(); }
    save(); theme();
  }));
}

const json = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(); return r.json(); });
addEventListener("load", () => {
  window.speechSynthesis?.getVoices();
  Promise.all([json("data/sample.json"), json("data/words.json"), json("data/tips.json"), json("data/situations.json")]).then(([data, dict, tipData, sit]) => {
    PLACES = data.places; TIPS = tipData; SIT = sit;
    const add = (w) => { if (ID.has(w.id)) return; w.say = w.say || w.ja; w.kana = w.kana || ""; w.pron = w.pron || ""; ID.set(w.id, w); ALL.push(w); };
    PLACES.forEach((p) => {
      p.sentences.forEach((s) => add({ ...s, id: s.ja, lv: "여행", place: p.id }));
      (TIPS[p.id] || []).forEach((s) => add({ ...s, id: s.ja, lv: "여행", place: p.id }));
    });
    dict.sentences.forEach(([ja, kana, pron, ko]) => add({ id: ja, ja, kana, pron, ko, lv: "예문" }));
    dict.words.forEach(([ja, kana, pron, ko, pos, def, level]) => add({ id: `${ja}|${ko}`, ja, kana, pron, ko, pos, def, lv: level, say: kana }));
    PLACES.forEach((p) => (p.sentences = ALL.filter((s) => s.place === p.id)));
    home();
    json("data/answers.json").catch(() => json(PAGES_URL)).then((d) => (AI = d)).catch(() => {});
  }).catch(() => ($("#m").textContent = "단어를 불러오지 못했습니다."));
  if ("serviceWorker" in navigator && !native()) navigator.serviceWorker.register("sw.js").catch(() => {});
});
