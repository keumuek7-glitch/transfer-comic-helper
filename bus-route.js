// 지하철 + 버스(서울·인천·경기) 경로 계산. route.js(ROUTER)를 먼저 불러야 한다.
// 데이터는 data/bus/*.json (공공데이터를 앱에 내장한 것, 실시간 API 아님).
// 어르신에게는 갈아타기가 가장 힘드므로, 지하철↔버스·버스↔버스 갈아타기도 지하철 환승과 같은 큰 비용을 둔다.
(function () {
  const R = window.ROUTER;
  const { ADJ, changeSet, key } = R;
  const { STOP, SAME_LINE_CHANGE, STOP_BY_LINE } = R.COST;
  // 사용자 결정(12-07): 갈아타기를 더 피한다. 이 계산기 안에서는 모든 갈아타기를 XFER로 센다.
  const XFER = (typeof window !== 'undefined' && window.BUS_XFER) || 60;
  const BUS_STOP = 3;               // 버스 한 정거장(지하철보다 조금 느리게 본다)
  const walkCost = m => 4 + m / 100; // 역 ↔ 정류장 걷기(100m마다 1)

  // 심야(N+숫자·숫자+N 끝·심야·올빼미)와 새벽 전용(새벽A741·22(새벽) 등)은 낮에 안 다녀서 뺀다(사용자 결정 12-07·12-08)
  // 출근·퇴근 시간에만 다니거나 예약해야 타는 노선(8442출근·P9110(출근)·3002예약 등)도 뺀다(사용자 결정 12-08)
  const NIGHT = /^N\d|^[A-Z]?\d[\d-]*N$|심야|올빼미|새벽|출근|퇴근|예약/;
  const REGION = { s: '서울', i: '인천', g: '경기' };
  // 자료 파일 버전: 자료를 다시 만들면 올린다(휴대폰에 남은 옛 파일과 섞이지 않게)
  const DATA_V = '20261229d';
  let D = null;
  let loading = null;

  function load(base = 'data/bus/') {
    if (D) return Promise.resolve(D);
    if (loading) return loading;
    const get = f => fetch(base + f + '?v=' + DATA_V).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
    loading = Promise.all([get('seoul.json'), get('incheon.json'), get('gyeonggi.json'), get('station-stops.json'),
      get('stop-exits.json').catch(() => null), get('exit-maps.json').catch(() => null), get('stop-places.json').catch(() => null), get('stop-spots.json').catch(() => null)]) // 출구 번호·약도·정류장 배치가 없어도 길 찾기는 된다
      .then(([seoul, incheon, gyeonggi, ss, se, em, sp, sd]) => (D = build({ s: seoul, i: incheon, g: gyeonggi }, ss, se, em, sp, sd)));
    return loading;
  }

  // 앱의 역 표기(stations.js) → route.js의 역 id
  function stationKeyToId() {
    const m = {};
    for (const segs of [...Object.values(LINE_SEGMENTS), ...Object.values(ONE_WAY)])
      for (const seg of segs) for (const tok of seg.split(',')) {
        const [n, t] = tok.split('=');
        m[t || n] = R.parse(tok).id;
      }
    return m;
  }

  function build(regs, ss, se, em, sp, sd) {
    const stops = [];   // gid -> { reg, name, lat, lon, ars, noStop }
    // 서울·인천·경기 자료는 정류소 id 체계가 같다(경계 정류장은 여러 지역 자료에 함께 나옴).
    // 같은 id는 한 정류장(gid)으로 합쳐서, 지역이 다른 버스끼리도 같은 정류장에서 갈아탈 수 있게 한다.
    const gidOf = {}, byId = new Map();
    for (const [reg, d] of Object.entries(regs)) {
      gidOf[reg] = d.stops.map(([name, lat, lon, ars, id]) => {
        if (id && byId.has(id)) { const o = stops[byId.get(id)]; if (!o.lat && lat) { o.lat = lat; o.lon = lon; } if (!o.ars && ars) o.ars = ars; return byId.get(id); }
        const g = stops.length;
        // (미정차)·(가상) 정류장은 노선 모양을 위한 점이라 타고 내릴 수 없다
        stops.push({ reg, name, lat, lon, ars, noStop: /미정차|\(가상\)|가상정류/.test(name) });
        if (id) byId.set(id, g);
        return g;
      });
    }
    // 정류장 둘레의 실제 배치: 찻길 폭·횡단보도·출구·옆 정류장 (tools/build_stop_places.py, 자료가 확실한 서울 정류장만)
    for (const [k, v] of Object.entries(sp ? sp.stops : {})) stops[gidOf[k[0]][+k.slice(1)]].place = v;
    // 정류장 이름에 든 목적지(병원 등)의 자리 (tools/build_stop_spots.py). 바깥선은 정류장에서 [동, 북] m 로 바꾼다
    for (const [k, v] of Object.entries(sd ? sd.stops : {})) {
      const s = stops[gidOf[k[0]][+k.slice(1)]];
      if (s.spot) continue;
      s.spot = { r: v.r, w: v.w, x: v.x || [], p: v.p.map(([name, i]) => ({ name, kind: sd.spots[i][0], ring: sd.spots[i][1].reduce((a, c, j, q) => (j % 2 ? a : [...a, [(q[j + 1] - s.lon) * 0.882, (c - s.lat) * 1.11]]), []) })) };
    }
    const routes = [];  // { reg, name, seq:[gid], turn, type }
    for (const [reg, d] of Object.entries(regs))
      d.routes.forEach(([name, seq, turn, type]) => {
        if (NIGHT.test(name)) return; // 심야·새벽·출퇴근 전용·예약 버스는 아무 때나 탈 수 없어서 뺀다
        const gseq = seq.map(i => gidOf[reg][i]);
        let turnGuess = false;
        if (turn < 0 && gseq.length > 2) {
          // 서울 자료엔 회차 표시가 없다: 첫 정류장에서 가장 먼 정류장을 회차 지점으로 본다(추정)
          const a = stops[gseq[0]];
          let best = -1, bi = -1;
          gseq.forEach((g, k) => { const b = stops[g]; if (a.lat && b.lat) { const x = Math.hypot(a.lat - b.lat, (a.lon - b.lon) * 0.8); if (x > best) { best = x; bi = k; } } });
          turn = bi; turnGuess = true;
        }
        routes.push({ reg, name, seq: gseq, turn, turnGuess, type: type || '' });
      });
    const stopRoutes = new Map(); // gid -> [[ri, pos]]
    routes.forEach((r, ri) => r.seq.forEach((g, p) => {
      if (!stopRoutes.has(g)) stopRoutes.set(g, []);
      stopRoutes.get(g).push([ri, p]);
    }));
    const k2id = stationKeyToId();
    const centers = []; // [역 표시이름, lat, lon]
    const stationStops = new Map(); // 역 id -> [[gid, m]]
    const stopExit = new Map(); // '역 id|gid' -> [출구 번호, 출구에서 m 또는 null, 비슷하게 가까운 둘째 출구] (자료가 확실한 곳만, tools/build_stop_exits.py)
    const stopMap = new Map(); // '역 id|gid' -> 출구에서 정류장까지 약도 (tools/build_exit_maps.py)
    const stopStations = new Map(); // gid -> [[역 id, m]]
    // 견주어 볼 때만 쓰는 정류장까지 넣은 것 (station-stops.json의 more, trip에서만)
    const wideStops = new Map(), wideStations = new Map(), moreCross = new Map(); // moreCross: '역 id|gid' -> 횡단보도 수
    for (const [k, v] of Object.entries(ss.stations)) {
      const id = k2id[k];
      if (!id || !R.ST[id]) continue;
      centers.push([R.ST[id].name, v[0], v[1]]);
      const list = v[2].filter(([reg]) => gidOf[reg]).map(([reg, i, m]) => [gidOf[reg][i], m]).filter(([g]) => !stops[g].noStop);
      stationStops.set(id, list);
      const exitOf = se && se.stations[k] || {};
      const more = (ss.more && ss.more[k] || []).filter(([reg]) => gidOf[reg]);
      for (const [reg, i] of [...v[2], ...more]) { const e = exitOf[reg + i]; if (e && gidOf[reg]) stopExit.set(`${id}|${gidOf[reg][i]}`, e);
        const m = em && em.maps[`${k}|${reg}${i}`]; if (m && gidOf[reg]) stopMap.set(`${id}|${gidOf[reg][i]}`, m); }
      const extra = more.map(([reg, i, m, x]) => { moreCross.set(`${id}|${gidOf[reg][i]}`, x); return [gidOf[reg][i], m]; });
      wideStops.set(id, [...list, ...extra]);
      const tie = (map, [g, m]) => { if (!map.has(g)) map.set(g, []); map.get(g).push([id, m]); };
      list.forEach(x => { tie(stopStations, x); tie(wideStations, x); });
      extra.forEach(x => tie(wideStations, x));
    }
    const byName = new Map(); // 정류장 이름 -> [gid]
    stops.forEach((s, g) => { if (s.noStop) return; if (!byName.has(s.name)) byName.set(s.name, []); byName.get(s.name).push(g); });
    const out = { stops, routes, stopRoutes, stationStops, stopExit, stopMap, stopStations, wideStops, wideStations, moreCross, byName, centers };
    out.labels = makeStopLabels(out);
    return out;
  }

  // 정류장 이름 → 같은 이름이면서 서로 가까운(500m 이내) 묶음들
  function dist(a, b) {
    const dy = (a.lat - b.lat) / 1e5 * 111000, dx = (a.lon - b.lon) / 1e5 * 88000;
    return Math.hypot(dx, dy);
  }
  function stopGroups(name) {
    const gs = D.byName.get((name || '').trim()) || [];
    const groups = [];
    gs.forEach(g => {
      const s = D.stops[g];
      const grp = s.lat ? groups.find(gr => gr.some(h => D.stops[h].lat && dist(D.stops[h], s) <= 500)) : null;
      grp ? grp.push(g) : groups.push([g]);
    });
    return groups;
  }

  // 정류장 목록 이름: 같은 이름이 여러 곳이면 가장 가까운 역을 붙인다 (예: 경남아너스빌 (부평구청역 근처))
  function nearestStation(st, centers) {
    let best = null, bd = Infinity;
    for (const [n, la, lo] of centers) { const x = Math.hypot((la - st.lat) * 1.11, (lo - st.lon) * 0.88); if (x < bd) { bd = x; best = n; } }
    return best;
  }
  function makeStopLabels(d) {
    const labels = new Map(); // 목록 이름 -> [gid]
    const groupsOf = name => {
      const gs = d.byName.get(name), groups = [];
      gs.forEach(g => { const s = d.stops[g]; const grp = s.lat ? groups.find(gr => gr.some(h => d.stops[h].lat && dist(d.stops[h], s) <= 500)) : null; grp ? grp.push(g) : groups.push([g]); });
      return groups;
    };
    for (const name of d.byName.keys()) {
      const groups = groupsOf(name);
      if (groups.length === 1) { labels.set(name, groups[0]); continue; }
      const used = new Map();
      groups.forEach(gr => {
        const s = d.stops[gr[0]];
        const near = s.lat ? nearestStation(s, d.centers) : '';
        let lb = near ? `${name} (${/역$/.test(near) ? near : near + '역'} 근처)` : `${name} (${REGION[s.reg]})`;
        if (used.has(lb)) { used.set(lb, used.get(lb) + 1); lb = lb.replace(/\)$/, ` ${used.get(lb)})`); } else used.set(lb, 1);
        labels.set(lb, gr);
      });
    }
    return labels;
  }

  // 출발·도착 찾기: 지하철역 이름이 먼저, 없으면 정류장 이름
  function lookup(text) {
    const st = R.lookup(text);
    if (st && !st.ambiguous) return { type: 'station', id: st.id, label: st.label || st.name };
    if (st && st.ambiguous) return { type: 'ambiguous', options: st.ambiguous.map(s => s.label) };
    const t = (text || '').trim();
    if (D && D.labels.has(t)) return { type: 'stop', gids: D.labels.get(t), label: t };
    if (D && D.byName.has(t)) return { type: 'ambiguous', options: [...D.labels.keys()].filter(l => l.startsWith(t + ' (')) };
    return null;
  }

  // 작은 이진 힙
  function Heap() { this.a = []; }
  Heap.prototype.push = function (d, s) {
    const a = this.a; a.push([d, s]); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  };
  Heap.prototype.pop = function () {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  };

  // 출발·도착 정류장 근처(기본 200m)의 다른 정류장: 길 건너편처럼 이름이 다른 정류장도 걸어서 쓸 수 있게
  function nearStops(gids, r = 200) {
    const out = new Map(), own = new Set(gids);
    const base = gids.map(g => D.stops[g]).filter(s => s.lat);
    if (!base.length) return out;
    D.stops.forEach((s, g) => {
      if (own.has(g) || !s.lat) return;
      let m = Infinity; for (const b of base) m = Math.min(m, dist(b, s));
      if (m <= r) out.set(g, m);
    });
    return out;
  }
  const plain = label => String(label || '').replace(/\s\(.*\)$/, '');

  // 상태 이름
  //  T|역id|노선|직전역  지하철 타고 있음
  //  W|gid              역에서 걸어서 정류장에 옴(갈아타기 값은 이미 냄)
  //  P|gid              버스에서 내려 정류장에 서 있음(다시 타면 갈아타기 값)
  //  B|노선번호|위치       버스 타고 있음
  //  END
  function find(from, to, wide) {
    if (!D) throw new Error('BUS.load() 먼저');
    if (!from || !to) return null;
    const stationStops = wide ? D.wideStops : D.stationStops, stopStations = wide ? D.wideStations : D.stopStations;
    const dist = new Map(), prev = new Map(), how = new Map();
    const pq = new Heap();
    const relax = (d, s, p, h) => {
      if (d < (dist.get(s) ?? Infinity)) { dist.set(s, d); prev.set(s, p); if (h) how.set(s, h); else how.delete(s); pq.push(d, s); }
    };
    // 출발
    if (from.type === 'station') {
      for (const line of R.ST[from.id].lines) relax(0, `T|${from.id}|${line}|`, null);
      for (const [g, m] of stationStops.get(from.id) || []) relax(walkCost(m), `W|${g}`, null, { walk: m, station: from.id });
    } else {
      for (const g of from.gids) {
        relax(0, `W|${g}`, null);
        // 출발 정류장 바로 옆 역이면 걸어가서 지하철을 타도 된다(갈아타기 아님)
        for (const [id, m] of stopStations.get(g) || [])
          for (const line of R.ST[id].lines) relax(walkCost(m), `T|${id}|${line}|`, `W|${g}`, { walk: m, station: id, fromStop: g });
      }
      for (const [g, m] of nearStops(from.gids)) relax(walkCost(m), `W|${g}`, null, { walkStop: m, fromName: plain(from.label) });
    }
    const toStation = to.type === 'station' ? to.id : null;
    const toStops = to.type === 'stop' ? new Set(to.gids) : null;
    const toNear = to.type === 'stop' ? nearStops(to.gids) : new Map();
    const endNear = (d, g, s) => { const m = toNear.get(g); if (m != null) relax(d + walkCost(m), 'END', s, { walkStop: m, toName: plain(to.label) }); };
    const fromStation = from.type === 'station' ? from.id : null;

    let reached = false;
    while (pq.a.length) {
      const [d, s] = pq.pop();
      if (d > (dist.get(s) ?? Infinity)) continue;
      if (s === 'END') { reached = true; break; }
      const p = s.split('|');
      if (p[0] === 'T') {
        const [, id, line, fromId] = p;
        if (id === toStation) relax(d, 'END', s);
        for (const nb of ADJ[key(line, id)] || []) {
          if (nb === fromId) continue;
          let c = STOP_BY_LINE[line] || STOP;
          if (fromId && changeSet.has(`${line}|${id}|${fromId}|${nb}`)) c += SAME_LINE_CHANGE;
          relax(d + c, `T|${nb}|${line}|${id}`, s);
        }
        for (const l2 of R.ST[id].lines) if (l2 !== line) relax(d + XFER, `T|${id}|${l2}|`, s);
        if (id !== fromStation || fromId) // 출발역에서 바로 걸어가는 건 위에서 넣었다
          for (const [g, m] of stationStops.get(id) || []) relax(d + XFER + walkCost(m), `W|${g}`, s, { walk: m, station: id });
      } else if (p[0] === 'W' || p[0] === 'P') {
        const g = +p[1];
        if (toStops && toStops.has(g)) relax(d, 'END', s);
        if (p[0] === 'P') endNear(d, g, s);
        const c = p[0] === 'W' ? 0 : XFER;
        if (!D.stops[g].noStop) for (const [ri, pos] of D.stopRoutes.get(g) || []) if (pos + 1 < D.routes[ri].seq.length) relax(d + c, `B|${ri}|${pos}`, s);
      } else if (p[0] === 'B') {
        const ri = +p[1], pos = +p[2], r = D.routes[ri];
        const g = r.seq[pos];
        if (prev.get(s) && prev.get(s).startsWith('B|') && !D.stops[g].noStop) { // 한 정거장 이상 탄 뒤에만 내린다
          if (toStops && toStops.has(g)) relax(d, 'END', s);
          endNear(d, g, s);
          relax(d, `P|${g}`, s);
          for (const [id, m] of stopStations.get(g) || []) {
            if (id === toStation) relax(d + walkCost(m), 'END', s, { walk: m, station: id });
            for (const line of R.ST[id].lines) relax(d + XFER + walkCost(m), `T|${id}|${line}|`, s, { walk: m, station: id });
          }
        }
        if (pos + 1 < r.seq.length) relax(d + BUS_STOP, `B|${ri}|${pos + 1}`, s);
      }
    }
    if (!reached) return null;
    const path = [];
    for (let s = 'END'; s; s = prev.get(s)) path.unshift({ s, how: how.get(s), d: dist.get(s) });
    return { cost: dist.get('END'), legs: toLegs(path) };
  }

  // 상태 경로 → 구간
  function toLegs(path) {
    const legs = [];
    let cur = null;
    const close = () => { if (cur) legs.push(cur); cur = null; };
    for (let i = 0; i < path.length; i++) {
      const { s, how } = path[i];
      const p = s.split('|');
      if (how && how.walkStop != null) {
        // 걷기 표시: 정류장 ↔ 정류장 (출발·도착 정류장 근처)
        close();
        const prevB = path[i - 1] && path[i - 1].s.startsWith('B|') ? path[i - 1].s.split('|') : null;
        legs.push({ mode: 'walk', station: null, stop: p[0] === 'W' ? D.stops[+p[1]].name : prevB ? D.stops[D.routes[+prevB[1]].seq[+prevB[2]]].name : '',
          meters: Math.round(how.walkStop), toBus: p[0] === 'W', fromName: how.fromName, toName: how.toName });
      }
      if (how && how.walk != null) {
        // 걷기 표시: 역 ↔ 정류장
        close();
        const g = how.fromStop != null ? how.fromStop : p[0] === 'W' ? +p[1] : (path[i - 1] && path[i - 1].s.startsWith('B|') ? D.routes[+path[i - 1].s.split('|')[1]].seq[+path[i - 1].s.split('|')[2]] : null);
        legs.push({ mode: 'walk', station: R.name(how.station), stop: g != null ? D.stops[g].name : '', meters: Math.round(how.walk), toBus: p[0] === 'W', at: g, cross: D.moreCross.get(`${how.station}|${g}`),
          exit: D.stopExit.get(`${how.station}|${g}`) || null, map: D.stopMap.get(`${how.station}|${g}`) || null });
      }
      if (p[0] === 'T') {
        const [, id, line, fromId] = p;
        const sameLineChange = cur && cur.mode === 'subway' && cur.line === line && fromId && i >= 2 &&
          changeSet.has(`${line}|${fromId}|${path[i - 2].s.split('|')[1]}|${id}`);
        if (!cur || cur.mode !== 'subway' || cur.line !== line || sameLineChange) {
          close();
          cur = { mode: 'subway', line, stations: sameLineChange ? [fromId, id] : [id] };
        } else if (fromId) cur.stations.push(id);
      } else if (p[0] === 'B') {
        const ri = +p[1], pos = +p[2];
        if (!cur || cur.mode !== 'bus' || cur.ri !== ri) { close(); cur = { mode: 'bus', ri, from: pos, to: pos }; }
        else cur.to = pos;
      } else if (p[0] === 'W' || p[0] === 'P' || s === 'END') {
        if (cur) close();
      }
    }
    close();
    const out = [];
    for (const l of legs) {
      if (l.mode === 'subway') {
        if (l.stations.length < 2) continue;
        out.push({ mode: 'subway', ...R.toLegs([{ line: l.line, stations: l.stations }])[0] });
      } else if (l.mode === 'bus') {
        const r = D.routes[l.ri];
        const name = g => D.stops[r.seq[g]].name;
        // 다음·직전 정류장은 실제로 서는 곳만((미정차)·(가상) 점은 건너뜀)
        const stopAt = k => !D.stops[r.seq[k]].noStop;
        let nx = l.from + 1; while (nx < l.to && !stopAt(nx)) nx++;
        let pv = l.to - 1; while (pv > l.from && !stopAt(pv)) pv--;
        let n = 0; for (let k = l.from + 1; k <= l.to; k++) if (stopAt(k)) n++;
        // 소요 시간 어림용(분): 정류장 사이마다 1분 + 거리(2km까지 시속 25km, 그 너머는 시속 50km로 본다).
        // 정류장 간격이 먼 직행·광역버스가 정거장 수만으로는 너무 짧게 나오지 않게. 좌표가 없으면 그 사이는 2분
        let mins = 0, gap = 0, pp = null, noXY = false;
        for (let k = l.from; k <= l.to; k++) {
          const q = D.stops[r.seq[k]];
          if (q.lat && pp) gap += dist(pp, q) / 1000; else if (k > l.from) noXY = true;
          if (q.lat) pp = q;
          if (k > l.from && stopAt(k)) {
            mins += noXY || !gap ? 2 : 1 + Math.min(gap, 2) * 60 / 25 + Math.max(0, gap - 2) * 60 / 50;
            gap = 0; noXY = false;
          }
        }
        // 방면: 다음 정류장 + 가는 쪽 끝(회차 전이면 회차 정류장, 지나면 종점). 서울 회차 정류장은 추정값
        const endIdx = r.turn > l.to ? r.turn : r.seq.length - 1; // 회차 지점을 지나 내리면 종점 쪽
        // 서울은 회차 지점이 추정값이라 끝 정류장을 말하지 않고 다음 정류장만 쓴다(틀린 방면 안내 방지)
        const turnName = !r.turnGuess && endIdx > l.to ? name(endIdx) : '';
        out.push({
          ...busDest(r, l.from, l.to, nx),
          mode: 'bus', region: REGION[r.reg], reg: r.reg, type: r.type, busNo: r.name,
          board: name(l.from), boardArs: D.stops[r.seq[l.from]].ars, place: D.stops[r.seq[l.from]].place, offPlace: D.stops[r.seq[l.to]].place, offArs: D.stops[r.seq[l.to]].ars, offSpot: D.stops[r.seq[l.to]].spot, spot: D.stops[r.seq[l.from]].spot, others: otherStops(r, l.from),
          go: heading(r, l.from, l.from + 1), offGo: heading(r, l.to - 1, l.to),
          next: name(nx), prev: pv > l.from ? name(pv) : '', off: name(l.to), count: n, mins: Math.round(mins),
          dir: turnName && turnName !== name(nx) ? `${name(nx)}·${turnName}` : name(nx),
          hint: '',
        });
      } else out.push(l);
    }
    // 앞뒤 걷기 정리: 걷기 다음이 버스가 아니면(내릴 때) 정류장 이름은 앞 버스의 내린 곳
    for (let i = 0; i < out.length; i++) {
      const w = out[i];
      if (w.mode !== 'walk') continue;
      if (!w.toBus && out[i - 1] && out[i - 1].mode === 'bus') w.stop = out[i - 1].off;
      if (w.toBus && out[i + 1] && out[i + 1].mode === 'bus') w.stop = out[i + 1].board;
    }
    return out;
  }

  // 버스 종류(색). 서울은 번호 규칙(간선 3자리 파랑, 지선 4자리 초록, 9xxx 광역 빨강, 2자리 순환 노랑, 동네 이름+숫자 마을),
  // M버스는 광역. 인천은 원본에 종류가 없어 색 이름을 말하지 않는 '일반버스'로 둔다.
  // 경기는 원본의 노선유형(routeTypeCd): 11 직행좌석·14 광역급행 → 빨강, 그 밖(일반·좌석·마을 등)은 '일반버스'.
  function busType(reg, no, type) {
    if (/^M\d/.test(no)) return 'BUS_R';
    if (reg === 'g') return ['11', '14'].includes(String(type)) ? 'BUS_R' : 'BUS_E';
    if (reg !== 's') return 'BUS_E';
    if (/^[가-힣]+\d+/.test(no)) return 'BUS_V';
    if (/^9\d{3}/.test(no)) return 'BUS_R';
    if (/^\d{4}/.test(no)) return 'BUS_G';
    if (/^\d{3}/.test(no)) return 'BUS_B';
    if (/^0?\d{1,2}$/.test(no)) return 'BUS_Y';
    return 'BUS_E';
  }
  // 같은 버스가 서는 가까운 다른 정류장(반대 방향 등): 타는 정류장에서 [동 m, 북 m, 정류장 번호]. 약도에 ✕로 그린다
  function otherStops(r, from) {
    const a = D.stops[r.seq[from]], out = [];
    if (!a.lat) return out;
    new Set(r.seq).forEach(g => {
      const b = D.stops[g];
      if (b === a || !b.lat || !b.ars || b.noStop || dist(a, b) > 400) return;
      out.push([Math.round((b.lon - a.lon) * 0.882), Math.round((b.lat - a.lat) * 1.11), b.ars]);
    });
    return out;
  }
  const stName = n => (/역$/.test(n) ? n : n + '역');
  // 긴 정류장 이름 줄이기(그림용): '.'으로 이어진 이름은 '역'이 든 부분, 없으면 첫 부분 (예: 한국무역센터.삼성역 → 삼성역)
  function shortStop(n) {
    const parts = String(n || '').split('.').filter(Boolean);
    if (parts.length < 2) return n || '';
    return parts.find(x => /역(\d+번\s*출구|입구)?$/.test(x)) || parts[0];
  }
  // 약도 길 [x, y, x, y, ...]의 길이
  const pathLen = p => { let d = 0; for (let i = 2; i < p.length; i += 2) d += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return d; };
  // 비슷한 출구가 둘이면 큰길을 덜 건너고 걷는 길이 짧은 하나만 (사용자 요청 12-27 "출구 번호 한 개만")
  const bestExit = map => map.e.reduce((a, b) => (b[2].length - a[2].length || pathLen(b[1]) - pathLen(a[1])) < 0 ? b : a);
  // 갈 때와 올 때 같은 역은 같은 출구 번호로 (사용자 요청 12-27 "3번으로 나왔는데 4번으로 들어가라고 하면 헷갈림").
  // 두 정류장을 합쳐 횡단보도를 더 건너지 않고 SAME_M 넘게 더 걷지 않을 때만. 아니면 저마다 나은 출구를 그대로 쓴다. (자료: tools/build_exit_maps.py 규칙 8)
  const SAME_M = 150;
  function sameExit(go, back) {
    const walks = (r, toBus) => (r ? r.legs.filter(l => l.mode === 'walk' && l.station && l.toBus === toBus && (l.map || l.exit)) : []);
    // 그 정류장에서 쓸 수 있는 출구들: 가장 나은 출구보다 더 건너는 횟수(x)와 더 걷는 거리(m). 약도가 없으면 번호만 안다
    const options = l => {
      if (!l.map) return [l.exit[0], l.exit[2]].filter(Boolean).map(no => ({ no, x: 0, m: 0 }));
      const best = bestExit(l.map);
      return [...l.map.e, ...(l.map.o || [])].map(e => ({ no: e[0], e, x: e[2].length - best[2].length, m: pathLen(e[1]) - pathLen(best[1]) }));
    };
    const use = (l, o) => {
      if (!o.e) l.exit = [o.no, l.exit[1]];
      else if (o.e !== bestExit(l.map)) l.map = { ...l.map, e: [o.e], m: Math.round(pathLen(o.e[1]) / 10) * 10 };
      else l.map = { ...l.map, e: [o.e] };
    };
    for (const [out, home] of [[go, back], [back, go]]) for (const a of walks(out, true)) {
      const b = walks(home, false).find(l => l.station === a.station);
      if (!b) continue;
      const both = options(a).flatMap(p => options(b).filter(q => q.no === p.no).map(q => ({ p, q, x: p.x + q.x, m: p.m + q.m })))
        .filter(c => c.x <= 0 && c.m <= SAME_M).sort((c, d) => c.x - d.x || c.m - d.m)[0];
      if (both) { use(a, both.p); use(b, both.q); }
    }
  }
  // 왕복 길 찾기: 늘 쓰는 길을 먼저 찾고, 가까운 정류장을 더 넣은(more) 길은 아래 네 가지 가운데
  // 하나도 나빠지지 않고 하나 이상 확실히 나을 때만 쓴다 (사용자 승인 12-29). 갈 때·올 때를 따로 견준다.
  // [환승 수, 어림 시간(분), 걷는 거리(m), 횡단보도 수]와 '확실히 낫다'고 보는 차이
  const CLEAR = [1, 5, 100, 1];
  const MIN_PER = { AR: 4, GC: 3, GA: 6 }; // app.js의 MIN_PER와 같다 (그 밖의 지하철 2분, 갈아타기 5분, 걷기 50m에 1분)
  function measure(r) {
    const L = r.legs, walks = L.filter(l => l.mode === 'walk'), rides = L.length - walks.length;
    const best = l => (l.map ? bestExit(l.map) : null);
    const m = walks.reduce((a, l) => a + (l.map ? pathLen(best(l)[1]) : l.meters), 0);
    let t = m / 50;
    L.forEach((l, i) => {
      if (l.mode === 'bus') t += l.mins || l.count * 2;
      if (l.mode === 'subway') t += l.count * (MIN_PER[l.line] || 2) + (i && L[i - 1].mode === 'subway' ? 5 : 0);
    });
    const cross = new Map(); // 걷는 곳 -> 횡단보도 수(모르면 null)
    walks.forEach(l => cross.set(`${l.station || ''}|${l.station ? l.at : [l.stop, l.fromName, l.toName]}`, l.map ? best(l)[2].length : l.cross != null ? l.cross : null));
    return { v: [Math.max(0, rides - 1), t, m], cross };
  }
  // 1 확실히 낫다, 0 나쁘지 않다, -1 나빠지거나 알 수 없다
  function compare(a, b) {
    const p = measure(a), q = measure(b), d = q.v.map((x, i) => x - p.v[i]);
    let x = 0, sure = true;
    for (const [k, n] of q.cross) if (!p.cross.has(k)) { if (n == null) return -1; x += n; }
    for (const [k, n] of p.cross) if (!q.cross.has(k)) { if (n == null) sure = false; else x -= n; }
    d.push(x);
    if (d.some(n => n > 0.01)) return -1;
    return d.some((n, i) => n <= -CLEAR[i] && (i < 3 || sure)) ? 1 : 0;
  }
  const walkAt = r => r.legs.filter(l => l.mode === 'walk' && l.station).map(l => l.station).sort().join();
  function trip(from, to) {
    const go = find(from, to), back = find(to, from);
    if (!go || !back) return null;
    const copy = r => ({ ...r, legs: r.legs.map(l => ({ ...l })) });
    const pair = (g, b) => { const p = [copy(g), copy(b)]; sameExit(...p); return p; };
    const now = pair(go, back), go2 = find(from, to, true), back2 = find(to, from, true);
    const twoWay = walkAt(go) === walkAt(back); // 지금 왕복이 같은 역을 쓰면 새 길도 그래야 한다
    let best = now, top = 0;
    for (const [g, b] of [[go2, back2], [go2, back], [go, back2]]) {
      if (!g || !b || ![g, b].every(r => r.legs.some(l => l.mode !== 'walk')) || (twoWay && walkAt(g) !== walkAt(b))) continue;
      const p = pair(g, b), c = p.map((r, i) => compare(now[i], r));
      if (c.includes(-1)) continue;
      const n = c[0] + c[1];
      if (n > top) { top = n; best = p; }
    }
    return { go: best[0], back: best[1] };
  }
  // 배치 자료의 방향과 이 노선의 앞뒤 정류장이 어긋나면(돌아 나가는 곳) 약도에 버스를 그리지 않는다
  const facing = (p, go) => {
    if (!p || !p.r || !go) return p;
    const a = p.h * Math.PI / 180;
    return Math.sin(a) * go[0] + Math.cos(a) * go[1] < 0.3 * Math.hypot(...go) ? { ...p, turn: true } : p;
  };
  // 버스에서 내려 역으로 걷는 길: 같은 약도를 거꾸로 쓴다
  // 버스가 두 정류장 사이를 가는 쪽 [동, 북] m
  const heading = (r, a, b) => { const p = D.stops[r.seq[a]], q = D.stops[r.seq[b]]; return p && q && p.lat && q.lat ? [(q.lon - p.lon) * 0.882, (q.lat - p.lat) * 1.11] : null; };
  // 길 가운데 정류장인데 배치 자료(stop-places.json)가 없는 곳: 확인된 횡단보도와 버스가 가는 쪽으로 찻길 방향을 안다.
  // 건너온 쪽 폭만 재고, 반대쪽은 모르므로 half 로 표시한다 (그림에서 흐린다). cross: 정류장에 닿는 횡단보도 [동, 북, …]
  function midPlace(cross, go) {
    if (!cross || !go) return null;
    const p = []; for (let i = 0; i < cross.length; i += 2) p.push([cross[i], cross[i + 1]]);
    const far = s => Math.hypot(...s[0]) + Math.hypot(...s[1]);
    const seg = p.slice(1).map((b, i) => [p[i], b]).filter(s => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) > 5).sort((a, b) => far(b) - far(a))[0];
    if (!seg) return null;
    const dx = seg[1][0] - seg[0][0], dy = seg[1][1] - seg[0][1], n = Math.hypot(dx, dy), t = (go[0] * dy - go[1] * dx) / n / (Math.hypot(...go) || 1);
    if (Math.abs(t) < 0.6) return null; // 버스가 가는 쪽과 찻길이 어긋나면 쓰지 않는다
    const u = [dy / n * Math.sign(t), -dx / n * Math.sign(t)], left = seg.map(q => -q[0] * u[1] + q[1] * u[0]), lat = left.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
    if (Math.abs(lat) < 6) return null;
    const w = Math.round(Math.abs(lat)), x = Math.round(seg.reduce((a, q) => a + (q[0] * u[0] + q[1] * u[1]) / 2, 0));
    return { h: Math.round(Math.atan2(u[0], u[1]) * 180 / Math.PI), l: lat > 0 ? w : 15, r: lat > 0 ? 15 : w, x: [x], half: lat > 0 ? -1 : 1 };
  }
  const mapPlace = (m, go) => (m && m.i ? midPlace(bestExit(m)[2].slice(-1)[0], go) : null);
  const spotPlace = (s, go) => (s && s.r === 'm' && s.w ? midPlace(s.w[1][0], go) : null);
  // 버스에서 내려 들어갈 출구 번호: 약도의 출구, 약도가 없으면 갈 때와 같은 출구 자료. 모르면 ''
  const inExit = w => (w.map ? bestExit(w.map)[0] : w.exit ? w.exit[0] : '');
  const backWalk = (w, bus) => (w.map && bus && bus.mode === 'bus' ? { map: { ...w.map, e: [bestExit(w.map)], station: w.station, others: [], back: true }, ars: bus.offArs || '', place: facing(bus.offPlace, bus.offGo) || mapPlace(w.map, bus.offGo), busNo: bus.busNo, lineId: busType(bus.reg, bus.busNo, bus.type) } : null);
  // 버스 행선지(만화·문자에 쓰는 방면): 가는 쪽 끝 정류장(회차 전에 타면 회차 정류장, 지나서 타면 종점).
  // 서울은 회차 정류장이 추정값이라, 내릴 곳부터 그 끝까지 실제로 서는 지하철역(큰 역 먼저, 가장 먼 곳)을 앞세운다.
  // 길 건너 반대쪽 버스도 회차하기 전에 그곳에 가면 방향을 가려 주지 못하므로 쓰지 않는다. 쓸 것이 없으면 [](방면을 말하지 않는다)
  function busDest(r, from, to, next) {
    const nameAt = k => D.stops[r.seq[k]].name, stopAt = k => !D.stops[r.seq[k]].noStop;
    let end = r.turn > from ? r.turn : r.seq.length - 1;
    while (end > from && !stopAt(end)) end--;
    if (end <= from) return { dest: [], near: [] };
    const here = D.stops[r.seq[from]], way = travel(r, from);
    // 반대쪽 정류장: 이름이 같은 곳, 또는 150m 안에서 버스가 반대로 달리는 곳(길 건너는 이름이 다를 수 있다)
    const other = r.seq.map((_, k) => k).filter(k => {
      if (k === from || !stopAt(k)) return false;
      const s = D.stops[r.seq[k]];
      if (s.name === here.name) return true;
      if (!here.lat || !s.lat || dist(here, s) > 150) return false;
      const w = travel(r, k);
      return w[0] * way[0] + w[1] * way[1] < 0;
    });
    const says = (n, v) => destName(n) === v || stationIn(n, STATION_NAMES) === v;
    // 반대쪽 정류장 j에서 타도 앞에 같은 곳이 있거나, 지금 타는 정류장 이름과 같으면 안 된다
    const tells = v => !says(here.name, v) && !other.some(j => r.seq.some((_, k) => k > j && (j > from || k < from) && says(nameAt(k), v)));
    const hub = n => stationIn(n, R.HUBS), any = n => stationIn(n, STATION_NAMES);
    const ahead = (f, lo) => { // lo 정류장부터 끝까지 지나는 역, 먼 곳부터
      const out = [];
      for (let k = end; k >= lo; k--) { const st = k !== next && stopAt(k) && f(nameAt(k)); if (st && !out.includes(st) && tells(st)) out.push(st); }
      return out;
    };
    // 끝 이름이 길 때 대신 쓸, 내릴 곳을 지나서 서는 역들
    const near = [...ahead(hub, to + 1), ...ahead(any, to + 1)];
    if (r.turnGuess) { const st = ahead(hub, to)[0] || ahead(any, to)[0]; if (st) return { dest: [st], near }; }
    const last = destName(nameAt(end));
    if (last && tells(last)) return { dest: [last], near };
    if (near.length) return { dest: [near[0]], near };
    // 끝 이름으로 방향을 가릴 수 없으면 내릴 정류장을 방면으로 쓴다. 그것도 안 되면 방면 없이, 보내는 사람에게 알린다
    const off = destName(nameAt(to));
    return tells(off) ? { dest: [off], near } : { dest: [], near };
  }
  // 정류장 앞뒤로 버스가 달리는 방향 [동, 북]
  function travel(r, k) {
    const a = D.stops[r.seq[Math.max(0, k - 1)]], b = D.stops[r.seq[Math.min(r.seq.length - 1, k + 1)]];
    return a.lat && b.lat ? [(b.lon - a.lon) * 0.88, (b.lat - a.lat) * 1.11] : [0, 0];
  }
  const STATION_NAMES = new Set(Object.values(R.ST).map(s => s.name));
  // 정류장 이름에 든 지하철역 (예: 강남역12번출구 → 강남역)
  function stationIn(n, names) {
    for (const part of n.split(/[.,(]/)) {
      const m = /^(.+?)역(?=$|[^가-힣]|입구|사거리|교차로|환승|버스)/.exec(part);
      if (m && (names.has(m[1]) || names.has(m[1] + '역'))) return m[1] + '역';
    }
    return '';
  }
  // 행선지로 쓸 이름: 괄호 설명과 출구 번호를 뺀다 (예: 수원역7번출구(마을) → 수원역)
  const destName = n => shortStop(n.replace(/\([^)]*\)/g, '')).replace(/역\s*\d+번\s*출구$/, '역');
  // 계산 결과 → 앱의 갈 때/올 때 구간 형식 {start, legs, walkEnd}
  function toApp(res, startLabel) {
    const legs = [], L = res.legs;
    let start = plain(startLabel), walkBefore = null, walkEnd = '', walkEndM = 0, walkStartM = 0, walkEndMap = null, walkEndNo = '', walkOut = null;
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      if (l.mode === 'walk' && !l.toBus && l.map) l.meters = l.map.m; // 약도가 있으면 걷는 길로 잰 거리
      if (l.mode === 'walk' && !l.station) {
        if (l.toBus) walkBefore = l; else { walkEndM = l.meters; if (l.meters >= 30) walkEnd = `${l.toName} 정류장까지 약 ${l.meters}m 걸어요`; }
        continue;
      }
      if (l.mode === 'walk') {
        if (i === 0 && !l.toBus) { start = stName(l.station).replace(/역$/, ''); walkStartM = l.meters; walkBefore = null; continue; } // 출발 정류장 옆 역으로 걸어감
        if (i === L.length - 1 && l.toBus) { // 지하철에서 내려 목적지 정류장까지 걸어감: 나갈 출구와 약도 (역으로 걷는 것이 아니다)
          const e = l.map && bestExit(l.map), s = D.stops[l.at];
          walkEndM = l.map ? l.map.m : l.meters;
          walkOut = { stop: l.stop, station: l.station, no: e ? e[0] : l.exit ? l.exit[0] : '', map: e ? { ...l.map, e: [e], station: l.station, others: [] } : null, place: s.place || null };
          continue;
        }
        if (i === L.length - 1) { walkEndM = l.meters; walkEndMap = backWalk(l, L[i - 1]); walkEndNo = inExit(l); if (l.meters >= 30) walkEnd = `${stName(l.station)}까지 약 ${l.meters}m 걸어요`; continue; }
        walkBefore = l; continue;
      }
      if (l.mode === 'subway') {
        const leg = { ...l, board: l.board || '' };
        delete leg.mode;
        if (walkBefore) leg.walkM = walkBefore.meters; // 소요 시간 어림용
        if (walkBefore && walkBefore.meters >= 30) leg.walkIn = `내려서 ${stName(walkBefore.station)}까지 약 ${walkBefore.meters}m 걸어요`;
        if (walkBefore) leg.walkNo = inExit(walkBefore);
        if (walkBefore) leg.walkMap = backWalk(walkBefore, L[i - 1] === walkBefore ? L[i - 2] : null);
        // 지하철을 탄 역(걷기 다음이면 그 역)
        leg.board = walkBefore ? walkBefore.station.replace(/역$/, '') : (legs.length ? legs[legs.length - 1].off : start);
        legs.push(leg); walkBefore = null; continue;
      }
      // 버스
      const leg = {
        line: busType(l.reg, l.busNo, l.type), busNo: l.busNo, dir: shortStop(l.dir.split('·').pop()), dest: l.dest, near: l.near, next: l.next, prev: l.prev,
        off: l.off, board: l.board, count: l.count, mins: l.mins, auto: true, bus: true, region: l.region, ars: l.boardArs || '',
        place: facing(l.place, l.go) || spotPlace(l.spot, l.go) || mapPlace(walkBefore && walkBefore.map, l.go), offPlace: facing(l.offPlace, l.offGo) || spotPlace(l.offSpot, l.offGo), offArs: l.offArs || '', offSpot: l.offSpot, spot: l.spot,
        hint: l.hint, warn: '',
      };
      if (walkBefore) leg.walkM = walkBefore.meters; // 소요 시간 어림용
      if (walkBefore && walkBefore.map) {
        // 약도가 있으면 실제 걷는 길로 잰 거리와 출구를 쓴다 (직선거리보다 정확)
        const w = walkBefore.map, best = bestExit(w);
        walkBefore.exit = [best[0], w.m];
        leg.walkM = w.m;
        leg.map = { ...w, e: [best], station: walkBefore.station, others: l.others || [] };
      }
      if (walkBefore && walkBefore.exit) {
        // 몇 번 출구로 나갈지 아는 곳: 거리는 출구에서 정류장까지. 모르거나 바로 앞(20m 안)이면 거리를 말하지 않는다
        // 자료에 비슷하게 가까운 둘째 출구가 있어도(직선거리 차이 10m 안) 앞의 것 하나만 알린다
        const [no, m] = walkBefore.exit;
        leg.walkIn = `${stName(walkBefore.station)} ${no}번 출구로 나가 ${l.board} 정류장${m >= 20 ? `까지 약 ${m}m 걸어요` : '으로 가요'}`;
      } else if (walkBefore && walkBefore.meters >= 30) leg.walkIn = walkBefore.station
        ? `${stName(walkBefore.station)}에서 나와 ${l.board} 정류장까지 약 ${walkBefore.meters}m 걸어요`
        : `${walkBefore.fromName} 정류장에서 ${l.board} 정류장까지 약 ${walkBefore.meters}m 걸어요`;
      legs.push(leg); walkBefore = null;
    }
    return { start, legs, walkEnd, walkEndM, walkEndMap, walkEndNo, walkStartM, walkOut };
  }

  window.BUS = { load, lookup, find, trip, sameExit, toApp, busType, shortStop, get data() { return D; }, labels: () => (D ? [...D.labels.keys()] : []) };
})();
