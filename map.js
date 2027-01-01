// 주변 가게 지도: OpenStreetMap(Overpass API). GenRank.com 답변에 이름이 나온 곳은 ★로 표시합니다.
const CITIES = { 도쿄: [35.6905, 139.7005], 오사카: [34.6687, 135.5013], 교토: [35.0037, 135.7681], 후쿠오카: [33.5897, 130.4207], 삿포로: [43.0618, 141.3545] };
const OSM = { ramen: '["amenity"="restaurant"]', cafe: '["amenity"="cafe"]', convenience: '["shop"="convenience"]', drugstore: '["shop"="chemist"]', hotel: '["tourism"="hotel"]', train: '["railway"="station"]' };
let map, center = CITIES.도쿄, me = null, found = [], line = null;

function mentioned(tags) {
  const text = (AI[place]?.answers || []).map((a) => a.text).join("\n");
  return [tags.brand, tags["brand:ja"], tags["name:ja"], tags.name].some((n) => n && n.length >= 3 && text.includes(n));
}

// 벡터 지도(OpenFreeMap)는 확대해도 선명하고, 지명을 한국어로 보여줄 수 있습니다.
let style;
async function baseLayer(target) {
  const raster = () => L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, detectRetina: true, attribution: "© OpenStreetMap" }).addTo(target);
  if (!window.maplibregl || !L.maplibreGL) return raster();
  try {
    if (!style) {
      const res = await fetch("https://tiles.openfreemap.org/styles/liberty");
      if (!res.ok) throw new Error();
      style = await res.json();
      for (const l of style.layers) if (JSON.stringify(l.layout?.["text-field"] ?? "").includes("name")) l.layout["text-field"] = ["coalesce", ["get", "name:ko"], ["get", "name"]];
    }
    if (map !== target) return;
    L.maplibreGL({ style, attribution: 'OpenFreeMap © OpenMapTiles · © OpenStreetMap' }).addTo(target);
  } catch { if (map === target) raster(); }
}

function mapPage() {
  view(`<h1>지도</h1>${placeChips()}<div class="chips">${Object.keys(CITIES).map((c) => `<button data-c="${c}">${c}</button>`).join("")}<button id="me">📍 내 주변</button></div>
    <div id="map"></div><div id="route" aria-live="polite"></div><p id="info" aria-live="polite"><small>지도를 옮긴 뒤 '이 지역에서 찾기'를 누르세요.</small></p><button class="p" id="find">이 지역에서 찾기</button><input id="name" type="search" placeholder="찾은 곳에서 이름으로 검색" aria-label="이름으로 검색"><div id="places"></div><small>길찾기: OSRM (routing.openstreetmap.de, FOSSGIS) · © OpenStreetMap 기여자</small>`,
  {
    ...pickPlace(mapPage),
    "[data-c]": (e) => { center = CITIES[e.dataset.c]; map?.setView(center, 16); search(); },
    "#me": () => navigator.geolocation.getCurrentPosition(
      (p) => { me = center = [p.coords.latitude, p.coords.longitude]; map?.setView(center, 16); search(); },
      () => ($("#info").textContent = "위치를 가져오지 못했어요. 도시를 골라 주세요.")),
    "#find": () => search(),
  }, null, "map");
  if (!window.L) return ($("#info").textContent = "지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.");
  map?.remove();
  map = L.map("map", { maxZoom: 19 }).setView(center, 16);
  baseLayer(map);
  $("#name").oninput = drawList;
  found = []; line = null;
  map.on("moveend", () => (center = [map.getCenter().lat, map.getCenter().lng]));
  search();
}

async function search() {
  const info = $("#info"), current = map, kind = place;
  if (!info || !current) return;
  info.textContent = "찾는 중…";
  const query = `[out:json][timeout:20];nwr${OSM[kind]}(around:600,${center[0]},${center[1]});out center 60;`;
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: query }) });
    if (!res.ok) throw new Error();
    const { elements } = await res.json();
    if (map !== current || place !== kind) return;
    current.eachLayer((l) => l instanceof L.CircleMarker && current.removeLayer(l));
    line?.remove(); line = null; $("#route").innerHTML = "";
    let stars = 0;
    const origin = near(me, center) ? me : [...center];
    found = [];
    for (const e of elements) {
      const at = [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon], name = e.tags?.["name:ja"] || e.tags?.name;
      if (!name || at[0] == null) continue;
      const hit = mentioned(e.tags); if (hit) stars++;
      const place = { at, name, hit, ko: e.tags["name:ko"] || "", hours: e.tags.opening_hours || "", phone: e.tags.phone || e.tags["contact:phone"] || "", address: address(e.tags), far: meters(origin, at) };
      place.marker = L.circleMarker(at, { radius: hit ? 10 : 7, color: hit ? "#d99a00" : "#c93a32", fillOpacity: 0.8 }).addTo(current);
      const pop = document.createElement("div");
      pop.innerHTML = `<b>${hit ? "★ " : ""}${esc(name)}</b>${place.ko ? `<br>${esc(place.ko)}` : ""}${hit ? "<br>AI 답변에 나온 곳 (출처: GenRank.com)" : ""}<br><button>🚶 여기로 가는 길</button>`;
      pop.querySelector("button").onclick = () => { current.closePopup(); route(place); };
      place.marker.bindPopup(pop);
      found.push(place);
    }
    found.sort((a, b) => a.far - b.far);
    drawList();
    info.textContent = `반경 600m에서 ${found.length}곳, ★ AI가 언급한 이름 ${stars}곳`;
  } catch {
    if (map === current) info.textContent = "가게를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.";
  }
}

const meters = (a, b) => Math.round(L.latLng(a).distanceTo(b));
const near = (a, b) => !!a && meters(a, b) < 5000;
const dist = (m) => (m < 1000 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(1)}km`);
const address = (t) => t["addr:full"] || ["province", "city", "suburb", "quarter", "neighbourhood", "block_number", "housenumber"].map((k) => t[`addr:${k}`]).filter(Boolean).join(" ");

// 구글 지도 없이, 찾은 곳의 목록과 정보를 앱 안에서 보여줍니다.
function drawList() {
  const box = $("#places"); if (!box) return;
  const q = $("#name").value.trim().toLowerCase();
  const list = found.filter((p) => `${p.name} ${p.ko} ${p.address}`.toLowerCase().includes(q));
  box.innerHTML = list.slice(0, 30).map((p) => `<div class="card"><div class="b"><b class="ja">${p.hit ? "★ " : ""}${esc(p.name)}</b><small>${dist(p.far)}</small></div>${p.ko ? `<div>${esc(p.ko)}</div>` : ""}${p.address ? `<small>📍 ${esc(p.address)}</small><br>` : ""}${p.hours ? `<small>🕒 ${esc(p.hours)}</small><br>` : ""}${p.phone ? `<small>☎ ${esc(p.phone)}</small><br>` : ""}<button data-go="${found.indexOf(p)}">🚶 길 보기</button> <button data-ask="${found.indexOf(p)}">🔊 길 묻기</button></div>`).join("") || "<p>표시할 곳이 없어요.</p>";
  box.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => route(found[b.dataset.go])));
  box.querySelectorAll("[data-ask]").forEach((b) => (b.onclick = () => { const t = `すみません、${found[b.dataset.ask].name}はどこですか。`; big(t); say(t); }));
}

const here = () => new Promise((ok) => {
  if (!navigator.geolocation) return ok(null);
  navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), () => ok(null), { timeout: 6000, maximumAge: 60000 });
});
const TURN = { left: "왼쪽으로", right: "오른쪽으로", "slight left": "왼쪽 방향으로", "slight right": "오른쪽 방향으로", "sharp left": "크게 왼쪽으로", "sharp right": "크게 오른쪽으로", straight: "직진", uturn: "뒤돌아" };

// 걷는 길: 내 위치가 가까우면 내 위치에서, 아니면 지도에서 찾던 지점에서 출발합니다.
async function route(target) {
  const current = map, box = $("#route"), searched = [...center];
  box.innerHTML = '<div class="card">길을 찾는 중…</div>';
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  const pos = await here(); if (pos) me = pos;
  const mine = near(pos, target.at), from = mine ? pos : searched;
  const google = `<a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${target.at[0]},${target.at[1]}&travelmode=walking"><small>구글 지도로도 열기 (선택)</small></a>`;
  let path = [from, target.at], total = meters(from, target.at), steps = null, minutes = null;
  try {
    const res = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${from[1]},${from[0]};${target.at[1]},${target.at[0]}?overview=full&geometries=geojson&steps=true`);
    const r = (await res.json()).routes[0];
    path = r.geometry.coordinates.map(([x, y]) => [y, x]); total = r.distance; minutes = Math.max(1, Math.round(r.duration / 60));
    steps = r.legs[0].steps.filter((s) => s.maneuver.type !== "depart" && s.maneuver.type !== "arrive" && TURN[s.maneuver.modifier] && s.maneuver.modifier !== "straight");
    let passed = 0, last = 0;
    steps = r.legs[0].steps.reduce((out, s) => { if (steps.includes(s)) { out.push(`${dist(passed - last)} 걸은 뒤 ${TURN[s.maneuver.modifier]}${s.name ? ` (${s.name})` : ""}`); last = passed; } passed += s.distance; return out; }, []);
    steps.push(`${dist(passed - last)} 더 가면 도착`);
  } catch {}
  if (map !== current || !box.isConnected) return;
  line?.remove();
  line = L.featureGroup([L.polyline(path, { color: "#1a73e8", weight: 5, dashArray: steps ? null : "6 8" }), L.circleMarker(from, { radius: 6, color: "#1a73e8", fillOpacity: 1 })]).addTo(current);
  // 출발점 표시가 검색 때 지워지지 않도록 선과 함께 관리합니다.
  current.fitBounds(line.getBounds(), { padding: [30, 30], maxZoom: 18 });
  box.innerHTML = `<div class="card"><b class="ja">${esc(target.name)}</b><div>${mine ? "내 위치" : "지도에서 찾던 지점"}에서 ${dist(total)}${minutes ? `, 걸어서 약 ${minutes}분` : ""}</div>${steps ? `<ol>${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : "<small>길 안내를 가져오지 못해 직선거리만 점선으로 표시했어요.</small><br>"}${google}</div>`;
}
