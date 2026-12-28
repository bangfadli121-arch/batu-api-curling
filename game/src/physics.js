// Stone physics: pebble friction, late curl, sweeping and collisions.
import { SHEET, STONE_R, FRICTION, CURL_ACCEL, FROST, clamp } from "./config.js";

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 1, angle: Math.random() * 6.28,
    moving: false, touched: false, thrown: false, id: Math.random().toString(36).slice(2, 8),
  };
}

function frostGrab(stone) {
  let grab = 1;
  for (const patch of FROST) {
    const inside = ((stone.x - patch.x) / patch.rx) ** 2 + ((stone.y - patch.y) / patch.ry) ** 2;
    if (inside < 1) grab = Math.max(grab, patch.grab);
  }
  return grab;
}

// Advance every stone one fixed step. `sweep` is 0..1 for the thrown stone.
// Returns collision events so the caller can play sound and sparks.
export function stepStones(stones, dt, sweep, thrown) {
  const events = [];
  for (const stone of stones) {
    const speed = Math.hypot(stone.vx, stone.vy);
    if (speed <= 0) { stone.moving = false; continue; }
    stone.moving = speed > 4;
    const swept = stone === thrown ? sweep : 0;
    // Curl grows as the stone slows: the famous late bend.
    const late = clamp(1 - speed / 360, 0, 1);
    const bend = stone.spin * CURL_ACCEL * late * (1 + swept * 1.15);
    const px = -stone.vy / speed, py = stone.vx / speed;
    stone.vx += px * bend * dt;
    stone.vy += py * bend * dt;
    // Sweeping melts the pebble: less friction, longer carry.
    const friction = FRICTION * frostGrab(stone) * (1 - swept * 0.34);
    const next = Math.max(0, speed - friction * dt);
    const scale = speed > 0 ? next / speed : 0;
    stone.vx *= scale;
    stone.vy *= scale;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * clamp(speed / 130, 0.15, 1.4);
    if (next <= 3.5) { stone.vx = 0; stone.vy = 0; stone.moving = false; }
  }
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const restitution = 0.93;
      const impulse = closing * (1 + restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing hit hands some rotation to the struck stone.
      b.spin = a.spin;
      a.touched = true; b.touched = true;
      a.moving = b.moving = true;
      events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: closing });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((stone) => Math.hypot(stone.vx, stone.vy) > 4);
}

// Stones that finish outside the sheet, past the back line, or short of
// the far hog line without touching anything leave play.
export function removeDeadStones(stones, thrown) {
  const removed = [];
  for (let i = stones.length - 1; i >= 0; i--) {
    const s = stones[i];
    const outSide = s.y < SHEET.top + STONE_R * 0.4 || s.y > SHEET.bottom - STONE_R * 0.4;
    const pastBack = s.x - STONE_R > SHEET.backX;
    const shortHog = s === thrown && !s.touched && s.x + STONE_R < SHEET.farHogX;
    if (outSide || pastBack || shortHog) {
      removed.push({ stone: s, reason: shortHog ? "hogged" : pastBack ? "through the house" : "out the side" });
      stones.splice(i, 1);
    }
  }
  return removed;
}

export function inHouse(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centerY) <= SHEET.houseR + STONE_R;
}
export function inFreeGuardZone(stone) {
  return stone.x + STONE_R >= SHEET.farHogX && stone.x < SHEET.teeX - SHEET.houseR
    && Math.abs(stone.y - SHEET.centerY) < SHEET.houseR;
}
export function shotStone(stones) {
  let best = null;
  for (const stone of stones) {
    if (!inHouse(stone)) continue;
    const d = Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centerY);
    if (!best || d < best.d) best = { stone, d };
  }
  return best;
}
// End score: only one team scores, one point per stone closer than the
// other team's best. Returns { team, points } or a blank end.
export function scoreEnd(stones) {
  const ranked = stones.filter(inHouse)
    .map((stone) => ({ stone, d: Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centerY) }))
    .sort((a, b) => a.d - b.d);
  if (!ranked.length) return { team: -1, points: 0, ranked };
  const team = ranked[0].stone.team;
  let points = 0;
  for (const entry of ranked) {
    if (entry.stone.team !== team) break;
    points++;
  }
  return { team, points, ranked };
}
