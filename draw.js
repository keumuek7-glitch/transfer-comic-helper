// 만화 한 컷을 캔버스에 그린다. 그림은 미리 정한 장면(승강장, 환승 통로, 출구, 버스 정류장, 약도)
// 위에 역 이름, 노선색, 안내 글자를 자동으로 넣는다.
const W = 1200, H = 900;
let FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const INK = '#2a2a2a';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
function fillStroke(ctx, fill, lw = 3, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function limb(ctx, pts, width, color) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = INK; ctx.lineWidth = width + 6; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  ctx.restore();
}
function circle(ctx, x, y, r, fill, lw = 3) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); fillStroke(ctx, fill, lw);
}
function ellipse(ctx, x, y, rx, ry, fill, lw = 3, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); fillStroke(ctx, fill, lw);
}
function lerp(a, b, t) { return a + (b - a) * t; }
function shade(hex, amt) { // amt -1..1
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}
function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 170;
}

/* ---------- 사람 ---------- */
const SKIN = '#f4cfae';

// 역무원: 발 위치 (x,y), 크기 s, dir=1 이면 오른쪽으로 손짓
function drawAttendant(ctx, x, y, s, dir = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * dir, s);
  ctx.lineJoin = 'round';
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, 0, 70, 12, 0, 0, Math.PI * 2); ctx.fill();
  // 다리
  limb(ctx, [[-20, -150], [-22, -18]], 20, SKIN);
  limb(ctx, [[20, -150], [22, -18]], 20, SKIN);
  ellipse(ctx, -26, -10, 22, 11, '#1f2a44');
  ellipse(ctx, 26, -10, 22, 11, '#1f2a44');
  // 치마
  poly(ctx, [[-50, -265], [50, -265], [62, -140], [-62, -140]]); fillStroke(ctx, '#2b3a5c');
  // 왼팔(내려진 팔)
  limb(ctx, [[-58, -370], [-72, -300], [-60, -250]], 26, '#ffffff');
  circle(ctx, -58, -244, 13, SKIN);
  // 몸통 셔츠
  rr(ctx, -62, -395, 124, 140, 26); fillStroke(ctx, '#ffffff');
  // 조끼
  poly(ctx, [[-60, -380], [-14, -380], [0, -330], [14, -380], [60, -380], [56, -258], [-56, -258]]);
  fillStroke(ctx, '#2b3a5c');
  // 단추와 명찰
  circle(ctx, 0, -310, 4, '#d8d8d8', 1.5); circle(ctx, 0, -285, 4, '#d8d8d8', 1.5);
  rr(ctx, 22, -350, 26, 8, 2); fillStroke(ctx, '#d8b04a', 1.5);
  // 손짓하는 팔
  limb(ctx, [[54, -372], [96, -322], [148, -346]], 26, '#ffffff');
  // 손바닥
  ctx.save(); ctx.translate(160, -354); ctx.rotate(-0.5);
  ellipse(ctx, 0, 0, 20, 13, SKIN);
  ctx.restore();
  // 목, 깃
  rr(ctx, -12, -412, 24, 24, 6); fillStroke(ctx, SKIN, 3);
  poly(ctx, [[-16, -392], [0, -372], [-6, -398]]); fillStroke(ctx, '#ffffff', 2);
  poly(ctx, [[16, -392], [0, -372], [6, -398]]); fillStroke(ctx, '#ffffff', 2);
  // 머리 뒤 쪽머리
  circle(ctx, -44, -440, 20, '#5a3a22');
  // 얼굴
  circle(ctx, 0, -450, 50, SKIN);
  // 머리카락
  ctx.beginPath();
  ctx.moveTo(-52, -440);
  ctx.bezierCurveTo(-60, -520, 60, -525, 52, -440);
  ctx.bezierCurveTo(40, -480, 0, -488, -18, -470);
  ctx.bezierCurveTo(-30, -470, -44, -460, -52, -440);
  ctx.closePath(); fillStroke(ctx, '#5a3a22');
  // 눈, 입, 볼
  ellipse(ctx, -17, -448, 5, 7, INK, 0); ellipse(ctx, 19, -448, 5, 7, INK, 0);
  ctx.fillStyle = 'rgba(240,130,130,0.45)';
  ctx.beginPath(); ctx.arc(-30, -428, 9, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(32, -428, 9, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-14, -425); ctx.quadraticCurveTo(2, -405, 18, -425); ctx.closePath();
  fillStroke(ctx, '#c9544f', 2.5);
  ctx.restore();
}

// 어르신: 발 위치 (x,y), 크기 s, dir=-1 이면 왼쪽을 향해 걷는다
function drawElder(ctx, x, y, s, dir = -1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * -dir, s);
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, 0, 80, 12, 0, 0, Math.PI * 2); ctx.fill();
  // 가방(뒤)
  rr(ctx, 28, -390, 70, 150, 22); fillStroke(ctx, '#7a5636');
  rr(ctx, 50, -320, 42, 50, 10); fillStroke(ctx, '#6a4a2e', 2.5);
  // 다리 (걷는 자세)
  limb(ctx, [[-14, -200], [-30, -110], [-52, -22]], 34, '#6b4a32');
  limb(ctx, [[16, -200], [26, -110], [40, -22]], 34, '#6b4a32');
  ellipse(ctx, -60, -12, 30, 13, '#3d2b1f');
  ellipse(ctx, 48, -12, 30, 13, '#3d2b1f');
  // 몸통 스웨터
  rr(ctx, -64, -385, 128, 195, 30); fillStroke(ctx, '#6f9a5e');
  // 셔츠 깃
  poly(ctx, [[-26, -385], [0, -340], [26, -385]]); fillStroke(ctx, '#efe6cf', 2.5);
  // 가방끈
  limb(ctx, [[-36, -382], [-40, -250]], 8, '#6a4a2e');
  limb(ctx, [[36, -382], [40, -250]], 8, '#6a4a2e');
  // 팔: 가방끈을 잡은 손
  limb(ctx, [[-58, -370], [-74, -310], [-44, -300]], 26, '#6f9a5e');
  limb(ctx, [[58, -370], [74, -310], [44, -300]], 26, '#6f9a5e');
  circle(ctx, -40, -300, 13, SKIN); circle(ctx, 40, -300, 13, SKIN);
  // 목
  rr(ctx, -12, -405, 24, 22, 6); fillStroke(ctx, SKIN, 3);
  // 귀
  ellipse(ctx, -46, -440, 9, 13, SKIN); ellipse(ctx, 46, -440, 9, 13, SKIN);
  // 얼굴
  circle(ctx, 0, -442, 46, SKIN);
  // 흰머리 옆머리
  ellipse(ctx, -40, -458, 12, 18, '#e2e2e2', 2.5); ellipse(ctx, 40, -458, 12, 18, '#e2e2e2', 2.5);
  // 모자
  ctx.beginPath(); ctx.moveTo(-52, -462); ctx.bezierCurveTo(-56, -525, 56, -525, 52, -462); ctx.closePath();
  fillStroke(ctx, '#8b6f55');
  ctx.beginPath(); ctx.moveTo(-62, -462); ctx.quadraticCurveTo(0, -482, 62, -462); ctx.quadraticCurveTo(0, -448, -62, -462); ctx.closePath();
  fillStroke(ctx, '#7a5f47');
  // 눈썹, 웃는 눈
  ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-26, -458); ctx.lineTo(-10, -456); ctx.moveTo(10, -456); ctx.lineTo(26, -458); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(-18, -442, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  ctx.beginPath(); ctx.arc(18, -442, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  // 주름, 입
  ctx.lineWidth = 2; ctx.strokeStyle = '#c69a7a';
  ctx.beginPath(); ctx.moveTo(-34, -436); ctx.lineTo(-28, -432); ctx.moveTo(34, -436); ctx.lineTo(28, -432); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-16, -420); ctx.quadraticCurveTo(0, -402, 16, -420); ctx.closePath();
  fillStroke(ctx, '#b94a45', 2.5);
  ctx.restore();
}

/* ---------- 배경 장면 ---------- */
function bgWall(ctx, top = '#f6f2ea', bottom = '#e9e3d6') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function ceilingLights(ctx, vpX, vpY) {
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#c9c4b8'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    const y = lerp(40, vpY - 90, t * t * 0.9 + t * 0.1);
    const w = lerp(260, 50, t);
    rr(ctx, vpX + 120 - w / 2 + (1 - t) * 80, y + 150, w, lerp(18, 6, t), 4); ctx.fill(); ctx.stroke();
  }
}
function tiledFloor(ctx, vpX, vpY, top, color = '#d9d9d9', line = '#bdbdbd') {
  ctx.fillStyle = color; ctx.fillRect(0, top, W, H - top);
  ctx.strokeStyle = line; ctx.lineWidth = 2;
  for (let i = -12; i <= 24; i++) {
    const bx = i * 110;
    ctx.beginPath(); ctx.moveTo(vpX + (bx - vpX) * ((top - vpY) / (H - vpY)), top); ctx.lineTo(bx, H); ctx.stroke();
  }
  for (let k = 1; k < 8; k++) {
    const y = top + (H - top) * Math.pow(k / 8, 1.6);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

// 역 이름 표지판 (가로)
function stationSign(ctx, x, y, w, h, name, line) {
  const long = isLong(name);
  if (long) { x -= 220; w += 220; if (I18N.msg !== 'ko') h += 60; else h += 30; }
  ctx.save();
  // 매다는 줄
  ctx.strokeStyle = '#555'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + w * 0.2, y - 60); ctx.lineTo(x + w * 0.2, y); ctx.moveTo(x + w * 0.8, y - 60); ctx.lineTo(x + w * 0.8, y); ctx.stroke();
  rr(ctx, x, y, w, h, 10); fillStroke(ctx, '#2f3438', 4);
  const bandW = Math.min(150, w * 0.32);
  rr(ctx, x + w - bandW - 8, y + 8, bandW, h - 16, 6); fillStroke(ctx, line.color, 0);
  badge(ctx, x + w - bandW / 2 - 8, y + h / 2, h * 0.34, line);
  ctx.fillStyle = '#ffffff';
  const tx = x + (w - bandW - 8) / 2, tw = w - bandW - 40;
  const roman = stRoman(name, line.id);
  if (long) drawStack(ctx, [{ t: stBadge(name, line.id), size: 60, color: '#fff' }, ...(roman ? roman.split('\n').map((t, i) => ({ t, size: i === 0 && roman.includes('\n') ? 40 : 36, color: '#fff' })) : [])], tx, y + 8, tw, h - 16);
  else if (I18N.msg === 'ko') fitText(ctx, name, tx, y + h / 2 + 2, tw, h * 0.62, '900');
  else {
    const two = roman.includes('\n');
    fitText(ctx, stBadge(name, line.id), tx, y + (two ? 42 : roman ? 44 : h / 2), tw, two ? 60 : 66, '900');
    if (roman) fitRoman(ctx, roman, tx, y + (two ? 104 : 112), tw, two ? 42 : 50);
  }
  ctx.restore();
}
// 노선 동그라미 표시
function badge(ctx, cx, cy, r, line) {
  ctx.save();
  circle(ctx, cx, cy, r, line.color, 3);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r - 4, 0, 7); ctx.stroke();
  ctx.fillStyle = isLight(line.color) ? '#222' : '#fff';
  const label = line.bus ? M('버스') : line.short;
  fitText(ctx, label, cx, cy + 1, r * 1.6, label.length > 2 ? r * 0.62 : r * 1.05, '900');
  ctx.restore();
}
function fitText(ctx, text, cx, cy, maxW, size, weight = '700') {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (textW(ctx, text) > maxW && s > 10);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  drawText(ctx, text, cx, cy);
}
// 로마자 병기: 긴 이름은 글자를 줄이기 전에 두 줄로 나눈다. cy 는 첫 줄 가운데
function fitRoman(ctx, text, cx, cy, maxW, size, weight = '700') {
  if (text.includes('\n')) { // 일본어: 한자 줄 + 가타카나 줄
    text.split('\n').forEach((t, i) => fitText(ctx, t, cx, cy + i * size * 1.08, maxW, size, weight));
    return;
  }
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = text.split(' ');
  if (words.length < 2 || ctx.measureText(text).width <= maxW) { fitText(ctx, text, cx, cy, maxW, size, weight); return; }
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const wide = Math.max(...two.map(t => ctx.measureText(t).width));
    if (!best || wide < best.wide) best = { two, wide };
  }
  const s = Math.min(size, Math.floor(size * maxW / best.wide));
  best.two.forEach((t, i) => fitText(ctx, t, cx, cy + i * s * 1.05, maxW, s, weight));
}
// 세로 기둥 표지
function pillar(ctx, x, top, bottom, w, line, text) {
  rr(ctx, x, top, w, bottom - top, 8); fillStroke(ctx, line.color, 4);
  rr(ctx, x + 10, top + 30, w - 20, Math.min(300, bottom - top - 60), 6); fillStroke(ctx, '#2f3438', 3);
  ctx.fillStyle = '#fff';
  const chars = [...text.replace(/역$/, '')].slice(0, 6);
  const step = Math.min(56, (Math.min(300, bottom - top - 60) - 30) / chars.length);
  chars.forEach((ch, i) => fitText(ctx, ch, x + w / 2, top + 60 + i * step, w - 30, step * 0.9, '700'));
}

function sceneTrainPlatform(ctx, d) {
  const line = d.line;
  bgWall(ctx);
  const vpX = 830, vpY = 520;
  ceilingLights(ctx, vpX, vpY);
  // 먼 벽
  ctx.fillStyle = '#dfe9f2'; ctx.fillRect(760, 430, 440, 140);
  ctx.strokeStyle = '#b8c4cf'; ctx.lineWidth = 3; ctx.strokeRect(760, 430, 440, 140);
  tiledFloor(ctx, vpX, vpY, 570);
  // 열차 (원근)
  const X = t => lerp(-40, 790, t), TOP = t => lerp(290, 455, t), BOT = t => lerp(900, 610, t);
  poly(ctx, [[X(0), TOP(0)], [X(1), TOP(1)], [X(1), BOT(1)], [X(0), BOT(0)]]); fillStroke(ctx, '#e9ecef', 4);
  const band = (a, b, color) => {
    poly(ctx, [[X(0), lerp(TOP(0), BOT(0), a)], [X(1), lerp(TOP(1), BOT(1), a)], [X(1), lerp(TOP(1), BOT(1), b)], [X(0), lerp(TOP(0), BOT(0), b)]]);
    fillStroke(ctx, color, 0);
  };
  band(0.08, 0.12, line.color);
  band(0.60, 0.68, line.color);
  // 창문과 문
  const segs = [0.02, 0.18, 0.34, 0.48, 0.6, 0.71, 0.8, 0.88, 0.95];
  segs.forEach((t, i) => {
    const t2 = t + (segs[i + 1] ? (segs[i + 1] - t) * 0.6 : 0.03);
    const door = i % 2 === 1;
    const a = door ? 0.18 : 0.2, b = door ? 0.95 : 0.52;
    poly(ctx, [[X(t), lerp(TOP(t), BOT(t), a)], [X(t2), lerp(TOP(t2), BOT(t2), a)], [X(t2), lerp(TOP(t2), BOT(t2), b)], [X(t), lerp(TOP(t), BOT(t), b)]]);
    fillStroke(ctx, door ? '#cfd4da' : '#55606b', 3);
    if (door) {
      const tm = (t + t2) / 2, wa = 0.24, wb = 0.5;
      [[t + (tm - t) * 0.2, tm - (tm - t) * 0.2], [tm + (t2 - tm) * 0.2, t2 - (t2 - tm) * 0.2]].forEach(([p, q]) => {
        poly(ctx, [[X(p), lerp(TOP(p), BOT(p), wa)], [X(q), lerp(TOP(q), BOT(q), wa)], [X(q), lerp(TOP(q), BOT(q), wb)], [X(p), lerp(TOP(p), BOT(p), wb)]]);
        fillStroke(ctx, '#55606b', 2);
      });
    }
  });
  // 노란 안전선
  poly(ctx, [[X(0) + 40, 900], [X(1) + 18, BOT(1) + 6], [X(1) + 30, BOT(1) + 6], [X(0) + 130, 900]]);
  fillStroke(ctx, '#e8b63a', 0);
  // 표지판과 기둥
  const fl = I18N.msg !== 'ko'; // 외국어는 로마자 두 줄이 들어가게 이름판을 키운다
  if (d.toward) { // 어느 쪽 열차인지: 다음 역 이름판
    towardSign(ctx, 470, 300, 690, 150, line, d.toward, d.bound);
    if (d.stop) stopMark(ctx, 300, 610, 170);
  } else stationSign(ctx, 640, 300, 540, fl ? 180 : 130, d.station, line);
  pillar(ctx, 1090, 470, 760, 84, line, d.station);
  drawElder(ctx, 900, fl ? 900 : 865, fl ? 0.78 : 0.82, -1); // 모자가 역 이름판을 가리지 않는 높이
  if (!d.stop) drawAttendant(ctx, 360, 880, 1.0, 1); // ✕ 표시를 가리지 않게
}

function sceneTransfer(ctx, d) {
  const line = d.line;
  bgWall(ctx, '#f5efe2', '#e6dcc8');
  const vpX = 600, vpY = 470;
  // 복도 벽 타일
  ctx.strokeStyle = '#d5cbb6'; ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const x = i * 60; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (vpX - x) * 0.6, vpY - 60); ctx.stroke();
    const x2 = W - i * 60; ctx.beginPath(); ctx.moveTo(x2, 0); ctx.lineTo(x2 + (vpX - x2) * 0.6, vpY - 60); ctx.stroke();
  }
  // 노선색 띠
  ctx.strokeStyle = line.color; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(380, 380); ctx.moveTo(W, 210); ctx.lineTo(820, 380); ctx.stroke();
  // 안쪽 벽
  ctx.fillStyle = '#efe6d3'; ctx.fillRect(380, 360, 440, 170);
  ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 3; ctx.strokeRect(380, 360, 440, 170);
  tiledFloor(ctx, vpX, vpY, 530, '#e2dccd', '#c9c0ac');
  // 에스컬레이터
  const esc = (x0) => {
    poly(ctx, [[x0, 820], [x0 + 70, 520], [x0 + 150, 520], [x0 + 200, 820]]); fillStroke(ctx, '#9aa1a8', 4);
    for (let k = 0; k < 7; k++) {
      const y = lerp(800, 540, k / 7);
      ctx.strokeStyle = '#6d747b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lerp(x0 + 10, x0 + 72, k / 7), y); ctx.lineTo(lerp(x0 + 190, x0 + 148, k / 7), y); ctx.stroke();
    }
    limb(ctx, [[x0 - 10, 830], [x0 + 60, 510]], 22, '#3b3f44');
    limb(ctx, [[x0 + 210, 830], [x0 + 160, 510]], 22, '#3b3f44');
  };
  esc(70);
  // 갈아타는 곳 안내판 (역 안 표지판처럼: 노선 동그라미, 노선 이름, 방면, 화살표)
  transferSign(ctx, 280, 300, 880, 160, line, d.toward);
  // 벽 안내판(세로)
  rr(ctx, 1110, 470, 70, 210, 8); fillStroke(ctx, '#2f3438', 3);
  badge(ctx, 1145, 520, 26, line);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(1128, 620); ctx.lineTo(1162, 620); ctx.moveTo(1150, 606); ctx.lineTo(1164, 620); ctx.lineTo(1150, 634); ctx.stroke();
  drawAttendant(ctx, 620, 745, 0.55, -1);
  drawElder(ctx, 860, 750, 0.55, -1);
}

// 방면 안내판: 노선 동그라미 + 가는 쪽 이름
function towardSign(ctx, x, y, w, h, line, name, bound) { // bound: 방면이 아니라 '○○행' 열차
  const lineId = line.bus ? '' : line.id, roman = lineId ? stRoman(name, lineId) : '';
  if (roman) h += roman.includes('\n') ? 80 : 40;
  rr(ctx, x, y, w, h, 14); fillStroke(ctx, '#20262d', 5);
  badge(ctx, x + 82, y + h / 2, 54, line);
  ctx.fillStyle = '#ffffff';
  const cx = x + 150 + (w - 170) / 2, tw = w - 180;
  if (!roman) fitText(ctx, I18N.msg !== 'ko' ? name : bound ? `${name}행` : `${name} 방면`, cx, y + h / 2 + 2, tw, 92, '900');
  else { fitText(ctx, stBadge(name, lineId), cx, y + 58, tw, 72, '900'); fitRoman(ctx, roman, cx, y + 128, tw, 48); }
}
// 타지 말라는 큰 ✕
function stopMark(ctx, x, y, r) {
  for (const [w, c] of [[52, '#ffffff'], [34, '#d62828']]) {
    ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c;
    ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
  }
}

function transferSign(ctx, x, y, w, h, line, toward) {
  ctx.save();
  ctx.strokeStyle = '#555'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x + w * 0.15, y - 80); ctx.lineTo(x + w * 0.15, y); ctx.moveTo(x + w * 0.85, y - 80); ctx.lineTo(x + w * 0.85, y); ctx.stroke();
  rr(ctx, x, y, w, h, 14); fillStroke(ctx, '#20262d', 5);
  // 노선색 띠
  rr(ctx, x + 12, y + 12, 22, h - 24, 6); fillStroke(ctx, line.color, 0);
  badge(ctx, x + 100, y + h / 2, 52, line);
  ctx.fillStyle = '#ffd400'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const tw = w - 300;
  const t1 = lineName(line);
  let fs = toward ? 72 : 88; do { ctx.font = `900 ${fs}px ${FONT}`; fs -= 2; } while (ctx.measureText(t1).width > tw && fs > 20);
  ctx.fillText(t1, x + 175, y + (toward ? h * 0.34 : h / 2));
  if (toward) {
    const t2 = I18N.msg === 'ko' ? `${toward} 방면` : stFull(toward, line.id);
    ctx.fillStyle = '#ffffff';
    let f2 = 48; do { ctx.font = `700 ${f2}px ${FONT}`; f2 -= 2; } while (textW(ctx, t2) > tw && f2 > 18);
    drawText(ctx, t2, x + 175, y + h * 0.75);
  }
  // 화살표
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ax = x + w - 95, ay = y + h / 2;
  ctx.beginPath(); ctx.moveTo(ax - 40, ay); ctx.lineTo(ax + 40, ay); ctx.moveTo(ax + 12, ay - 28); ctx.lineTo(ax + 42, ay); ctx.lineTo(ax + 12, ay + 28); ctx.stroke();
  ctx.restore();
}

function sceneExit(ctx, d) {
  bgWall(ctx, '#fbf6e8', '#ece4d0');
  // 계단과 바깥 빛
  const g = ctx.createLinearGradient(0, 330, 0, 560);
  g.addColorStop(0, '#cfe8ff'); g.addColorStop(1, '#fff8dc');
  rr(ctx, 330, 330, 360, 250, 10); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  // 나무와 해
  circle(ctx, 620, 380, 26, '#ffd35a', 3);
  ctx.beginPath(); ctx.rect(394, 490, 12, 60); fillStroke(ctx, '#8a6340', 2);
  ctx.fillStyle = '#8cc26b'; ctx.beginPath(); ctx.arc(400, 470, 40, 0, 7); ctx.fill(); ctx.stroke();
  for (let k = 0; k < 9; k++) {
    const y = lerp(580, 860, k / 9);
    const x0 = lerp(330, 240, k / 9), x1 = lerp(690, 780, k / 9);
    poly(ctx, [[x0, y], [x1, y], [x1 + 10, y + 31], [x0 - 10, y + 31]]);
    fillStroke(ctx, k % 2 ? '#d6d0c2' : '#c8c1b1', 2);
  }
  // 난간
  limb(ctx, [[230, 900], [320, 560]], 14, '#9aa1a8');
  limb(ctx, [[790, 900], [700, 560]], 14, '#9aa1a8');
  // 바닥
  poly(ctx, [[0, 700], [240, 700], [210, 900], [0, 900]]); fillStroke(ctx, '#d9d4c7', 0);
  poly(ctx, [[790, 700], [W, 700], [W, 900], [800, 900]]); fillStroke(ctx, '#d9d4c7', 0);
  // 출구 안내 (노란 표지)
  rr(ctx, 760, 330, 400, 120, 12); fillStroke(ctx, '#ffd400', 4);
  ctx.fillStyle = '#222';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = d.exitLabel || M('나가는 곳');
  fitText(ctx, label, 960, 392, 370, 92, '900');
  if (d.home) {
    // 집 그림
    poly(ctx, [[430, 520], [470, 486], [510, 520]]); fillStroke(ctx, '#d9534f', 3);
    rr(ctx, 440, 518, 60, 46, 3); fillStroke(ctx, '#fff3d6', 3);
  }
  drawAttendant(ctx, 150, 880, 0.88, 1);
  drawElder(ctx, 960, 885, 0.84, -1); // 모자가 출구 표지를 가리지 않는 높이
}

// 정류장의 실제 배치 그림. 자료: data/bus/stop-places.json (앞 = 버스가 가는 쪽, 왼 = 그 왼쪽, m)
// 정류장 뒤 높은 곳에서 찻길을 따라 본 모습이다. 멀수록 줄여 그리므로 거리는 대강이고, 앞뒤 차례와 길 어느 쪽인지는 자료 그대로다.
// 확인되지 않은 것(건물, 차로 수, 신호등)은 그리지 않는다.
function sceneStopPlace(ctx, d) {
  const p = d.place, line = d.line, mid = !!p.r;
  const near = a => a.length ? Math.min(...a.map(Math.abs)) : 1e9;
  const marks = [...p.x, ...(p.e || []).map(e => e[1])];
  const s = near(marks.filter(a => a >= 0)) <= near(marks.filter(a => a < 0)) ? 1 : -1; // 가까운 횡단보도·출구가 있는 쪽을 본다
  const HZ = 300, CAM = 6.2, Z0 = 9, F = 800, SIDE = 2.6, u = s > 0 ? 1 : -1, CX = 600 + u * (mid ? 200 : 260); // SIDE: 인도 쪽으로 비켜서 보아 버스 문 쪽이 보이게
  const depth = a => { const v = a * s; return Z0 + (v < 0 ? v * 0.5 : 34 * (1 - Math.exp(-v / 50))); };
  const wide = l => { const v = Math.abs(l); return Math.sign(l) * (v < 4 ? v : 4 + (v - 4) * 0.42); };
  // 뒤를 볼 때는 왼쪽이 화면 오른쪽이 된다
  const P = (z, x, h = 0) => [CX - s * (x + SIDE) * F / z, HZ + (CAM - h) * F / z];
  const at = (a, l, h = 0) => P(depth(a), wide(l), h);
  const quad = (pts, c, lw = 0) => { poly(ctx, pts); fillStroke(ctx, c, lw, '#8d877a'); };
  const ZN = 4.5, ZF = 60, L = wide(p.l), C = 0.4, IS = 3.4; // C: 정류장에서 찻길 가장자리까지, IS: 가운데 승강장 폭
  const R = mid ? -Math.max(IS + 2, wide(p.r)) : 0;
  const strip = (z1, z2, l1, l2, c, lw) => quad([P(z1, l1), P(z2, l1), P(z2, l2), P(z1, l2)], c, lw);

  const g = ctx.createLinearGradient(0, 0, 0, HZ + 90);
  g.addColorStop(0, '#cfe8fb'); g.addColorStop(1, '#f7fbff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#dfe6d6'; ctx.fillRect(0, HZ + 78, W, H);
  strip(ZN, ZF, R - 9, L + 9, '#e4ddcd');                       // 인도
  for (let z = ZN; z < 40; z *= 1.13) for (const [a, b] of [[L, L + 9], mid ? [R - 9, R] : [-9, C]]) { // 보도블록 줄
    ctx.strokeStyle = '#d3cab7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(...P(z, a)); ctx.lineTo(...P(z, b)); ctx.stroke();
  }
  strip(ZN, ZF, C, L, '#8f9499', 4);                            // 찻길
  if (mid) strip(ZN, ZF, R, -IS, '#8f9499', 4);
  if (mid) strip(ZN, ZF, -IS, C, '#f0e6cf', 4);                // 길 가운데 승강장
  // 옆길: 정류장 쪽 인도를 가로지르는 찻길과 횡단보도
  for (let i = 0; i < (p.s || []).length; i += 2) {
    const [a, n] = [p.s[i], p.s[i + 1]], zs = [depth(a), depth(a + n)].sort((x, y) => x - y);
    if (zs[0] < Z0 + 2.5) continue;
    if (zs[1] - zs[0] < 1.2) zs[1] = zs[0] + 1.2;
    strip(zs[0], zs[1], -30, C + 0.1, '#8f9499');
    for (let k = 0; k < 4; k++) strip(lerp(...zs, (k + 0.2) / 4), lerp(...zs, (k + 0.75) / 4), -3.4, -0.6, '#ffffff');
  }
  // 가운데 정류장은 횡단보도가 있는 데서 승강장이 끝난다
  const xs = p.x.map(depth).filter(z => z > Z0 + 2 && z < 40).sort((a, b) => a - b);
  if (mid && xs.length) strip(xs[0] + 2.6, ZF, -IS - 0.1, C + 0.1, '#8f9499');
  // 횡단보도
  xs.forEach(z => {
    const from = mid ? R : C, n = Math.max(6, Math.round((L - from) / 1.05));
    if (mid) strip(z - 0.3, z + 2.9, -IS, C, '#8f9499');
    for (let k = 0; k < n; k++) strip(z, z + 2.6, lerp(from, L, (k + 0.22) / n), lerp(from, L, (k + 0.78) / n), '#ffffff');
  });
  // 멀리는 흐리게
  const fog = ctx.createLinearGradient(0, HZ + 70, 0, HZ + 170);
  fog.addColorStop(0, 'rgba(247,251,255,1)'); fog.addColorStop(1, 'rgba(247,251,255,0)');
  ctx.fillStyle = fog; ctx.fillRect(0, HZ + 40, W, 130);

  // 세워진 것들은 먼 것부터. 겹치면 정류장에 가까운 것만 둔다
  const things = [], boxes = [];
  const put = (a, l, w, h, draw) => {
    const z = depth(a), [x, y] = P(z, wide(l)), k = Math.max(1, Math.min(1.5, 22 / z));
    if (z < Z0 + 1 || z > 40 || x - w * k / 2 < 30 || x + w * k / 2 > W - 30) return;
    const box = [x - w * k / 2, y - h * k, x + w * k / 2, y];
    if (boxes.some(q => q[0] < box[2] && box[0] < q[2] && q[1] < box[3] && box[1] < q[3])) return;
    boxes.push(box); things.push([z, () => draw(x, y, k)]);
  };
  (p.e || []).forEach(([no, a, l]) => put(a, l, 92, 122, (x, y, k) => { // 출구: 지붕 있는 계단 입구와 노란 번호
    rr(ctx, x - 46 * k, y - 62 * k, 92 * k, 62 * k, 5); fillStroke(ctx, '#5c646c', 3);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#b9b4a7' : '#d6d0c2'; ctx.fillRect(x - 36 * k, y - (40 - i * 10) * k, 72 * k, 10 * k); }
    rr(ctx, x - 40 * k, y - 122 * k, 80 * k, 64 * k, 8); fillStroke(ctx, '#ffd400', 4);
    ctx.fillStyle = '#222'; fitText(ctx, no, x, y - 88 * k, 70 * k, 56 * k, '900');
  }));
  (d.others ? p.o || [] : []).forEach(([no, a, l]) => put(a, l, 104, 142, (x, y, k) => { // 여기서 타지 않는 옆 정류장
    limb(ctx, [[x, y], [x, y - 60 * k]], 7, '#7c8389');
    rr(ctx, x - 52 * k, y - 142 * k, 104 * k, 84 * k, 10); fillStroke(ctx, '#d5d8dc', 3); ctx.fillStyle = '#444';
    fitText(ctx, arsText(no), x, y - 122 * k, 94 * k, 28 * k, '900');
    ctx.fillStyle = '#c0392b'; ctx.font = `900 ${46 * k}px ${FONT}`; ctx.fillText('✕', x, y - 82 * k);
  }));
  if (!d.noBus) things.push([Z0 + 0.5, () => busBox(ctx, P, C + 0.35, s > 0 ? Z0 - 0.4 : Z0 + 0.9, 6.2, d, s < 0)]);
  things.sort((a, b) => b[0] - a[0]).forEach(t => t[1]());

  // 정류장 기둥과 이름판. 이름판은 출구·옆 정류장을 가리지 않는 쪽에 둔다
  const [gx, gy] = P(Z0, -0.35), sw = 370, sh = 168, sy = 262, sc = d.walkTo ? '#20262d' : line.color;
  const hidden = x => boxes.filter(q => q[0] < x + sw + 10 && x - 10 < q[2] && q[1] < sy + sh + 10).length;
  const spots = [gx + u * 170 - sw / 2, gx - u * 120 - sw / 2, 40, W - 40 - sw, gx - sw / 2].map(x => Math.max(40, Math.min(W - 40 - sw, x)));
  const sx = spots.reduce((a, b) => (hidden(b) < hidden(a) ? b : a));
  const px = Math.max(sx + 26, Math.min(sx + sw - 26, gx));
  limb(ctx, [[gx, gy], [gx, 470], [px, sy + sh]], 12, '#7c8389');
  rr(ctx, sx, sy, sw, sh, 14); fillStroke(ctx, sc, 5);
  ctx.fillStyle = isLight(sc) ? '#222' : '#fff';
  const rows = d.toward ? [[d.busNo || M('버스'), 62], [d.bound ? M('{x}행', { x: d.toward }) : M('{x} 방면', { x: d.toward }), 76]] : [!d.noBus && [d.busNo || M('버스'), 62], [d.station, d.noBus ? 76 : 50], d.ars && [arsText(d.ars), 40]].filter(Boolean);
  let y = sy + (sh - rows.reduce((a, q) => a + q[1] * 1.04, 0)) / 2;
  rows.forEach(([t, fs]) => { fitText(ctx, t, sx + sw / 2, y + fs * 0.54, sw - 28, fs, '900'); y += fs * 1.04; });
  drawAttendant(ctx, gx + u * 70, 842, 0.56, u);
  drawElder(ctx, gx + u * 212, 846, 0.58, -u);
  mapCredit(ctx);
}
// 비스듬히 본 버스: 앞(또는 뒤)과 문이 있는 오른쪽 옆면. l 은 정류장 쪽 옆면, z 는 가까운 끝
function busBox(ctx, P, l, z, len, d, front) {
  const w = 2.5, h = 3.1, b = 0.35, c = d.line.color, z2 = z + len, side = (t1, t2, h1, h2) => [P(lerp(z, z2, t1), l, h1), P(lerp(z, z2, t2), l, h1), P(lerp(z, z2, t2), l, h2), P(lerp(z, z2, t1), l, h2)];
  const face = (t1, t2, h1, h2) => [P(z, l + w * t1, h1), P(z, l + w * t2, h1), P(z, l + w * t2, h2), P(z, l + w * t1, h2)];
  poly(ctx, [P(z, l, h), P(z2, l, h), P(z2, l + w, h), P(z, l + w, h)]); fillStroke(ctx, shade(c, 0.35), 4);
  poly(ctx, side(0, 1, b, h)); fillStroke(ctx, shade(c, -0.12), 4);
  for (const t of [0.17, 0.78]) { const [x, y] = P(lerp(z, z2, t), l, 0.42), r = 0.46 * 800 / lerp(z, z2, t); ellipse(ctx, x, y, r * 0.45, r, '#333'); }
  for (const [a, e, door] of [[0.05, 0.27], [0.3, 0.42, 1], [0.45, 0.6], [0.63, 0.77], [0.82, 0.95, 1]]) { poly(ctx, side(a, e, door ? 0.5 : 1.5, 2.7)); fillStroke(ctx, door ? '#cfd4da' : '#55606b', 3); }
  poly(ctx, face(0, 1, b, h)); fillStroke(ctx, c, 4);
  poly(ctx, face(0.07, 0.93, 1.55, 2.45)); fillStroke(ctx, '#55606b', 3);
  for (const [t, e] of [[0.04, 0.17], [0.83, 0.96]]) { poly(ctx, face(t, e, 0.45, 0.72)); fillStroke(ctx, front ? '#fff3b0' : '#e53935', 3); } // 앞 등, 뒤 등
  const f = face(0, 1, b, h), x1 = Math.min(f[0][0], f[1][0]), fw = Math.abs(f[1][0] - f[0][0]), yy = hh => P(z, l, hh)[1];
  ctx.fillStyle = isLight(c) ? '#222' : '#fff';
  fitText(ctx, d.busNo || M('버스'), x1 + fw / 2, yy(1.12), fw * 0.9, 74, '900');
  if (d.onBus) { ctx.fillStyle = '#20262d'; poly(ctx, face(0.03, 0.97, 2.5, 3.02)); ctx.fill(); ctx.fillStyle = '#fff'; fitText(ctx, M('{x} 방면', { x: d.onBus }), x1 + fw / 2, yy(2.75), fw * 0.9, 36, '900'); }
}
// 내린 정류장과 목적지(병원·학교 등)의 위치 관계. 위가 북쪽. 자료: data/bus/stop-spots.json
// 목적지는 바깥선만 안다. 들어가는 문을 모르므로 걷는 길은 긋지 않는다
function sceneSpot(ctx, d) {
  const { p: spots, b, x: xing } = d.spot, X0 = 22, X1 = W - 22, Y0 = d.mapTop, Y1 = H - 54, FAR = 230;
  const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  // 보이는 범위: 정류장과 목적지. 아주 넓은 곳(대학교 등)은 정류장에서 230m 까지만
  const lim = v => Math.max(-FAR, Math.min(FAR, v)), all = [[-25, -25], [25, 25], ...spots.flatMap(q => q.ring.map(p => p.map(lim)))];
  const lo = [0, 1].map(i => Math.min(...all.map(p => p[i]))), hi = [0, 1].map(i => Math.max(...all.map(p => p[i])));
  const px = 110, py = 70, k = Math.min(5, (X1 - X0 - px * 2) / (hi[0] - lo[0]), (Y1 - Y0 - py * 2) / (hi[1] - lo[1]));
  const ox = (X0 + X1) / 2 - k * (lo[0] + hi[0]) / 2, oy = (Y0 + Y1) / 2 + k * (lo[1] + hi[1]) / 2, at = ([x, y]) => [ox + x * k, oy - y * k];
  const stroke = (pts, w, c) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); };
  ctx.save();
  ctx.beginPath(); ctx.rect(X0, Y0, X1 - X0, Y1 - Y0); ctx.clip();
  ctx.fillStyle = '#e4ddcd'; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  if (d.place) { // 정류장 앞 찻길 (방향과 폭이 확인된 곳만, 정류장 둘레만)
    const q = d.place, t = q.h * Math.PI / 180, on = (a, l) => at([Math.sin(t) * a - Math.cos(t) * l, Math.cos(t) * a + Math.sin(t) * l]);
    poly(ctx, [on(-45, q.r ? -q.r : 1.5), on(45, q.r ? -q.r : 1.5), on(45, q.l), on(-45, q.l)]); fillStroke(ctx, '#a9aeb3', 0);
  }
  spots.filter(q => q.ring.length > 2).forEach(q => { poly(ctx, q.ring.map(at)); fillStroke(ctx, q.kind === 'h' ? '#ffdcd8' : '#d5e8c8', 6, q.kind === 'h' ? '#d9534f' : '#6f9a5e'); });
  const roads = b.map(a => pairs(a).map(at));
  roads.forEach(q => stroke(q, 20, '#cfc6b2')); roads.forEach(q => stroke(q, 14, '#ffffff'));
  xing.forEach(a => {
    const p = pairs(a).map(at);
    for (let i = 0; i + 1 < p.length; i++) {
      const [m, q] = [p[i], p[i + 1]], len = Math.hypot(q[0] - m[0], q[1] - m[1]); if (len < 10) continue;
      ctx.save(); ctx.translate(...m); ctx.rotate(Math.atan2(q[1] - m[1], q[0] - m[0])); ctx.fillStyle = '#8f9499'; ctx.fillRect(0, -17, len, 34); ctx.fillStyle = '#fff';
      const n = Math.max(2, Math.round(len / 13)), w = len / n; for (let j = 0; j < n; j++) ctx.fillRect(j * w + w * 0.2, -13, w * 0.6, 26);
      ctx.restore();
    }
  });
  // 정류장
  const [sx, sy] = at([0, 0]), boxes = [], hit = (q, m = 6) => boxes.some(o => o[0] < q[2] + m && q[0] < o[2] + m && o[1] < q[3] + m && q[1] < o[3] + m);
  const inside = (p, ring) => ring.reduce((v, a, i) => { const c = ring[(i + 1) % ring.length]; return (a[1] > p[1]) !== (c[1] > p[1]) && p[0] < (c[0] - a[0]) * (p[1] - a[1]) / (c[1] - a[1]) + a[0] ? !v : v; }, false);
  const bw = 200, bh = 84, spotAt = q => { // 목적지 이름을 적을 자리: 바깥선 안에서 보이는 곳의 가운데
    const ring = q.ring.map(at); if (ring.length < 3) return ring[0];
    const pts = []; for (let x = X0 + 40; x < X1 - 30; x += 24) for (let y = Y0 + 40; y < Y1 - 30; y += 24) if (inside([x, y], ring)) pts.push([x, y]);
    if (!pts.length) return [Math.max(X0 + 60, Math.min(X1 - 60, ring[0][0])), Math.max(Y0 + 60, Math.min(Y1 - 60, ring[0][1]))];
    const c = [0, 1].map(i => pts.reduce((v, p) => v + p[i], 0) / pts.length);
    return pts.reduce((v, p) => (Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.hypot(v[0] - c[0], v[1] - c[1]) ? p : v));
  };
  const aim = spotAt(spots[0]), al = Math.hypot(aim[0] - sx, aim[1] - sy) || 1; // 이름판은 목적지 반대쪽에 두어 사이를 비운다
  const bx = Math.max(X0 + bw / 2 + 8, Math.min(X1 - bw / 2 - 8, sx - (aim[0] - sx) / al * 125)), by = Math.max(Y0 + bh / 2 + 8, Math.min(Y1 - bh / 2 - 8, sy - (aim[1] - sy) / al * 78));
  stroke([[bx, by], [sx, sy]], 10, '#7c8389');
  circle(ctx, sx, sy, 17, d.line.color, 5, '#fff'); circle(ctx, sx, sy, 7, '#ffffff', 0);
  rr(ctx, bx - bw / 2, by - bh / 2, bw, bh, 12); fillStroke(ctx, d.line.color, 4);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = isLight(d.line.color) ? '#222' : '#fff';
  fitText(ctx, M('버스 정류장'), bx, by - (d.ars ? 15 : 0), bw - 16, 34, '900');
  if (d.ars) fitText(ctx, arsText(d.ars), bx, by + 22, bw - 16, 30, '900');
  boxes.push([bx - bw / 2, by - bh / 2, bx + bw / 2, by + bh / 2], [sx - 20, sy - 20, sx + 20, sy + 20]);
  // 목적지 이름
  spots.forEach((q, i) => {
    const [cx, cy] = i ? spotAt(q) : aim, point = q.ring.length < 3, h = q.kind === 'h', c = h ? '#d9534f' : '#4f7f3f';
    ctx.font = `900 46px ${FONT}`;
    const w = Math.min(460, textW(ctx, q.name) + (h ? 100 : 44)), ht = 78;
    const cand = [[0, 0], [0, -90], [0, 90], [-120, 0], [120, 0], [0, -150], [0, 150], [-220, 0], [220, 0], [-220, -90], [220, -90], [-220, 90], [220, 90]].map(([u, v]) => {
      const x = Math.max(X0 + w / 2 + 8, Math.min(X1 - w / 2 - 8, cx + u)), y = Math.max(Y0 + ht / 2 + 8, Math.min(Y1 - ht / 2 - 8, cy + (point && !u && !v ? -64 : v)));
      return [x - w / 2, y - ht / 2, x + w / 2, y + ht / 2];
    });
    const box = cand.find(o => !hit(o)); if (!box) return;
    boxes.push(box);
    const [mx, my] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    if (point) { stroke([[cx, cy], [mx, my]], 8, c); circle(ctx, cx, cy, 15, c, 5, '#fff'); }
    rr(ctx, box[0], box[1], w, ht, 14); fillStroke(ctx, '#ffffff', 6, c);
    if (h) { ctx.fillStyle = c; ctx.fillRect(box[0] + 32, my - 21, 14, 42); ctx.fillRect(box[0] + 18, my - 7, 42, 14); }
    ctx.fillStyle = '#222'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; fitText(ctx, q.name, mx + (h ? 28 : 0), my + 2, w - (h ? 84 : 28), 46, '900');
  });
  ctx.restore();
  mapCredit(ctx);
}
// 자료 출처는 이용 조건이라 작게 남긴다
function mapCredit(ctx) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(22, H - 54, W - 44, 32);
  ctx.fillStyle = '#666'; fitText(ctx, M('대강 그린 그림 · 서울시, © OpenStreetMap contributors'), W / 2, H - 37, 1000, 22, '500');
}

function sceneBus(ctx, d) {
  if (d.place && !d.stop) return sceneStopPlace(ctx, d);
  const line = d.line;
  // 하늘, 건물, 도로
  const g = ctx.createLinearGradient(0, 0, 0, 600);
  g.addColorStop(0, '#dff0ff'); g.addColorStop(1, '#f7fbff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const bld = [[0, 360, 160, '#d8d2e8'], [170, 300, 150, '#e6dccb'], [330, 380, 120, '#d5e4d1'], [880, 320, 170, '#e8d7d0'], [1060, 380, 140, '#d6dde8']];
  bld.forEach(([x, y, w, c]) => {
    ctx.beginPath(); ctx.rect(x, y, w, 300); fillStroke(ctx, c, 3);
    ctx.fillStyle = '#fff';
    for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) { ctx.fillRect(x + 18 + q * (w - 30) / 3, y + 24 + r * 60, (w - 60) / 3, 30); }
  });
  ctx.fillStyle = '#8f9499'; ctx.fillRect(0, 620, W, 120);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.setLineDash([50, 40]);
  ctx.beginPath(); ctx.moveTo(0, 690); ctx.lineTo(W, 690); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#d9d4c7'; ctx.fillRect(0, 740, W, 160);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 740); ctx.lineTo(W, 740); ctx.stroke();
  // 버스
  if (!d.noBus) {
  rr(ctx, 40, 430, 640, 260, 30); fillStroke(ctx, line.color, 4);
  rr(ctx, 40, 600, 640, 40, 0); fillStroke(ctx, shade(line.color, -0.25), 0);
  for (let i = 0; i < 5; i++) { rr(ctx, 70 + i * 110, 460, 92, 90, 8); fillStroke(ctx, '#55606b', 3); }
  rr(ctx, 600, 460, 62, 170, 6); fillStroke(ctx, '#cfd4da', 3);
  // 버스 번호판
  rr(ctx, 90, 440, 300, 0, 0);
  circle(ctx, 170, 690, 42, '#333', 4); circle(ctx, 170, 690, 16, '#aaa', 3);
  circle(ctx, 560, 690, 42, '#333', 4); circle(ctx, 560, 690, 16, '#aaa', 3);
  rr(ctx, 180, 560, 330, 0, 0);
  ctx.fillStyle = '#fff';
  fitText(ctx, d.busNo ? d.busNo : M('버스'), 330, 578, 300, 60, '900');
  if (d.onBus) fitText(ctx, M('{x} 방면', { x: d.onBus }), 330, 638, 380, 40, '900');
  }
  // 정류장 표지
  limb(ctx, [[1000, 860], [1000, 420]], 12, '#7c8389');
  if (d.toward) towardSign(ctx, 470, 290, 690, 140, line, d.toward);
  else {
    // 정류장(역으로 걸어갈 때는 역) 이름판
    const sc = d.walkTo ? '#20262d' : line.color;
    rr(ctx, 790, 290, 370, 150, 14); fillStroke(ctx, sc, 4);
    ctx.fillStyle = isLight(sc) ? '#222' : '#fff';
    const no = d.ars && !d.walkTo ? arsText(d.ars) : ''; // 배치 자료가 없는 곳도 정류장 번호는 적는다
    if (d.noBus) { fitText(ctx, d.station, 975, no ? 345 : 367, 340, no ? 70 : 84, '900'); if (no) fitText(ctx, no, 975, 408, 340, 42, '900'); }
    else if (no) { fitText(ctx, d.busNo || M('버스'), 975, 325, 340, 54, '900'); fitText(ctx, d.station, 975, 372, 340, 42, '900'); fitText(ctx, no, 975, 414, 340, 36, '900'); }
    else { fitText(ctx, d.busNo || M('버스'), 975, 338, 340, 70, '900'); fitText(ctx, d.station, 975, 405, 340, 48, '900'); }
  }
  drawAttendant(ctx, 760, 880, 0.82, 1);
  drawElder(ctx, 1080, 885, 0.84, -1);
}

/* ---------- 글자 ---------- */
// runs: [{t:'글자', c:'#색'}] 을 maxW 폭에 맞게 크기와 줄바꿈을 정한다.
// 지하철 출구 → 버스 정류장 약도. 위가 북쪽. 자료: data/bus/exit-maps.json (정류장이 0,0인 m 단위)
// 확인된 것만 그린다: 걷는 길·큰길 횡단보도·출구·정류장 번호. 출구를 나와 오른쪽/왼쪽은 알 수 없어 쓰지 않는다.
function sceneWalk(ctx, d) {
  const m = d.map, X0 = 22, X1 = W - 22, Y0 = d.mapTop, Y1 = H - 54;
  const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const ways = m.e.map(e => ({ no: e[0], pts: pairs(e[1]), cross: e[2].map(pairs) }));
  const all = [[0, 0], ...ways.flatMap(w => w.pts)];
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)];
  const px = 85, pt = 85, pb = 90;
  const k = Math.min(5, (X1 - X0 - px * 2) / Math.max(1, hi[0] - lo[0]), (Y1 - Y0 - pt - pb) / Math.max(1, hi[1] - lo[1]));
  const ox = (X0 + X1) / 2 - k * (lo[0] + hi[0]) / 2, oy = (Y0 + pt + Y1 - pb) / 2 + k * (lo[1] + hi[1]) / 2;
  const at = ([x, y]) => [ox + x * k, oy - y * k];
  const stroke = (pts, w, c, cap = 'round') => {
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke();
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(X0, Y0, X1 - X0, Y1 - Y0); ctx.clip();
  ctx.fillStyle = '#e4ddcd'; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  const roads = m.b.map(b => pairs(b).map(at));
  roads.forEach(r => stroke(r, 22, '#cfc6b2')); roads.forEach(r => stroke(r, 16, '#ffffff'));
  // 정류장 앞 찻길: 방향과 폭이 확인된 곳만, 정류장 둘레만 (멀리는 굽었는지 모른다)
  if (d.place) {
    const q = d.place, t = q.h * Math.PI / 180, on = (a, l) => at([Math.sin(t) * a - Math.cos(t) * l, Math.cos(t) * a + Math.sin(t) * l]);
    const lane = (l1, l2) => { poly(ctx, [on(-28, l1), on(28, l1), on(28, l2), on(-28, l2)]); fillStroke(ctx, '#a9aeb3', 0); };
    lane(1.5, q.l); if (q.r) lane(-q.r, -1.5);
  }
  // 횡단보도: 건너는 자리에만 찻길을 조금 그리고 흰 줄을 넣는다
  const done = new Set();
  ways.forEach(w => w.cross.forEach(c => {
    const p = c.map(at);
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), id = [a, b].map(q => q.map(Math.round).join()).sort().join('|');
      if (len < 12 || done.has(id)) continue;
      done.add(id);
      ctx.save(); ctx.translate(...a); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      ctx.fillStyle = '#8f9499'; ctx.fillRect(0, -34, len, 68);
      ctx.fillStyle = '#ffffff';
      const n = Math.max(2, Math.round(len / 16)), s = len / n;
      for (let q = 0; q < n; q++) ctx.fillRect(q * s + s * 0.2, -26, s * 0.6, 52);
      ctx.restore();
    }
  }));
  // 걷는 길
  ways.forEach(w => stroke(w.pts.map(at), 22, '#ffffff')); ways.forEach(w => stroke(w.pts.map(at), 13, '#e53935'));
  ways.forEach(w => { // 가운데쯤에 화살표
    const p = w.pts.map(at); let best = [0, 0];
    for (let i = 0; i + 1 < p.length; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (l > best[0]) best = [l, i]; }
    if (best[0] < 60) return;
    const [a, b] = m.back ? [p[best[1] + 1], p[best[1]]] : [p[best[1]], p[best[1] + 1]]; // back: 정류장에서 역으로
    ctx.save(); ctx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    poly(ctx, [[-20, -26], [24, 0], [-20, 26]]); fillStroke(ctx, '#e53935', 4, '#fff'); ctx.restore();
  });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // 같은 버스가 서는 다른 정류장
  const [sx, sy] = at([0, 0]);
  const seen = m.others.map(o => [...at(o), o[2]]).filter(([x, y]) => x > X0 + 45 && x < X1 - 45 && y > Y0 + 35 && y < Y1 - 35 && Math.hypot(x - sx, y - sy) > 105
    && ways.every(w => { const e = at(w.pts[0]); return Math.hypot(x - e[0], y - e[1]) > 80; }));
  seen.forEach(([x, y, no]) => {
    rr(ctx, x - 44, y - 36, 88, 72, 10); fillStroke(ctx, '#d5d8dc', 3); ctx.fillStyle = '#444';
    fitText(ctx, arsText(no), x, y - 18, 78, 24, '900');
    ctx.fillStyle = '#c0392b'; ctx.font = `900 40px ${FONT}`; ctx.fillText('✕', x, y + 14);
  });
  // 출구, 타는 정류장
  ways.forEach(w => {
    const [x, y] = at(w.pts[0]);
    // 지붕 있는 계단 입구와 노란 번호 (정류장 그림의 출구와 같은 모양)
    rr(ctx, x - 40, y - 6, 80, 42, 5); fillStroke(ctx, '#5c646c', 3);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i % 2 ? '#b9b4a7' : '#d6d0c2'; ctx.fillRect(x - 32, y + 6 + i * 9, 64, 9); }
    rr(ctx, x - 40, y - 62, 80, 62, 8); fillStroke(ctx, '#ffd400', 5); ctx.fillStyle = '#222'; fitText(ctx, w.no, x, y - 29, 70, 54, '900');
  });
  // 정류장 표지는 걸어오는 쪽 반대편에 두어 길을 가리지 않게 한다
  const back = ways.map(w => { const p = w.pts.map(at); let i = p.length - 2; while (i > 0 && Math.hypot(p[i][0] - sx, p[i][1] - sy) < 25) i--; const q = p[i], l = Math.hypot(sx - q[0], sy - q[1]) || 1; return [(sx - q[0]) / l, (sy - q[1]) / l]; });
  let ux = back.reduce((a, q) => a + q[0], 0), uy = back.reduce((a, q) => a + q[1], 0);
  const ul = Math.hypot(ux, uy); if (ul < 0.3) { ux = 0; uy = 1; } else { ux /= ul; uy /= ul; }
  const bx = Math.max(X0 + 72, Math.min(X1 - 72, sx + ux * 68)), by = Math.max(Y0 + 46, Math.min(Y1 - 46, sy + uy * 44));
  rr(ctx, bx - 66, by - 40, 132, 80, 12); fillStroke(ctx, d.line.color, 4);
  ctx.fillStyle = isLight(d.line.color) ? '#222' : '#fff';
  fitText(ctx, d.busNo, bx, by - 14, 118, 40, '900');
  if (d.ars) fitText(ctx, arsText(d.ars), bx, by + 21, 118, 28, '900');
  ctx.restore();
  mapCredit(ctx);
}
// 서울 정류장 표지에는 22-016처럼 적혀 있다
const arsText = a => (/^\d{5}$/.test(a) ? `${a.slice(0, 2)}-${a.slice(2)}` : String(a));

function layoutRuns(ctx, runs, maxW, maxSize, minSize, maxLines, weight) {
  // 공백에서만 줄을 바꾼다. 색이 다른 조각이라도 공백 없이 붙어 있으면 한 단어로 본다.
  const pieces = [];
  const split = I18N.msg === 'ja' || I18N.msg === 'zh'
    ? /(⟦[^⟧]*⟧[가-힣A-Za-z0-9.\-]*|[\u3040-\u30ff\u3400-\u9fff\u3000-\u303f\uff00-\uffef][)\u3001\u3002\u300d\uff09\uff01\uff1f]*| +)/ : /( +)/;
  runs.forEach(r => r.t.split(split).forEach(p => { if (p) pieces.push({ t: p, c: r.c, sp: /^ +$/.test(p) }); }));
  const words = []; let curW = null;
  pieces.forEach(p => {
    if (p.sp) { words.push({ sp: true, parts: [p] }); curW = null; }
    else if ((I18N.msg === 'ja' || I18N.msg === 'zh') && /^[\u3040-\u30ff\u3400-\u9fff\u3000-\u303f\uff00-\uffef⟦]/.test(p.t)) { words.push({ sp: false, parts: [p] }); curW = null; }
    else { if (!curW) { curW = { sp: false, parts: [] }; words.push(curW); } curW.parts.push(p); }
  });
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const wOf = w => w.parts.reduce((a, p) => a + textW(ctx, p.t), 0);
    const lines = [[]]; let w = 0;
    for (const word of words) {
      const ww = wOf(word);
      if (word.sp) { if (w === 0) continue; }
      else if (w + ww > maxW && w > 0) {
        const last = lines[lines.length - 1];
        while (last.length && /^ +$/.test(last[last.length - 1].t)) last.pop();
        lines.push([]); w = 0;
      }
      lines[lines.length - 1].push(...word.parts); w += ww;
    }
    const widest = Math.max(...lines.map(l => l.reduce((a, x) => a + textW(ctx, x.t), 0)));
    if (lines.length <= maxLines && widest <= maxW) return { size, lines };
  }
  ctx.font = `${weight} ${minSize}px ${FONT}`;
  return { size: minSize, lines: [pieces.map(p => ({ t: p.t, c: p.c }))] };
}
function drawRunsLines(ctx, layout, x, y, weight) {
  const lh = layout.size * 1.22;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `${weight} ${layout.size}px ${FONT}`;
  layout.lines.forEach((line, i) => {
    let cx = x; const by = y + layout.size * 0.9 + i * lh;
    // 흰 테두리 먼저
    line.forEach(word => {
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(10, layout.size * 0.22);
      drawText(ctx, word.t, cx, by, true); cx += textW(ctx, word.t);
    });
    cx = x;
    line.forEach(word => { ctx.fillStyle = word.c || '#1b1b1b'; drawText(ctx, word.t, cx, by); cx += textW(ctx, word.t); });
  });
  return layout.lines.length * lh;
}


function drawPanel(canvas, p) {
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  const numW = 96;
  // 1) 글자 배치를 먼저 계산해 글자가 끝나는 높이를 안다
  const fl = I18N.msg !== 'ko'; // 외국어는 글이 길어 줄을 더 쓴다
  const headW = W - 70 - 60 - numW;
  // 한국어는 12글자 이내라 한 줄에 크게. 나눈 긴 이름과 외국어는 줄을 더 쓴다
  const c = p.c || '#1b1b1b', runs = p.head.map((t, i) => ({ t: (i ? ' ' : '') + t, c }));
  const wide = () => { ctx.font = `900 ${head.size}px ${FONT}`; return head.lines.some(l => l.reduce((a, x) => a + textW(ctx, x.t), 0) > headW); };
  let head = null;
  if (fl) {
    head = layoutRuns(ctx, runs, headW, 100, 64, 1, '900');
    if (wide()) head = layoutRuns(ctx, runs, headW, 84, 52, 2, '900');
    if (wide()) head = layoutRuns(ctx, runs, headW, 70, 40, 3, '900');
  } else { // 줄은 나눈 그대로
    let size = p.head.length > 1 ? 100 : 128;
    const w = () => { ctx.font = `900 ${size}px ${FONT}`; return Math.max(...p.head.map(t => textW(ctx, t))); };
    while (w() > headW && size > 50) size -= 2;
    head = { size, lines: p.head.map(t => [{ t, c }]) };
  }
  const top = 46;
  const headH = Math.max(head.lines.length * head.size * 1.18, 84) + 6;
  const textBottom = top + headH;
  // 글자가 길면 그림을 그만큼 아래로 내린다 (최대 130px)
  const shift = Math.min(150, Math.max(0, textBottom - 250));

  ctx.save();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  rr(ctx, 16, 16, W - 32, H - 32, 46); ctx.clip();
  ctx.fillStyle = '#f6f2ea'; ctx.fillRect(0, 0, W, H);
  const scenes = { platform: sceneTrainPlatform, transfer: sceneTransfer, exit: sceneExit, bus: sceneBus, walk: sceneWalk, spot: sceneSpot };
  const flat = p.scene === 'walk' || p.scene === 'spot';
  if (flat) p.mapTop = textBottom + 14;
  ctx.save(); ctx.translate(0, flat ? 0 : shift);
  (scenes[p.scene] || sceneTrainPlatform)(ctx, p);
  ctx.restore();
  // 글자 영역을 밝게
  const gh = p.scene === 'bus' && p.place && !p.stop ? textBottom + 24 : Math.max(340, textBottom + 30); // 정류장 배치 그림은 이름판이 흐려지지 않게 글자까지만
  const g = ctx.createLinearGradient(0, 0, 0, gh);
  g.addColorStop(0, 'rgba(255,255,255,0.94)'); g.addColorStop(0.8, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  if (flat) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, p.mapTop); } // 약도는 글자에 가리지 않게 아래에 따로
  else { ctx.fillStyle = g; ctx.fillRect(0, 0, W, gh); }
  // 번호
  circle(ctx, 98, top + 48, 44, '#ffffff', 6);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 60px ${FONT}`;
  ctx.fillStyle = '#1b1b1b'; ctx.fillText(String(p.num), 98, top + 52);
  drawRunsLines(ctx, head, 60 + numW + 6, top - 4, '900');
  ctx.restore();
  rr(ctx, 16, 16, W - 32, H - 32, 46); ctx.lineWidth = 10; ctx.strokeStyle = '#1b1b1b'; ctx.stroke();
}

// 여러 컷을 세로 한 장(웹툰처럼)으로 잇는다. sections: [{title, color, canvases:[]}]
function composeVertical(sections, width = 900) {
  // 컷이 많으면 휴대폰이 만들 수 있는 그림 크기(높이 16000, 넓이 1600만 화소)를 넘지 않게 폭을 줄인다
  const cuts = sections.reduce((a, s) => a + s.canvases.length, 0);
  while (width > 400 && ((h => h > 16000 || h * width > 16e6)(94 + sections.length * 130 + cuts * (width * H / W + 24)))) width -= 20;
  const scale = width / W, ph = Math.round(H * scale), headH = 130, gap = 24, pad = 24;
  let total = pad;
  const headOf = s => (s.title ? headH : 0); // 제목이 없으면 바로 첫 컷부터
  sections.forEach(s => { total += headOf(s) + s.canvases.length * (ph + gap); });
  total += 70;
  const c = document.createElement('canvas');
  c.width = width; c.height = total;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, total);
  let y = pad;
  sections.forEach(s => {
    if (s.title) {
    rr(ctx, 20, y + 10, width - 40, headH - 30, 50); fillStroke(ctx, s.color, 0);
    ctx.fillStyle = '#fff';
    fitText(ctx, s.title, width / 2, y + 10 + (headH - 30) / 2 + 2, width - 80, 54, '900');
    }
    y += headOf(s);
    s.canvases.forEach(cv => { ctx.drawImage(cv, 0, y, width, ph); y += ph + gap; });
  });
  ctx.fillStyle = '#888';
  fitText(ctx, M('환승 만화 도우미'), width / 2, total - 38, width - 40, 26, '700');
  return c;
}
