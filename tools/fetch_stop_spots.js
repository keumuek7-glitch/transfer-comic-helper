// 정류장 이름에 든 목적지(병원·학교·관공서·공원 등)의 자리를 OpenStreetMap(ODbL)에서 찾는다 → build_stop_spots.py 의 입력
// 사용: 앱을 연 브라우저의 개발자 콘솔에 붙여 넣고 await fetchStopSpots() → 결과를 JSON.stringify 해서 파일로 저장한다.
// 무료 공용 서버라 한 번에 하나씩만 묻는다. 정류장 위치나 사용자 정보는 보내지 않고 지도 칸의 좌표만 보낸다.
const OVERPASS = 'https://maps.mail.ru/osm/tools/overpass/api/interpreter';
const wait = ms => new Promise(r => setTimeout(r, ms));
async function overpass(q) {
  for (let k = 0; k < 6; k++) {
    try {
      const r = await fetch(OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(q) });
      if (r.ok) { const j = await r.json(); if (!j.remark) return j.elements; }
    } catch { /* 붐비면 쉬었다 다시 */ }
    await wait(20000);
  }
  throw new Error('지도 서버가 답하지 않음');
}
const KINDS = ['nwr[name][amenity~"^(hospital|clinic|school|university|college|townhall|police|fire_station|library|marketplace|place_of_worship|community_centre|social_facility|courthouse|theatre|post_office|public_building|bus_station|arts_centre|exhibition_centre|conference_centre)$"]',
  'nwr[name][leisure~"^(park|stadium|sports_centre|garden|nature_reserve)$"]', 'nwr[name][tourism]', 'nwr[name][shop~"^(mall|department_store|supermarket)$"]',
  'nwr[name][office~"^(government|company)$"]', 'nwr[name][historic]', 'wr[name][landuse]', 'wr[name][building]'];
// 같은 이름인지 볼 때만 쓰는 줄임꼴
const norm = s => s.replace(/\([^)]*\)/g, '').replace(/[\s\-·'’.]/g, '').toLowerCase().replace(/대학교/g, '대').replace(/초등학교|초교$/, '초').replace(/중학교$/, '중')
  .replace(/고등학교|고교$/, '고').replace(/아파트$|아파트(?=\d)/, '').replace(/행정복지센터|동사무소|주민자치센터/, '주민센터').replace(/노인정$/, '경로당').replace(/재래시장$|전통시장$/, '시장');
const hospital = s => (/병원$/.test(s) ? s.replace(/서울|부속|의료원|의대|학교법인|의료법인/g, '') : s);
// 정류장 이름 → 목적지가 될 수 있는 말들 (역·동·리·교차로 이름은 뺀다)
function parts(name) {
  const out = [];
  for (let p of name.split(/[.,·()\/]/)) {
    p = p.trim();
    for (let k = 0; k < 3; k++) p = p.replace(/(앞|옆|입구|정문|후문|건너편|건너|맞은편|정류장|정류소|사거리|오거리|삼거리|교차로|남문|북문|동문|서문|방면|종점|\d+번\s*출구|버스)$/, '');
    if ((p.length < 3 && !/대$/.test(p)) || p.length < 2 || (/(역|동|리|교|고개|IC|마을)$/.test(p) && !/(학교|초교|고교|중고)$/.test(p))) continue;
    out.push(p);
  }
  return out;
}
async function fetchStopSpots() {
  const stops = [], cell = new Map(), poi = new Map(), names = new Map();
  for (const f of ['seoul', 'incheon', 'gyeonggi'])
    (await (await fetch(`data/bus/${f}.json`)).json()).stops.forEach((s, i) => { if (s[1] && !/미정차|가상/.test(s[0])) stops.push([f[0] + i, s[0], s[1] / 1e5, s[2] / 1e5]); });
  for (const s of stops) { const k = [s[2], s[3]].map(v => Math.floor(v * 10)).join(); cell.set(k, (cell.get(k) || 0) + 1); }
  for (const [k, n] of [...cell].sort((a, b) => b[1] - a[1])) {
    if (n < 15) continue;
    const [a, b] = k.split(',').map(Number), box = `(${a / 10},${b / 10},${(a + 1) / 10},${(b + 1) / 10});`;
    for (const e of await overpass(`[out:json][timeout:60];(${KINDS.map(q => q + box).join('')});out center tags;`)) poi.set(e.type[0] + e.id, { id: e.type[0] + e.id, t: e.tags, lat: (e.center || e).lat, lon: (e.center || e).lon });
    await wait(3000);
  }
  for (const p of poi.values()) for (const key of ['name', 'name:ko', 'alt_name', 'old_name', 'official_name', 'short_name'])
    for (const v of (p.t[key] || '').split(';')) for (const n of new Set([norm(v), hospital(norm(v))])) if (n.length > 1) names.set(n, (names.get(n) || new Set()).add(p));
  const far = (a, b, c, d) => Math.hypot((a - c) * 111000, (b - d) * 88200), match = {}, geo = {};
  for (const [id, name, lat, lon] of stops) {
    const got = [];
    for (const word of parts(name)) {
      let c = [...new Set([...(names.get(norm(word)) || []), ...(names.get(hospital(norm(word))) || [])])]
        .map(p => [far(lat, lon, p.lat, p.lon), p]).filter(([m, p]) => m < (p.id[0] === 'n' ? 300 : 900)).sort((a, b) => a[0] - b[0]);
      const area = c.filter(([, p]) => p.id[0] !== 'n' && (p.t.amenity || p.t.landuse || p.t.leisure || p.t.tourism || p.t.shop || p.t.office));
      if (area.length) c = area;
      if (!c.length || c.some(([, p]) => far(p.lat, p.lon, c[0][1].lat, c[0][1].lon) > 120)) continue; // 같은 이름이 떨어져 둘 이상이면 어느 것인지 모른다
      got.push([word, (c.find(([, p]) => p.id[0] !== 'n') || c[0])[1].id]);
      if (got.length > 1) break;
    }
    if (got.length) match[id] = got;
  }
  const kind = t => (/hospital|clinic/.test(t.amenity || '') ? 'h' : 'o'), ids = [...new Set(Object.values(match).flat().map(x => x[1]))];
  for (const i of ids) if (i[0] === 'n') { const p = poi.get(i); geo[i] = [kind(p.t), [p.lat, p.lon]]; }
  const areas = ids.filter(i => i[0] !== 'n');
  for (let k = 0; k < areas.length; k += 400) {
    const pick = c => areas.slice(k, k + 400).filter(i => i[0] === c).map(i => i.slice(1)).join();
    const w = pick('w'), r = pick('r');
    for (const e of await overpass(`[out:json][timeout:60];(${w && `way(id:${w});`}${r && `rel(id:${r});`});out geom;`)) {
      const g = e.type === 'relation' ? outerRing(e.members) : e.geometry, z = g && g[g.length - 1];
      if (g && g.length > 3 && g[0].lat === z.lat && g[0].lon === z.lon) geo[e.type[0] + e.id] = [kind(e.tags), g.flatMap(p => [+p.lat.toFixed(5), +p.lon.toFixed(5)])];
    }
  }
  return { match, geo };
}
// 여러 조각으로 된 바깥선 잇기. 한 바퀴로 이어지지 않으면 null
function outerRing(members) {
  const o = members.filter(m => m.type === 'way' && m.role !== 'inner' && m.geometry).map(m => m.geometry), same = (a, b) => a.lat === b.lat && a.lon === b.lon;
  if (!o.length) return null;
  const ring = o.shift().slice();
  while (o.length) {
    const z = ring[ring.length - 1], i = o.findIndex(a => same(a[0], z) || same(a[a.length - 1], z));
    if (i < 0) return null;
    const a = o.splice(i, 1)[0]; ring.push(...(same(a[0], z) ? a.slice(1) : a.slice(0, -1).reverse()));
  }
  return ring;
}
