// 주변 가게 지도: OpenStreetMap(Overpass API). GenRank.com 답변에 이름이 나온 곳은 ★로 표시합니다.
const CITIES = { 도쿄: [35.6905, 139.7005], 오사카: [34.6687, 135.5013], 교토: [35.0037, 135.7681], 후쿠오카: [33.5897, 130.4207], 삿포로: [43.0618, 141.3545] };
const OSM = { ramen: '["amenity"="restaurant"]', cafe: '["amenity"="cafe"]', convenience: '["shop"="convenience"]', drugstore: '["shop"="chemist"]', hotel: '["tourism"="hotel"]', train: '["railway"="station"]' };
let map, center = CITIES.도쿄;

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
    <div id="map"></div><p id="info" aria-live="polite"><small>지도를 옮긴 뒤 '이 지역에서 찾기'를 누르세요.</small></p><button class="p" id="find">이 지역에서 찾기</button>`,
  {
    ...pickPlace(mapPage),
    "[data-c]": (e) => { center = CITIES[e.dataset.c]; map?.setView(center, 16); search(); },
    "#me": () => navigator.geolocation.getCurrentPosition(
      (p) => { center = [p.coords.latitude, p.coords.longitude]; map?.setView(center, 16); search(); },
      () => ($("#info").textContent = "위치를 가져오지 못했어요. 도시를 골라 주세요.")),
    "#find": () => search(),
  }, null, "map");
  if (!window.L) return ($("#info").textContent = "지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.");
  map?.remove();
  map = L.map("map", { maxZoom: 19 }).setView(center, 16);
  baseLayer(map);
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
    let stars = 0;
    for (const e of elements) {
      const at = [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon], name = e.tags?.["name:ja"] || e.tags?.name;
      if (!name || at[0] == null) continue;
      const hit = mentioned(e.tags); if (hit) stars++;
      L.circleMarker(at, { radius: hit ? 10 : 7, color: hit ? "#d99a00" : "#c93a32", fillOpacity: 0.8 }).addTo(current)
        .bindPopup(`<b>${hit ? "★ " : ""}${esc(name)}</b>${hit ? "<br>AI 답변에 나온 곳 (출처: GenRank.com)" : ""}<br><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}%20${at[0]},${at[1]}">길찾기</a>`);
    }
    info.textContent = `반경 600m에서 ${elements.length}곳, ★ AI가 언급한 이름 ${stars}곳`;
  } catch {
    if (map === current) info.textContent = "가게를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.";
  }
}
