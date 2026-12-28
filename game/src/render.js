// All drawing: volcanic-lake rink, top-down sheet, house, stones,
// brush trails, brooms, scoreboard and shot meters.
import { VIEW, SHEET, STONE_R, TEAMS, FROST, clamp } from "./config.js";
import { inHouse } from "./physics.js";

const pebbles = [];
for (let i = 0; i < 900; i++) {
  const seed = Math.sin(i * 127.1) * 43758.5453;
  const seed2 = Math.sin(i * 311.7) * 12543.123;
  pebbles.push({
    x: SHEET.left + (seed - Math.floor(seed)) * (SHEET.right - SHEET.left),
    y: SHEET.top + (seed2 - Math.floor(seed2)) * (SHEET.bottom - SHEET.top),
    r: 0.8 + (i % 3) * 0.5,
  });
}
const lanterns = Array.from({ length: 26 }, (_, i) => ({
  x: 36 + i * 49, y: i % 2 ? 34 : 686, glow: 0.6 + (i % 5) * 0.1,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function label(ctx, text, x, y, size, color, align = "center", weight = 700) {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawSurroundings(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, "#0a2233");
  sky.addColorStop(0.55, "#0d2f3a");
  sky.addColorStop(1, "#06141d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Volcano silhouette and a low moon over the lake.
  ctx.fillStyle = "#12303f";
  ctx.beginPath();
  ctx.moveTo(0, 118); ctx.lineTo(210, 30); ctx.lineTo(360, 92); ctx.lineTo(560, 18);
  ctx.lineTo(760, 96); ctx.lineTo(980, 26); ctx.lineTo(1280, 118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,112,48,.85)";
  ctx.beginPath(); ctx.ellipse(560, 24, 26, 7, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#f6e7bd";
  ctx.beginPath(); ctx.arc(1186, 48, 24, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#0a2233";
  ctx.beginPath(); ctx.arc(1174, 40, 21, 0, 6.29); ctx.fill();
  for (const lamp of lanterns) {
    const flicker = lamp.glow + Math.sin(time * 3 + lamp.x) * 0.08;
    const glow = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, 26);
    glow.addColorStop(0, `rgba(255,190,90,${0.75 * flicker})`);
    glow.addColorStop(1, "rgba(255,150,50,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 26, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath(); ctx.ellipse(lamp.x, lamp.y, 5, 8, 0, 0, 6.29); ctx.fill();
  }
  // Wooden dock boards framing the sheet.
  ctx.fillStyle = "#4a2f1c";
  ctx.fillRect(SHEET.left - 26, SHEET.top - 24, SHEET.right - SHEET.left + 52, SHEET.bottom - SHEET.top + 48);
  ctx.strokeStyle = "rgba(0,0,0,.35)";
  for (let x = SHEET.left - 26; x < SHEET.right + 26; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.top - 24); ctx.lineTo(x, SHEET.bottom + 24); ctx.stroke();
  }
}

function drawSheet(ctx) {
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, "#dff3f2");
  ice.addColorStop(0.5, "#bfe6ea");
  ice.addColorStop(1, "#e8f7f4");
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  ctx.fillStyle = "rgba(255,255,255,.55)";
  for (const p of pebbles) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill(); }
  for (const patch of FROST) {
    ctx.fillStyle = "rgba(255,255,255,.24)";
    ctx.beginPath(); ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, 0, 0, 6.29); ctx.fill();
    label(ctx, "FROST", patch.x, patch.y, 11, "rgba(38,90,105,.55)");
  }
  // House rings: amber outer, teal, white, ember button.
  const rings = [
    [SHEET.houseR, "#1d7f8c"], [SHEET.houseR * 0.66, "#f4f1e4"],
    [SHEET.houseR * 0.34, "#e59a2f"], [17, "#c7432e"],
  ];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.centerY, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(20,60,75,.35)"; ctx.stroke();
  }
  const line = (x, color, width, dash = []) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x, SHEET.top); ctx.lineTo(x, SHEET.bottom); ctx.stroke();
    ctx.setLineDash([]);
  };
  line(SHEET.nearHogX, "#c7432e", 5);
  line(SHEET.farHogX, "#c7432e", 5);
  line(SHEET.teeX, "rgba(30,80,95,.5)", 2);
  line(SHEET.backX, "#274b55", 4);
  ctx.strokeStyle = "rgba(30,80,95,.45)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET.left, SHEET.centerY); ctx.lineTo(SHEET.right, SHEET.centerY); ctx.stroke();
  label(ctx, "HOG", SHEET.nearHogX, SHEET.top + 16, 13, "#a93424");
  label(ctx, "HOG", SHEET.farHogX, SHEET.top + 16, 13, "#a93424");
  label(ctx, "TEE", SHEET.teeX, SHEET.top + 16, 13, "#20586a");
  label(ctx, "BACK", SHEET.backX, SHEET.bottom - 16, 12, "#20586a");
  label(ctx, "FREE GUARD ZONE", (SHEET.farHogX + SHEET.teeX - SHEET.houseR) / 2, SHEET.bottom - 18, 12, "rgba(32,88,106,.75)");
  // Hack: the foothold the thrower pushes from.
  ctx.fillStyle = "#274b55";
  roundRect(ctx, SHEET.hackX - 34, SHEET.centerY - 30, 16, 60, 5); ctx.fill();
  label(ctx, "HACK", SHEET.hackX - 26, SHEET.centerY + 52, 11, "#20586a");
  ctx.strokeStyle = "#7fb6bd"; ctx.lineWidth = 3;
  ctx.strokeRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
}

function drawStone(ctx, stone, highlight) {
  ctx.fillStyle = "rgba(10,40,55,.35)";
  ctx.beginPath(); ctx.ellipse(stone.x + 4, stone.y + 6, STONE_R, STONE_R * 0.82, 0, 0, 6.29); ctx.fill();
  const granite = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_R);
  granite.addColorStop(0, "#f2f4f1");
  granite.addColorStop(0.65, "#aeb8b4");
  granite.addColorStop(1, "#5f6d6c");
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "rgba(30,50,55,.65)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R * 0.78, stone.angle, stone.angle + 2.1); ctx.stroke();
  const team = TEAMS[stone.team];
  ctx.fillStyle = team.handle;
  roundRect(ctx, stone.x - 11, stone.y - 5, 22, 10, 5); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, 4.4, 0, 6.29); ctx.fill();
  if (highlight) {
    ctx.strokeStyle = "#fff3cf"; ctx.lineWidth = 2.5; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_R + 6, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawBroom(ctx, x, y, angle, color, sweeping) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-58, -34); ctx.lineTo(0, 0); ctx.stroke();
  ctx.fillStyle = color;
  roundRect(ctx, -6, -24, 14, 48, 5); ctx.fill();
  ctx.strokeStyle = sweeping ? "#fff3cf" : "rgba(255,255,255,.75)";
  ctx.lineWidth = 2;
  for (let i = -20; i <= 20; i += 6) {
    ctx.beginPath(); ctx.moveTo(8, i); ctx.lineTo(20 + (sweeping ? 7 : 0), i + 3); ctx.stroke();
  }
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = "rgba(6,24,34,.88)";
  roundRect(ctx, 28, 14, 1224, 82, 14); ctx.fill();
  ctx.strokeStyle = "#d8b96a"; ctx.lineWidth = 1.5; ctx.stroke();
  label(ctx, "BATU API", 150, 40, 30, "#ffd28a", "center", 900);
  label(ctx, "VOLCANIC LAKE CURLING CLUB", 150, 70, 12, "#bfe6ea");
  TEAMS.forEach((team, i) => {
    const x = i === 0 ? 430 : 760;
    ctx.fillStyle = team.handle;
    ctx.beginPath(); ctx.arc(x - 92, 42, 13, 0, 6.29); ctx.fill();
    label(ctx, team.name, x - 70, 36, 19, "#f7ecd2", "left", 900);
    label(ctx, team.skip, x - 70, 62, 12, "#bfe6ea", "left", 400);
    label(ctx, String(state.score[i]), x + 72, 48, 44, "#ffffff", "center", 900);
    if (state.hammer === i) label(ctx, "HAMMER", x + 128, 48, 13, "#ffd28a");
    for (let s = 0; s < 8; s++) {
      ctx.fillStyle = s < state.remaining[i] ? team.handle : "rgba(255,255,255,.18)";
      ctx.beginPath(); ctx.arc(x - 66 + s * 17, 82, 6, 0, 6.29); ctx.fill();
    }
  });
  label(ctx, `END ${Math.min(state.end, 6)} / 6`, 1090, 38, 24, "#ffffff", "center", 900);
  const endScores = state.endScores.map((e) => e === null ? "-" : String(e)).join("  ");
  label(ctx, `ends: ${endScores}`, 1090, 68, 13, "#bfe6ea");
  label(ctx, state.phase === "aim" ? "YOUR STONE" : state.phase === "aiAim" ? "SINTA TO PLAY" : "STONE RUNNING",
    1090, 86, 11, "#ffd28a");
}

function drawMeters(ctx, state) {
  if (state.phase !== "aim" && state.phase !== "aiAim") return;
  const x = 84, y = 626;
  ctx.fillStyle = "rgba(6,24,34,.82)";
  roundRect(ctx, x - 18, y - 18, 430, 58, 11); ctx.fill();
  label(ctx, `WEIGHT ${Math.round(state.weight)}`, x + 52, y + 2, 15, "#f7ecd2", "left", 900);
  ctx.fillStyle = "rgba(255,255,255,.18)";
  roundRect(ctx, x + 150, y - 8, 230, 16, 8); ctx.fill();
  const grad = ctx.createLinearGradient(x + 150, 0, x + 380, 0);
  grad.addColorStop(0, "#57b8a2"); grad.addColorStop(0.62, "#e59a2f"); grad.addColorStop(1, "#c7432e");
  ctx.fillStyle = grad;
  roundRect(ctx, x + 150, y - 8, 230 * clamp(state.weight / 100, 0, 1), 16, 8); ctx.fill();
  label(ctx, state.weight < 52 ? "guard" : state.weight < 76 ? "draw" : state.weight < 88 ? "hit & roll" : "takeout",
    x + 265, y + 24, 12, "#bfe6ea");
  label(ctx, state.curl > 0 ? "CURL: bends down-sheet" : "CURL: bends up-sheet", x + 52, y + 26, 13, "#ffd28a", "left");
}

function drawAim(ctx, state) {
  if (state.phase !== "aim" && state.phase !== "aiAim") return;
  const from = { x: SHEET.hackX, y: SHEET.centerY };
  drawStone(ctx, { team: state.turn, x: from.x, y: from.y, angle: 0.4 }, true);
  // Dotted preview: straight early, bending late, ghost where it settles.
  let x = from.x, y = from.y;
  let vx = Math.cos(state.aimAngle), vy = Math.sin(state.aimAngle);
  const speed0 = 140 + state.weight * 2.6;
  let speed = speed0;
  ctx.fillStyle = "rgba(199,67,46,.92)";
  for (let step = 0; step < 260 && speed > 6; step++) {
    const dt = 0.045;
    const late = clamp(1 - speed / 360, 0, 1);
    const bend = state.curl * 9 * late;
    vx += -vy * bend * dt / Math.max(speed, 1);
    vy += vx * bend * dt / Math.max(speed, 1);
    const norm = Math.hypot(vx, vy); vx /= norm; vy /= norm;
    x += vx * speed * dt; y += vy * speed * dt;
    speed -= 54 * dt;
    if (step % 4 === 0) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.29); ctx.fill(); }
    if (x > SHEET.right || y < SHEET.top || y > SHEET.bottom) break;
  }
  ctx.strokeStyle = "rgba(255,243,207,.9)"; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(x, y, STONE_R, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
  label(ctx, "settles here", x, y - 30, 13, "#7e2118");
  const broomX = from.x + Math.cos(state.aimAngle) * 430;
  const broomY = from.y + Math.sin(state.aimAngle) * 430;
  drawBroom(ctx, broomX, broomY, state.aimAngle, TEAMS[state.turn].handle, false);
  label(ctx, state.turn === 0 ? "skip's broom: aim here" : "Sinta's broom", broomX, broomY - 42, 14, "#20586a");
}

export function render(ctx, state, time) {
  drawSurroundings(ctx, time);
  drawSheet(ctx);
  // Brush trail: the swept lane stays polished and bright behind the stone.
  for (const mark of state.trail) {
    ctx.fillStyle = `rgba(255,255,255,${mark.alpha})`;
    ctx.beginPath(); ctx.ellipse(mark.x, mark.y, 19, 9, mark.angle, 0, 6.29); ctx.fill();
  }
  const shot = state.stones.filter(inHouse)
    .sort((a, b) => Math.hypot(a.x - SHEET.teeX, a.y - SHEET.centerY)
      - Math.hypot(b.x - SHEET.teeX, b.y - SHEET.centerY))[0];
  for (const stone of state.stones) drawStone(ctx, stone, stone === shot);
  if (shot) label(ctx, "SHOT STONE", shot.x, shot.y - 32, 12, "#7e2118", "center", 900);
  for (const spark of state.sparks) {
    ctx.fillStyle = `rgba(255,210,110,${spark.alpha})`;
    ctx.beginPath(); ctx.arc(spark.x, spark.y, spark.r, 0, 6.29); ctx.fill();
  }
  if (state.thrown && Math.hypot(state.thrown.vx, state.thrown.vy) > 12) {
    const s = state.thrown;
    const angle = Math.atan2(s.vy, s.vx);
    const bx = s.x + Math.cos(angle) * 52, by = s.y + Math.sin(angle) * 52;
    drawBroom(ctx, bx, by, angle, TEAMS[s.team].handle, state.sweeping);
    if (state.sweeping) label(ctx, "SWEEP! HARD!", bx, by - 52, 24, "#c7432e", "center", 900);
  }
  drawAim(ctx, state);
  drawScoreboard(ctx, state);
  drawMeters(ctx, state);
  // Commentary ribbon.
  ctx.fillStyle = "rgba(6,24,34,.86)";
  roundRect(ctx, 548, 612, 704, 44, 11); ctx.fill();
  ctx.strokeStyle = "rgba(216,185,106,.7)"; ctx.stroke();
  label(ctx, state.message, 900, 634, 17, "#f7ecd2");
  if (state.banner) {
    ctx.fillStyle = "rgba(6,24,34,.78)";
    roundRect(ctx, 330, 252, 620, 150, 18); ctx.fill();
    ctx.strokeStyle = "#d8b96a"; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, state.banner.title, 640, 300, 38, "#ffd28a", "center", 900);
    label(ctx, state.banner.sub, 640, 344, 19, "#f7ecd2");
    label(ctx, state.banner.hint, 640, 376, 15, "#bfe6ea");
  }
}
