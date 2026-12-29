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
const BUS_LANE = '#a8675d', BUS_LINE = '#2f7bff';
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
  // 중앙선(노란 두 줄)과 차선(흰 점선): 길로 알아보게 하는 표시이고 차로 수는 실제와 다를 수 있다
  const dashes = l => { for (let z = ZN; z < 34; z *= 1.2) strip(z, z * 1.1, l - 0.07, l + 0.07, '#ffffff'); };
  const centre = l => [-0.14, 0.14].forEach(v => strip(ZN, 40, l + v - 0.06, l + v + 0.06, '#ffc400'));
  const lanesOf = (l1, l2) => { const n = Math.max(1, Math.round(Math.abs(l2 - l1) / 2.6)); for (let i = 1; i < n; i++) dashes(lerp(l1, l2, i / n)); };
  if (mid) { // 버스전용차로: 붉은 바닥과 파란 두 줄
    const c = Math.min(C + 3.4, (C + L) / 2); strip(ZN, ZF, C + 0.02, c, BUS_LANE); [0.2, 0.48].forEach(v => strip(ZN, 40, C + v - 0.07, C + v + 0.07, BUS_LINE)); centre(c); lanesOf(c, L); lanesOf(-IS, R); }
  else if (p.l >= 9) { centre((C + L) / 2); }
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
  const rows = d.toward ? [[d.busNo || M('버스'), 62], [d.bound ? M('{x}행', { x: d.toward }) : M('{x} 방면', { x: d.toward }), 76]] : [!d.noBus && [d.busNo || M('버스'), 62], [d.station, d.noBus ? 76 : 50]].filter(Boolean);
  let y = sy + (sh - rows.reduce((a, q) => a + q[1] * 1.04, 0)) / 2;
  rows.forEach(([t, fs]) => { fitText(ctx, t, sx + sw / 2, y + fs * 0.54, sw - 28, fs, '900'); y += fs * 1.04; });
  drawAttendant(ctx, gx + u * 70, 842, 0.56, u);
  drawElder(ctx, gx + u * 212, 846, 0.58, -u);
  mapCredit(ctx, d.shift);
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
// 걷는 길 약도: 역 출구 ↔ 버스 정류장, 버스 정류장 ↔ 목적지(병원 등) 입구. 자료: data/bus/exit-maps.json, stop-spots.json (정류장이 0,0인 [동, 북] m)
// 필요한 길만 크게, 글자는 두세 개만 (사용자 요청 12-27). 정류장 앞 찻길이 가로로 눕게 돌려 그린다 — 위가 북쪽이 아니다.
// 확인된 것만 그린다: 걷는 길, 횡단보도, 찻길의 방향, 길 가운데 승강장, 목적지 바깥선 (찻길 폭과 차로 수는 알아보기 위한 표시). 건물·신호등은 자료가 없어 그리지 않는다.
const flatPairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
function sceneWalk(ctx, d) {
  const m = d.map;
  sceneRoute(ctx, d, { ways: m.e.map(e => ({ no: e[0], pts: flatPairs(e[1]).reverse(), cross: e[2].map(flatPairs) })), mid: !!m.i, away: !!m.back });
}
function sceneSpot(ctx, d) {
  const s = d.spot, first = s.p[0];
  if (s.w) return sceneRoute(ctx, d, { ways: [{ pts: flatPairs(s.w[0]), cross: s.w[1].map(flatPairs) }], goal: first, mid: s.r === 'm', away: !d.board });
  // 걷는 길을 모르는 곳은 어느 쪽인지만: 맨 위 한 줄은 자료로 확인된 곳만 (tools/build_stop_spots.py 규칙 4)
  const words = d.board
    ? { m: '도로 한가운데 정류장이에요', a: '{x} 맞은편 정류장이에요', x: '횡단보도 건너 정류장이에요', f: '{x} 바로 앞 정류장이에요', s: '{x} 쪽 정류장이에요' }
    : { m: '횡단보도 건너면 {x}', a: '길 건너편에 {x}', x: '횡단보도 건너면 {x}', f: '내리면 바로 앞에 {x}', s: '내린 쪽에 {x}' };
  sceneRoute(ctx, d, { ways: [], xing: (s.x || []).map(flatPairs), goal: first, mid: s.r === 'm', away: !d.board, note: s.r && M(words[s.r], { x: first.name }) });
}
// 길 가운데 정류장의 찻길 그림 크기 (px): 승강장 반 폭 isle, 타는 버스의 전용차로 bus, 길 양 끝 road. side: 버스가 서는 쪽 (모르면 0)
// 승강장에서 버스가 서는 쪽으로: 타는 버스의 차로, 가운데선, 반대쪽 버스차로 opp, 반대쪽 차로 둘. 다른 쪽은 같은 방향 차로 둘.
function medianView(room, side, real, goal) {
  // 승강장은 '타는 곳' 글자가 들어가게 늘 같은 높이, 타는 버스의 차로는 버스가 보이게 72 이상, 나머지는 남는 만큼
  const isle = 48, rest = room - (goal && room > 580 ? 205 : 180) - isle * 2, bus = Math.max(72, Math.min(88, rest * 0.27)), z = Math.max(0.35, Math.min(1, (rest - bus) / 284)), opp = 60 * z, lane = 56 * z, half = s => isle + (s === side ? bus + opp + lane * 2 : side ? lane * 2 : lane * 3);
  const road = [-half(-1), half(1)], along = x => Math.sign(x) * 30 * Math.pow(Math.abs(x) / 30, 0.6);
  const beyond = (d, area) => 23 + (goal ? 70 : 40) * z * (1 - Math.exp(-d / 25)) + (area ? Math.max(0, d - 60) * 4 : 0); // area: 목적지 바깥선은 그림 밖까지
  const across = (y, area) => {
    const s = y < 0 ? 0 : 1, e = Math.abs(real[s]), a = Math.abs(y);
    return (s ? 1 : -1) * (a <= e ? a / e * Math.abs(road[s]) : Math.abs(road[s]) + beyond(a - e, area));
  };
  return { isle, bus, opp, lane, road, along, warp: ([x, y], area) => [along(x), across(y, area)] };
}
function sceneRoute(ctx, d, { ways, xing = [], goal, mid, away, note }) {
  const X0 = 22, X1 = W - 22, Y0 = d.mapTop + (note ? 92 : 0), Y1 = H - 54, q = d.place, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const seams = c => c.slice(1).map((p, i) => [c[i], p]).filter(s => dist(...s) > 5);
  const cross = [...ways.flatMap(w => w.cross), ...xing].flatMap(seams);
  // 찻길 방향: 정류장 자료, 없으면 길에서 처음 건너는 횡단보도와 직각
  const lead = ways[0] && ways[0].cross.length ? seams(ways[0].cross[ways[0].cross.length - 1]) : [];
  const zeb = mid && lead.length ? lead.reduce((a, b) => (dist([0, 0], b[1]) + dist([0, 0], b[0]) > dist([0, 0], a[1]) + dist([0, 0], a[0]) ? b : a)) : lead[0]; // 승강장 위 선이 아니라 먼저 건너는 쪽
  let ux, uy;
  const far = ways.length ? ways[0].pts[ways[0].pts.length - 1] : goal.ring.reduce((a, p) => (dist(p, [0, 0]) < dist(a, [0, 0]) ? p : a));
  if (q) [ux, uy] = [Math.sin(q.h * Math.PI / 180), Math.cos(q.h * Math.PI / 180)];
  else { const v = zeb ? [zeb[1][1] - zeb[0][1], zeb[0][0] - zeb[1][0]] : far, n = Math.hypot(...v) || 1; [ux, uy] = [v[0] / n, v[1] / n]; }
  // 끝이 정류장과 나란하면 목적지 자리의 가운데로 가린다
  const lift = p => -p[0] * uy + p[1] * ux, side0 = Math.abs(lift(far)) < 6 && goal ? lift(goal.ring.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0])) : lift(far);
  // 길에서 첫 횡단보도를 다 건넌 점의 차례 (승강장 위의 선은 몇 m 어긋나 길가에 걸리기도 하므로 횡단보도로 찾는다)
  const landed = w => {
    const on = w.pts.map(p => w.cross.findIndex(c => c.some(v => dist(v, p) < 2))), i = on.findIndex((c, j) => j && c >= 0 && c === on[j - 1]);
    if (i < 0) return 0;
    let j = i; while (on[j + 1] === on[i]) j++;
    return j;
  };
  // 가운데 정류장은 건너간 쪽이 위: 건넌 뒤 처음 길가에 닿는 점(또 건너면 끝점), 모르면 횡단보도의 먼 끝
  const kerbs = mid && ways.length ? ways[0].pts.map(lift).filter((v, i) => i >= landed(ways[0]) && (v >= (q ? 0.75 * q.l : 8) || v <= (q ? -0.75 * (q.r || 8) : -8))) : [];
  const kerb = kerbs[ways.length && ways[0].cross.length > 1 ? kerbs.length - 1 : 0];
  const out = kerb || (mid && zeb ? lift(dist(zeb[0], [0, 0]) > dist(zeb[1], [0, 0]) ? zeb[0] : zeb[1]) : 0);
  const up = (Math.abs(out) > 5 ? out : side0) < 0 ? -1 : 1; // 출구·목적지가 위로 오게
  const loc = p => [up * (p[0] * ux + p[1] * uy), up * (-p[0] * uy + p[1] * ux)]; // [찻길을 따라, 위로]
  const crossL = cross.map(s => s.map(loc)), over = s => Math.abs(s[1][1] - s[0][1]) > 1.6 * Math.abs(s[1][0] - s[0][0]); // 찻길을 건너는 선인가
  // 찻길과 횡단보도 자리
  let road = null, bars = [], half = 0; // half: 찻길 폭을 한쪽만 아는 곳
  if (q) {
    road = up > 0 ? [q.r ? -q.r : 1.5, q.l] : [-q.l, q.r || -1.5];
    bars = q.x.map(a => a * up);
    if (q.half) half = -up * q.half; // 폭을 모르는 쪽은 흐리게
  }
  const used = crossL.filter(over);
  if (q) bars = bars.map(a => { const c = used.map(s => (s[0][0] + s[1][0]) / 2).filter(v => Math.abs(v - a) < 14); return c.length ? c.reduce((x, y) => x + y) / c.length : a; });
  else if (mid && zeb) {
    const z = zeb.map(loc), l = z.map(p => p[1]).sort((a, b) => a - b);
    // 승강장 건너편은 폭을 모르므로 조금만 그리고 흐린다
    if (over(z)) { half = Math.abs(l[0]) > Math.abs(l[1]) ? -1 : 1; road = half > 0 ? [-15, Math.max(l[1], 8)] : [Math.min(l[0], -8), 15]; bars = [(z[0][0] + z[1][0]) / 2]; }
  }
  const loose = (mid && road && !ways.length ? [] : crossL).filter(s => !(road && (bars.some(a => Math.abs((s[0][0] + s[1][0]) / 2 - a) < 14) && over(s) && Math.min(s[0][1], s[1][1]) < road[1] && Math.max(s[0][1], s[1][1]) > road[0]
    || mid && !over(s) && Math.abs(s[0][1]) < 9 && Math.abs(s[1][1]) < 9)));
  const isle = mid && road ? [-3.2, 3.2] : null;
  // 길 가운데 승강장 위에서는 승강장 한가운데로 걷는 것으로 그린다 (자료의 선은 몇 m 어긋나 있다)
  const onRoad = p => isle && Math.abs(p[1]) < 9 && Math.abs(p[1]) < Math.min(-road[0], road[1]) - 1;
  // 찻길 안쪽으로 몇 m 들어간 점은 길가로 옮긴다: 길가 정류장이면 앞 찻길을 건너기 전은 정류장 쪽, 건넌 뒤는 건너편 (횡단보도 말고는 찻길 위를 걷지 않게)
  const zebra = (a, b) => road && over([a, b]) && Math.abs(b[1] - a[1]) >= 6 && bars.some(x => Math.abs(x - (a[0] + b[0]) / 2) < 14);
  const curb = p => {
    if (!road || half) return p;
    const at1 = p.findIndex((v, i) => i + 1 < p.length && zebra(v, p[i + 1])), [e0, e1] = [road[0] - 0.5, road[1] + 0.5], [mine, yon] = Math.abs(e0) < Math.abs(e1) ? [e0, e1] : [e1, e0];
    return p.map((v, i) => (v[1] <= road[0] || v[1] >= road[1] || Math.abs(v[0]) > 60 || !i || isle && !v[1] ? v : [v[0], isle ? (v[1] - road[0] < road[1] - v[1] ? e0 : e1) : at1 < 0 || i <= at1 ? mine : yon]));
  };
  const lines = ways.map(w => { const p = w.pts.map(loc); p[0] = [0, 0]; return { ...w, p: curb(p.map(v => (onRoad(v) ? [v[0], 0] : v))) }; });
  if (road) lines.forEach(w => { // 횡단보도를 건너는 선은 줄무늬 가운데로
    for (let i = 0; i + 1 < w.p.length; i++) { const s = [w.p[i], w.p[i + 1]]; if (!over(s) || Math.abs(s[1][1] - s[0][1]) < 6) continue; const a = bars.find(b => Math.abs(b - (s[0][0] + s[1][0]) / 2) < 14); if (a !== undefined) { w.p[i] = i ? [a, s[0][1]] : s[0]; w.p[i + 1] = i + 2 < w.p.length ? [a, s[1][1]] : s[1]; if (!i) w.p.splice(1, 0, [a, 0]), i++; } }
  });
  const ring = goal ? goal.ring.map(loc) : [];
  // 길 가운데 정류장: 승강장 양쪽 찻길을 길 양 끝까지 늘 같은 크기로 그린다 (사용자 요청 12-27 "4차선 도로로 표현", "차선이 많아야"). 차로 수는 실제와 다를 수 있다.
  // 찻길은 정해진 크기로 펴고 그 밖의 거리는 줄인다. 앞뒤 차례와 길 어느 쪽인지는 자료 그대로다. 세로 단위는 px, 가로는 줄인 거리.
  const wide = isle ? medianView(Y1 - Y0, q ? up : 0, road, goal) : null;
  if (wide) {
    lines.forEach(w => {
      const side = v => (v[1] >= 0.75 * road[1] ? 1 : v[1] <= 0.75 * road[0] ? -1 : 0), raw = w.pts.map(loc), from = landed(w);
      let n = raw.findIndex((v, i) => i >= from && side(v));
      if (n < 0) n = from || raw.length - 1;
      // 승강장을 따라 횡단보도까지, 횡단보도로 길가까지. 그 자리에 횡단보도가 없으면 확인된 길을 따라 옮기거나 더한다
      const first = side(raw[n]) || Math.sign(raw[n][1]) || 1, edge = s => (s > 0 ? road[1] : road[0]) + s * 0.5;
      const barAt = x => {
        const i = bars.reduce((a, b, j) => (a < 0 || Math.abs(b - x) < Math.abs(bars[a] - x) ? j : a), -1), gap = i < 0 ? 1e9 : Math.abs(bars[i] - x);
        if (gap >= 30) return bars[bars.push(x) - 1];
        if (gap >= 14) bars[i] = x;
        return bars[i];
      };
      const x = barAt(raw[n][0]);
      let s = first;
      const rest = raw.slice(n).flatMap((v, i) => { // 길이 굽어 자료의 점이 찻길에 걸리면 걷는 쪽 길가로 옮긴다
        const past = v[1] >= road[1] ? 1 : v[1] <= road[0] ? -1 : 0, p = past === s ? v : [v[0], edge(s)];
        if (past !== -s || w.cross.length < 2) return !i && Math.abs(v[0] - x) < 14 ? [] : [p];
        const a = Math.abs(v[0] - x) < 30 ? bars[bars.push(v[0]) - 1] : barAt(v[0]); // 큰길을 또 건넌다
        s = past;
        return [[a, edge(-s)], [a, edge(s)], v];
      });
      w.p = [[0, 0], [x, 0], [x, edge(first)], ...rest].map(p => wide.warp(p));
    });
    ring.forEach((p, i) => { ring[i] = wide.warp(p, true); });
    bars = bars.map(a => wide.along(a)); road = wide.road; half = 0;
  }
  // 보이는 범위: 길과 정류장, 목적지 쪽으로 조금
  const end = lines.length ? lines[0].p[lines[0].p.length - 1] : loc(far);
  const box = [[-9, -5], [9, 5], ...lines.flatMap(w => w.p), ...(wide && !lines.length ? [] : [end]), ...(goal ? [[end[0], end[1] + (road && lines.length ? 1 : 14)]] : [])];
  if (road && (isle || lines.some(w => w.cross.length))) box.push([0, Math.max(road[0], -24)], [0, Math.min(road[1], 24)]);
  if (isle) { const near = bars.reduce((a, b) => (a === null || Math.abs(b) < Math.abs(a) ? b : a), null); box.push([near !== null && near > 0 ? -30 : 30, 0], [near !== null && near > 0 ? near + 8 : -9, 0]); } // 승강장이 보이게
  else if (road && q) box.push([0, up * 11]); // 버스가 설 자리
  const lo = [0, 1].map(i => Math.min(...box.map(p => p[i]))), hi = [0, 1].map(i => Math.max(...box.map(p => p[i])));
  const px = 120, pt = goal ? 172 : 130, pb = road && !wide && road[1] > 3 ? 150 : 60; // 길가 정류장이 찻길 아래면 글자 자리를 둔다
  let k = Math.min(wide ? 14 : 20, (X1 - X0 - px * 2) / (hi[0] - lo[0]), wide ? 14 : (Y1 - Y0 - pt - pb) / (hi[1] - lo[1]));
  const ky = wide ? 1 : Math.min(Math.max(k, 12), 2.4 * k, (Y1 - Y0 - pt - pb) / (hi[1] - lo[1])); // 옆으로 긴 길은 위아래를 늘려 찻길과 횡단보도가 크게 보이게
  // 길 가운데 정류장: 글자는 승강장 위, 정류장 점에서 걷는 길 반대쪽에 (사용자 요청 12-27 "글자가 정류장에 있도록")
  const word = d.word || M(away ? '내린 곳' : '타는 곳');
  ctx.font = `900 66px ${FONT}`;
  const wordW = Math.min(420, textW(ctx, word) + 40), walkTo = wide ? (lines.length ? lines[0].p[1][0] : bars.reduce((a, b) => (a === null || Math.abs(b) < Math.abs(a) ? b : a), null)) : 0;
  const wordSide = walkTo > 0 ? -1 : 1;
  let ox = (X0 + X1) / 2 - k * (lo[0] + hi[0]) / 2;
  if (wide) {
    const need = s => Math.max(px + k * (s < 0 ? -lo[0] : hi[0]), s === wordSide ? wordW + 60 : 0);
    while (k > 1 && need(-1) + need(1) > X1 - X0) k *= 0.97;
    ox = X0 + need(-1) + Math.max(0, X1 - X0 - need(-1) - need(1)) / 2;
    // 걷지 않는 횡단보도가 글자 자리에 걸리면 뺀다
    bars = bars.filter(b => b * wordSide < 0 || b * k * wordSide > wordW + 80 || lines.some(w => w.p.some(p => Math.abs(p[0] - b) < 0.5)));
  }
  const oy = wide ? Y1 - 34 + road[0] : (Y0 + pt + Y1 - pb) / 2 + ky * (lo[1] + hi[1]) / 2, at = ([x, y]) => [ox + x * k, oy - y * ky];
  const stroke = (pts, w, c) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); };
  const band = (a1, a2, l1, l2, c) => { const [x1, y1] = at([a1, l1]), [x2, y2] = at([a2, l2]); ctx.fillStyle = c; ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); };
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (note) { ctx.fillStyle = '#fff3c4'; ctx.fillRect(X0, d.mapTop, X1 - X0, 92); ctx.fillStyle = '#b3261e'; fitText(ctx, note, W / 2, d.mapTop + 48, X1 - X0 - 40, 68, '900'); }
  ctx.beginPath(); ctx.rect(X0, Y0, X1 - X0, Y1 - Y0); ctx.clip();
  ctx.fillStyle = '#efe8d8'; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  if (ring.length > 2) { poly(ctx, ring.map(at)); fillStroke(ctx, goal.kind === 'h' ? '#ffd3cd' : '#cfe6bf', 8, goal.kind === 'h' ? '#d9534f' : '#6f9a5e'); }
  // 정류장 앞 찻길. 멀리는 굽었는지 모르므로 양 끝을 흐리게
  const zw = Math.max(3.4, 34 / k), busy = []; // zw: 횡단보도 폭의 반
  const isleH = wide ? wide.isle : Math.max(2.6, 32 / ky);
  let a1 = 0, a2 = 0, busLane = 200;
  const side = isle && q ? up : 0, lanes = []; // side: 버스가 서는 쪽(가는 쪽의 왼쪽). lanes: 자동차가 놓일 차로 [가운데, 정류장의 위 1·아래 -1]
  if (road) {
    a1 = Math.min(-45, ...bars.filter(a => a > -90).map(a => a - 20)); a2 = Math.max(45, ...bars.filter(a => a < 90).map(a => a + 20));
    // 길로 보이게 그림 끝까지 늘인다. 걷는 길이 그 자리를 지나면(길이 굽은 것) 늘이지 않는다
    const free = s => !lines.some(w => w.p.some(p => p[0] * s > 45 && p[1] > road[0] - 3 && p[1] < road[1] + 3));
    if (free(-1)) a1 = Math.max(-150, Math.min(a1, (X0 - ox) / k)); if (free(1)) a2 = Math.min(150, Math.max(a2, (X1 - ox) / k));
    if (wide) { a1 = (X0 - ox) / k - 14; a2 = (X1 - ox) / k + 14; } // 그림 끝까지
    const seen = bars.filter(a => a > a1 && a < a2); const [xa] = at([a1, 0]), [xb] = at([a2, 0]);
    const fade = c => { const g = ctx.createLinearGradient(xa, 0, xb, 0), e = 12 / (a2 - a1); g.addColorStop(0, c + '00'); g.addColorStop(e, c); g.addColorStop(1 - e, c); g.addColorStop(1, c + '00'); return g; };
    band(a1, a2, road[0] - 14 / ky, road[1] + 14 / ky, fade('#b9b1a0')); band(a1, a2, road[0], road[1], fade('#7f868c'));
    // 중앙선(노란 두 줄)과 차선(흰 점선). 길로 알아보게 하는 표시이고 차로 수는 실제와 다를 수 있다. 횡단보도에서는 끊는다
    const gaps = seen.map(a => [at([a - zw, 0])[0] - 16, at([a + zw, 0])[0] + 16]);
    const line = (l, c, w, dash) => { const y = at([0, l])[1]; for (let x = xa; x < xb; x += dash ? 62 : 6) { const e = Math.min(xb, x + (dash ? 36 : 6)); if (!gaps.some(g => g[0] < e && x < g[1])) { ctx.fillStyle = fade(c); ctx.fillRect(x, y - w / 2, e - x, w); } } };
    const mid2 = l => [-7, 7].forEach(v => line(l + v / ky, '#ffc400', 7));
    if (isle) for (const s of [1, -1]) {
      const edge = s > 0 ? road[1] : road[0], own = s === side, bus = isleH + wide.bus, inner = own ? bus + wide.opp : isleH;
      if (own) { // 버스전용차로: 붉은 바닥과 파란 두 줄 (서울시 중앙버스전용차로의 실제 색). 가운데선 너머에 반대쪽 버스차로
        band(a1, a2, s * isleH, s * inner, fade(BUS_LANE)); [7, 17, inner - isleH - 5, inner - isleH + 5].forEach(v => line(s * (isleH + v), BUS_LINE, 6));
        mid2(s * bus); }
      const n = Math.round((Math.abs(edge) - inner) / wide.lane);
      for (let i = 0; i < n; i++) { if (i) line(s * (inner + wide.lane * i), '#ffffff', 5, true); lanes.push([s * (inner + wide.lane * (i + 0.5)), s]); }
    } else if (road[1] - road[0] >= 9) { const m = (road[0] + road[1]) / 2; mid2(m); busLane = (road[1] - road[0]) / 2 * ky; for (const e of road) { const n = Math.max(1, Math.floor(Math.abs(e - m) * ky / 100)); for (let i = 1; i < n; i++) line(m + (e - m) * i / n, '#ffffff', 6, true); } }
    if (isle) { // 승강장: 횡단보도에서 끝난다
      const left = Math.max(a1 + 12, ...seen.filter(a => a < 0).map(a => a + zw)), right = Math.min(a2 - 12, ...seen.filter(a => a >= 0).map(a => a - zw));
      const w = Math.min(left, -4), e = Math.max(right, 4);
      band(w, e, -isleH - 5 / ky, isleH + 5 / ky, '#5b6167'); band(w, e, -isleH, isleH, '#ffe9a8');
    }
    seen.forEach(a => {
      const [l1, l2] = road, n = Math.max(3, Math.round((l2 - l1) * ky / 36)), h = (l2 - l1) / n;
      for (let i = 0; i < n; i++) band(a - zw, a + zw, l1 + (i + 0.2) * h, l1 + (i + 0.72) * h, '#ffffff');
      const [x1, y1] = at([a - zw, road[1]]), [x2, y2] = at([a + zw, road[0]]); busy.push([x1, y1, x2, y2]);
    });
  }
  // 그 밖의 횡단보도: 건너는 자리에만 찻길을 조금 그린다
  const done = [], patch = []; // patch: 조금 그린 찻길의 자리
  ctx.save();
  if (wide) { ctx.beginPath(); ctx.rect(X0, Y0, X1 - X0, at([0, road[1]])[1] - 14 - Y0); ctx.clip(); } // 큰길 그림을 덮지 않게
  loose.forEach(s => {
    const [a, b] = s.map(p => at(wide ? wide.warp(p) : p)), len = dist(a, b);
    if (len < 24 || done.some(o => Math.min(dist(o[0], a) + dist(o[1], b), dist(o[0], b) + dist(o[1], a)) < 30)) return;
    done.push([a, b]);
    const nx = -(b[1] - a[1]) / len * 100, ny = (b[0] - a[0]) / len * 100, xs = [a[0] + nx, a[0] - nx, b[0] + nx, b[0] - nx], ys = [a[1] + ny, a[1] - ny, b[1] + ny, b[1] - ny];
    patch.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
    ctx.save(); ctx.translate(...a); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    const g = ctx.createLinearGradient(0, -130, 0, 130); g.addColorStop(0, '#7f868c00'); g.addColorStop(0.25, '#7f868c'); g.addColorStop(0.75, '#7f868c'); g.addColorStop(1, '#7f868c00');
    ctx.fillStyle = g; ctx.fillRect(0, -130, len, 260); ctx.fillStyle = '#ffffff';
    const n = Math.max(3, Math.round(len / 30)), w = len / n; for (let i = 0; i < n; i++) ctx.fillRect((i + 0.2) * w, -38, w * 0.55, 76);
    ctx.restore();
  });
  ctx.restore();
  // 걷는 길과 가는 쪽 화살표
  const way = lines.map(w => (away ? w.p : [...w.p].reverse()).map(at));
  way.forEach(p => stroke(p, 34, '#ffffff')); way.forEach(p => stroke(p, 20, '#e53935'));
  const trail = p => p.slice(1).reduce((a, b, i) => a + dist(p[i], b), 0);
  way.forEach(p => {
    const parts = p.slice(1).map((b, i) => [p[i], b]).filter(s => dist(...s) > 150), last = p[p.length - 1], prev = [...p].reverse().find(v => dist(v, last) > 30) || p[0];
    const tip = (x, y, a, z) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); poly(ctx, [[-24 * z, -34 * z], [30 * z, 0], [-24 * z, 34 * z]]); fillStroke(ctx, '#e53935', 6, '#fff'); ctx.restore(); };
    const doors = goal ? [] : [p[0], last]; // 출구 그림에 가리는 화살표는 그리지 않는다
    parts.filter(([a, b]) => !doors.some(v => dist(v, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) < 90)).forEach(([a, b]) => tip((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]), 0.9));
    if (goal && away && trail(p) > 50) tip(...last, Math.atan2(last[1] - prev[1], last[0] - prev[0]), trail(p) > 110 ? 1.25 : 0.8);
  });
  const trace = way.flatMap(p => p.slice(1).flatMap((b, i) => { const n = Math.ceil(dist(p[i], b) / 10) || 1; return Array.from({ length: n + 1 }, (_, j) => [lerp(p[i][0], b[0], j / n), lerp(p[i][1], b[1], j / n)]); }));
  const [sx, sy] = at([0, 0]), boxes = [], soft = []; // soft: 가려도 되는 것
  // 버스: 정류장 앞 찻길에, 가는 쪽을 보게
  if (road && q && d.busNo && !q.turn) {
    const h = wide ? wide.bus - 24 : Math.max(74, Math.min(92, busLane - 22)), w = h * 2.06, dir = up, l = up * (Math.max(isle ? isleH : 1.5, 1.5) + (h / 2 + (isle ? 22 : 8)) / ky), y = at([0, l])[1];
    const room = Math.abs(at([0, up > 0 ? road[1] : road[0]])[1] - y) + 16 >= h / 2;
    const x = [0, -60, 60, -130, 130, -200, 200, -270, 270].map(v => sx + v).find(x => x - w / 2 > Math.max(X0 + 10, at([a1 + 6, 0])[0]) && x + w / 2 < Math.min(X1 - 10, at([a2 - 6, 0])[0]) && !busy.some(b => b[0] < x + w / 2 + 8 && x - w / 2 - 8 < b[2]) && !trace.some(p => Math.abs(p[0] - x) < w / 2 + 14 && Math.abs(p[1] - y) < h / 2 + 14));
    if (room && x && (road[1] - road[0]) * ky > h + 6) { routeBus(ctx, x, y, w, h, dir, d); boxes.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
      if (wide) { // 버스가 가는 쪽: 버스 앞 길바닥에 흰 화살표
        // 바로 앞이 횡단보도면 그 너머에
        const box = t => [t - 44, y - 20, t + 44, y + 20], clear = o => o[0] > X0 + 8 && o[2] < X1 - 8 && !busy.some(b => b[0] < o[2] + 6 && o[0] - 6 < b[2]) && !trace.some(p => p[0] > o[0] - 20 && p[0] < o[2] + 20 && Math.abs(p[1] - y) < 40);
        const t = [w / 2 + 62, w / 2 + 180, w / 2 + 240, w / 2 + 300, w / 2 + 360, w / 2 + 420].map(v => x + dir * v).find(t => clear(box(t)));
        if (t) { const o = box(t); poly(ctx, [[-42, -7], [6, -7], [6, -20], [42, 0], [6, 20], [6, 7], [-42, 7]].map(p => [t + dir * p[0], y + p[1]])); ctx.fillStyle = '#ffffff'; ctx.fill(); soft.push(o); }
      } }
  }
  // 자동차: 승강장 양쪽이 모두 찻길임을 보인다 (위에서 본 모습이라 어느 쪽으로 가는지는 나타내지 않는다)
  if (isle) for (const s of [1, -1]) {
    const own = lanes.filter(q => q[1] === s), c = Math.min(1, (wide.lane - 12) / 58);
    if (c < 0.35) continue; // 너무 작으면 그리지 않는다
    let n = 0;
    for (const v of [150, -150, 290, -290, 430, -430]) {
      const y = at([0, own[n % own.length][0]])[1], x = sx + v + n * 40, o = [x - 58 * c, y - 29 * c, x + 58 * c, y + 29 * c];
      if (n > 1 || o[0] < X0 + 8 || o[2] > X1 - 8 || [...busy, ...boxes].some(b => b[0] < o[2] + 14 && o[0] - 14 < b[2] && b[1] < o[3] + 6 && o[1] - 6 < b[3]) || trace.some(p => p[0] > o[0] - 24 && p[0] < o[2] + 24 && p[1] > o[1] - 24 && p[1] < o[3] + 24)) continue;
      rr(ctx, o[0], o[1], 116 * c, 58 * c, 18 * c); fillStroke(ctx, n ? '#f5f5f5' : '#c5ccd3', 4);
      for (const u of [24, 76]) { rr(ctx, o[0] + u * c, o[1] + 9 * c, 16 * c, 40 * c, 5 * c); fillStroke(ctx, '#55606b', 2); }
      soft.push(o); n++;
    }
  }
  // 정류장 자리
  circle(ctx, sx, sy, 22, d.line.color, 6, '#fff'); circle(ctx, sx, sy, 9, '#ffffff', 0);
  boxes.push([sx - 24, sy - 24, sx + 24, sy + 24]);
  if (wide) boxes.push([sx + (wordSide < 0 ? -wordW - 36 : 24), sy - 40, sx + (wordSide < 0 ? -24 : wordW + 36), sy + 40]);
  // 출구: 지붕 있는 계단 입구와 노란 번호
  lines.filter(w => w.no).forEach(w => {
    const [x, y0] = at(w.p[w.p.length - 1]), y = Math.max(Y0 + 104, y0);
    rr(ctx, x - 58, y - 8, 116, 52, 6); fillStroke(ctx, '#5c646c', 4);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i % 2 ? '#b9b4a7' : '#d6d0c2'; ctx.fillRect(x - 46, y + 4 + i * 12, 92, 12); }
    ctx.font = `900 66px ${FONT}`;
    const t = M('{n}번 출구', { n: w.no }), tw = Math.min(330, textW(ctx, t) + 36), tx = Math.max(X0 + tw / 2 + 8, Math.min(X1 - tw / 2 - 8, x));
    rr(ctx, tx - tw / 2, y - 98, tw, 92, 10); fillStroke(ctx, '#ffd400', 6); ctx.fillStyle = '#222'; fitText(ctx, t, tx, y - 50, tw - 24, 66, '900');
    boxes.push([tx - tw / 2, y - 98, tx + tw / 2, y + 46]);
  });
  // 글자판: 길·횡단보도·다른 그림을 가장 적게 가리면서 그 자리에 가까운 곳
  const inRing = p => ring.reduce((v, a, i) => { const c = ring[(i + 1) % ring.length]; return (a[1] > p[1]) !== (c[1] > p[1]) && p[0] < (c[0] - a[0]) * (p[1] - a[1]) / (c[1] - a[1]) + a[0] ? !v : v; }, false);
  const back = ([x, y]) => [(x - ox) / k, (oy - y) / ky];
  const sign = (text, [ax, ay], size, maxW, look, home, tail) => {
    ctx.font = `900 ${size}px ${FONT}`;
    const pad = look.cross ? 84 : 0, w = Math.min(maxW, textW(ctx, text) + 48 + pad), h = size * 1.45;
    let best = null;
    const gap = look.stop ? 18 : 10;
    for (let y = Y0 + h / 2 + gap; y <= Y1 - h / 2 - gap; y += 14) for (let x = X0 + w / 2 + gap; x <= X1 - w / 2 - gap; x += 20) {
      const o = [x - w / 2, y - h / 2, x + w / 2, y + h / 2], lap = (b, g) => Math.max(0, Math.min(o[2] + g, b[2]) - Math.max(o[0] - g, b[0])) * Math.max(0, Math.min(o[3] + g, b[3]) - Math.max(o[1] - g, b[1]));
      const c = trace.filter(p => p[0] > o[0] - 26 && p[0] < o[2] + 26 && p[1] > o[1] - 26 && p[1] < o[3] + 26).length * 60 + boxes.reduce((s, b) => s + (lap(b, 8) ? 900 : 0) + lap(b, 8) / 20, 0) + busy.reduce((s, b) => s + lap(b, 0) / 14, 0) + soft.reduce((s, b) => s + (lap(b, 0) ? 150 : 0), 0)
        + Math.hypot(Math.max(0, o[0] - ax, ax - o[2]), Math.max(0, o[1] - ay, ay - o[3])) * 1.2 + Math.hypot(x - ax, y - ay) * 0.2 + (home && !home([x, y]) ? 160 : 0) + (road && look.goal && (oy - y) / ky < road[1] && (oy - y) / ky > road[0] ? 4000 : 0) // 목적지 이름은 찻길 위에 두지 않는다
        + (road && look.stop && o[3] > roadY[0] && o[1] < roadY[1] && o[2] > at([a1, 0])[0] && o[0] < at([a2, 0])[0] ? 4000 : 0) // 정류장 글자도 찻길 위에 두지 않는다
        + (look.stop && patch.some(b => lap(b, 6)) ? 600 : 0)
        + (tail && boxes.some(b => [0.3, 0.5, 0.7].some(t => { const u = lerp(ax, x, t), v = lerp(ay, y, t); return u > b[0] && u < b[2] && v > b[1] && v < b[3] && dist([u, v], [ax, ay]) > 34; })) ? 500 : 0);
      if (!best || c < best[0]) best = [c, x, y, o];
    }
    if (!best) return;
    const [, x, y, o] = best;
    if (tail && dist([x, y], [ax, ay]) > h / 2 + 10) stroke([[x, y], [ax, ay]], 12, look.edge);
    boxes.push(o);
    return () => {
      if (look.stop) { rr(ctx, o[0] - 12, o[1] - 12, w + 24, h + 24, 18); fillStroke(ctx, '#ffe9a8', 5, '#5b6167'); } // 정류장 바닥
      rr(ctx, o[0], o[1], w, h, 16); fillStroke(ctx, look.fill, 7, look.edge);
      if (look.cross) { ctx.fillStyle = look.edge; const s = size * 0.42; ctx.fillRect(o[0] + 52 - s / 3, y - s, s * 2 / 3, s * 2); ctx.fillRect(o[0] + 52 - s, y - s / 3, s * 2, s * 2 / 3); }
      ctx.fillStyle = look.ink; fitText(ctx, text, x + pad / 2, y + 3, w - 30 - pad, size, '900');
    };
  };
  const signs = [], roadY = road ? [at([0, road[1]])[1], at([0, road[0]])[1]] : null, dark = shade(d.line.color, -0.35), wordLook = { fill: d.line.color, edge: dark, ink: isLight(d.line.color) ? '#222' : '#fff', stop: true };
  if (!wide) signs.push(sign(word, [sx, sy], 66, 420, wordLook, ring.length > 2 && !inRing([0, 0]) && (p => !inRing(back(p))), true));
  if (goal) {
    const h = goal.kind === 'h', c = h ? '#c9302c' : '#4f7f3f', a = at(end);
    if (ways.length) boxes.push([a[0] - 40, a[1] - 40, a[0] + 40, a[1] + 40]);
    const dot = ring.length < 3 && !ways.length; // 점으로만 아는 곳: 걷는 길이 있으면 그 끝에 이름만
    if (dot) circle(ctx, ...at(ring[0]), 20, c, 6, '#fff');
    signs.push(sign(goal.name, dot ? at(ring[0]) : a, 78, 620, { fill: '#ffffff', edge: c, ink: '#222', cross: h, goal: true }, ring.length > 2 && (([x, y]) => inRing(back([x, y]))), dot));
  }
  if (wide) {
    const x = sx + wordSide * (wordW / 2 + 36), h = 80;
    rr(ctx, x - wordW / 2, sy - h / 2, wordW, h, 14); fillStroke(ctx, d.line.color, 6, dark);
    ctx.fillStyle = wordLook.ink; ctx.textAlign = 'center'; fitText(ctx, word, x, sy + 3, wordW - 24, 66, '900');
  }
  circle(ctx, sx, sy, 22, d.line.color, 6, '#fff'); circle(ctx, sx, sy, 9, '#ffffff', 0);
  signs.forEach(f => f && f());
  ctx.restore();
  mapCredit(ctx);
}
// 옆에서 본 버스. dir 1 = 오른쪽으로 간다
function routeBus(ctx, x, y, w, h, dir, d) {
  const c = d.line.color, l = x - w / 2, t = y - h / 2;
  for (const u of [0.22, 0.78]) circle(ctx, l + w * u, t + h - 8, h * 0.14, '#333', 4);
  rr(ctx, l, t, w, h - 12, 14); fillStroke(ctx, c, 5);
  for (let i = 0; i < 4; i++) { rr(ctx, l + 14 + i * (w - 24) / 4, t + h * 0.1, (w - 24) / 4 - 8, h * 0.22, 4); fillStroke(ctx, (dir > 0 ? i === 3 : i === 0) ? '#fff3b0' : '#dfeaf2', 2); }
  ctx.fillStyle = isLight(c) ? '#222' : '#fff'; fitText(ctx, d.busNo, x, t + h * 0.6, w - 20, h * 0.5, '900');
}
// 자료 출처는 이용 조건이라 작게 남긴다
function mapCredit(ctx, shift = 0) { // shift: 그림이 내려간 만큼 되돌려 늘 컷 맨 아래에
  ctx.save(); ctx.translate(0, -shift);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(22, H - 54, W - 44, 32);
  ctx.fillStyle = '#666'; fitText(ctx, M('대강 그린 그림 · 서울시, © OpenStreetMap contributors'), W / 2, H - 37, 1000, 22, '500');
  ctx.restore();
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
    if (d.noBus) fitText(ctx, d.station, 975, 367, 340, 84, '900');
    else { fitText(ctx, d.busNo || M('버스'), 975, 338, 340, 70, '900'); fitText(ctx, d.station, 975, 405, 340, 48, '900'); }
  }
  drawAttendant(ctx, 760, 880, 0.82, 1);
  drawElder(ctx, 1080, 885, 0.84, -1);
}

/* ---------- 글자 ---------- */
// runs: [{t:'글자', c:'#색'}] 을 maxW 폭에 맞게 크기와 줄바꿈을 정한다.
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


// 타기 전에 기사님께 물어볼 말을 컷 맨 아래에 말풍선으로. ask: { to: '기사님께', say: '○○ 가요?' }
function askBubble(ctx, ask) {
  const h = 116, y = H - 60 - h, maxW = W - 100;
  const say = `“${ask.say}”`, small = 46;
  ctx.font = `900 ${small}px ${FONT}`; const tw = ctx.measureText(ask.to).width;
  let size = 88, sw;
  do { size -= 4; ctx.font = `900 ${size}px ${FONT}`; sw = ctx.measureText(say).width; } while (size > 44 && tw + sw + 100 > maxW);
  const w = Math.min(maxW, tw + sw + 100), x = (W - w) / 2, mid = y + h / 2 + 4;
  rr(ctx, x, y, w, h, 40); ctx.fillStyle = '#fff7c9'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#1b1b1b'; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1b1b1b';
  ctx.font = `900 ${small}px ${FONT}`; ctx.fillText(ask.to, x + 38, mid);
  ctx.font = `900 ${size}px ${FONT}`; ctx.fillText(say, x + 38 + tw + 20, mid, w - tw - 96);
}
// 컷 위쪽 설명의 바탕색: 갈 때 초록, 올 때 하늘색 (문자 미리보기 카드도 같은 색: style.css .txt-card)
const WAY_BG = { go: '#a5e27c', back: '#93d6ff' };
// 색 바탕에서 잘 보이도록 설명 글은 검정, 타지 말라는 주의만 진한 빨강
const headColor = p => (p.warn ? '#a01208' : '#1b1b1b');
function drawPanel(canvas, p) {
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  const numW = 96;
  // 1) 글자 배치를 먼저 계산해 글자가 끝나는 높이를 안다
  const fl = I18N.msg !== 'ko'; // 외국어는 글이 더 길다
  const headW = W - 70 - 60 - numW;
  // 한 줄에 크게 들어가면 한 줄, 아니면 띄어쓰기에서 나눠 두세 줄로 (글자를 줄이기보다 줄을 늘린다)
  // 두 줄 이상이면 '470번 버스(가좌역 방면) 타요'는 괄호 앞에서 나누고 괄호 안은 붙여 둔다
  const runs = n => [{ t: n > 1 ? p.head.replace(/버스\((.+) 방면\)/, '버스 ($1\u00a0방면)') : p.head, c: headColor(p) }];
  let head = null;
  for (const [max, min, n] of fl ? [[100, 64, 1], [84, 52, 2], [70, 40, 3]] : [[128, 88, 1], [104, 60, 2], [80, 44, 3]]) {
    head = layoutRuns(ctx, runs(n), headW, max, min, n, '900');
    ctx.font = `900 ${head.size}px ${FONT}`;
    if (head.lines.every(l => l.reduce((a, x) => a + textW(ctx, x.t), 0) <= headW)) break;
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
  else p.shift = shift;
  ctx.save(); ctx.translate(0, flat ? 0 : shift);
  (scenes[p.scene] || sceneTrainPlatform)(ctx, p);
  ctx.restore();
  ctx.fillStyle = WAY_BG[p.way] || '#ffffff'; ctx.fillRect(0, 0, W, textBottom + 14);
  // 번호
  circle(ctx, 98, top + 48, 44, '#ffffff', 6);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 60px ${FONT}`;
  ctx.fillStyle = '#1b1b1b'; ctx.fillText(String(p.num), 98, top + 52);
  drawRunsLines(ctx, head, 60 + numW + 6, top - 4, '900');
  ctx.restore();
  if (p.ask) askBubble(ctx, p.ask);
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
