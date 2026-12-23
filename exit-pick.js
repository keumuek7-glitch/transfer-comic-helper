// 도착역 출구별 주변 시설 목록 (읽기 전용)
// 자료: 공공데이터포털 국가철도공단 '출구별 주요장소'(2026-06-30) → data/exits.json (tools/build_exit_data.py)
const EXITS = {
  data: null, loading: null,
  load() {
    if (this.data) return Promise.resolve(this.data);
    return this.loading ||= fetch('data/exits.json?v=20261208e').then(r => r.json()).then(d => (this.data = d));
  },
};
function exitNorm(n) { return (n || '').replace(/\(.*?\)/g, '').trim().replace(/역$/, ''); }
// 이 길의 도착역 출구 목록: [[출구, 시설...], ...] (갈아타는 역이면 모든 노선 것을 합친다)
function exitsFor(way) {
  if (!EXITS.data) return null;
  const legs = way.legs.filter(l => l.off || l.dir);
  const last = legs[legs.length - 1];
  if (!last || !LINE_BY_ID[last.line] || LINE_BY_ID[last.line].bus) return null;
  const name = exitNorm(last.off);
  const keys = new Set([`${last.line}|${name}`]);
  for (const st of Object.values(ROUTER.ST)) {
    if (!st.lines.has(last.line) || exitNorm(st.names[last.line]) !== name) continue;
    st.lines.forEach(l => keys.add(`${l}|${exitNorm(st.names[l])}`));
  }
  const by = new Map(), work = new Set();
  for (const k of keys) (EXITS.data._work?.[k] || []).forEach(e => work.add(e));
  for (const k of keys) for (const [ex, ...places] of EXITS.data[k] || []) {
    const lst = by.get(ex) || []; places.forEach(p => { if (!lst.includes(p)) lst.push(p); }); by.set(ex, lst);
  }
  work.forEach(e => { if (!by.has(e)) by.set(e, []); });
  if (!by.size) return { name, exits: [], work };
  const num = e => { const m = /^(\d+)(?:-(\d+))?/.exec(e); return m ? +m[1] * 100 + +(m[2] || 0) : 99999; };
  return { name, exits: [...by.entries()].sort((a, b) => num(a[0]) - num(b[0])), work };
}
function renderExitPick() {
  for (const key of ['go', 'back']) {
    const box = document.getElementById(`exit-pick-${key}`); if (!box) continue;
    const info = exitsFor(state[key]);
    if (!EXITS.data) { box.innerHTML = ''; EXITS.load().then(renderExitPick).catch(() => {}); continue; }
    if (!info) { box.innerHTML = ''; continue; }
    if (!info.exits.length) { box.innerHTML = `<p class="pick-none">${T('{x}역은 출구 주변 자료가 없어요.', { x: esc(info.name) })}</p>`; continue; }
    const rows = info.exits.map(([ex, places]) => {
      if (!places.length && !info.work.has(ex)) return '';
      const w = info.work.has(ex) ? `<span class="pick-work">${T('공사 중일 수 있어요')}</span>` : '';
      return `<div class="pick-row"><span class="pick-ex">${T('{n}번 출구', { n: esc(ex) })}</span>${w}${places.map(p => `<span class="pick-place">${esc(p)}</span>`).join('')}</div>`;
    }).join('');
    // '갈 때·올 때'는 한 줄을 따로 쓰므로, 번역문에서 바로 뒤에 오는 구두점은 뺀다
    const title = T('{way} {x}역 출구 주변', { way: `<span class="pick-way">${T(key === 'go' ? '갈 때' : '올 때')}</span>`, x: esc(info.name) })
      .replace(/<\/span>\s*[:：,，、·-]\s*/, '</span>');
    box.innerHTML = `<b class="pick-title">${title}</b><div class="pick-list">${rows}</div>`;
  }
}
