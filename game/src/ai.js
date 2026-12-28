// Sinta's skip brain: reads the house, picks draw / guard / takeout /
// freeze, then plays it with human error that shrinks on the last stones.
import { SHEET, STONE_R, speedForDistance, clamp } from "./config.js";
import { shotStone, inHouse } from "./physics.js";

function aimAt(from, target, speed, curl) {
  // Aim a little wide of the target: the stone curls back toward it.
  const bendAllowance = 34 * curl;
  const aimY = target.y - bendAllowance;
  const angle = Math.atan2(aimY - from.y, target.x - from.x);
  return { angle, speed, curl };
}

export function chooseAiShot(state) {
  const hack = { x: SHEET.hackX, y: SHEET.centerY };
  const mine = state.stones.filter((s) => s.team === 1);
  const theirs = state.stones.filter((s) => s.team === 0);
  const shot = shotStone(state.stones);
  const stonesLeft = state.remaining[1];
  const lastStone = stonesLeft === 1;
  const jitter = (amount) => (Math.random() * 2 - 1) * amount * (lastStone ? 0.45 : 1);
  let call = "draw";
  let target = { x: SHEET.teeX - 12, y: SHEET.centerY + (mine.length % 2 ? 34 : -34) };
  let speed = speedForDistance(target.x - hack.x + 26);

  const theirShot = shot && shot.stone.team === 0 ? shot.stone : null;
  const guardInFront = theirs.some((s) => !inHouse(s) && s.x > SHEET.farHogX && Math.abs(s.y - SHEET.centerY) < 70);
  if (theirShot && (lastStone || Math.random() < 0.78)) {
    // Hit their shot stone and try to roll to the button side.
    call = "takeout";
    target = { x: theirShot.x, y: theirShot.y };
    speed = speedForDistance(target.x - hack.x) * 1.34;
  } else if (shot && shot.stone.team === 1 && !guardInFront && stonesLeft > 2) {
    // We sit shot: put a guard on the centre line in front of it.
    call = "guard";
    target = { x: SHEET.teeX - SHEET.houseR - 74, y: SHEET.centerY + jitter(16) };
    speed = speedForDistance(target.x - hack.x + 18);
  } else if (theirShot && Math.random() < 0.5) {
    call = "freeze";
    target = { x: theirShot.x - STONE_R * 2.05, y: theirShot.y };
    speed = speedForDistance(target.x - hack.x + 20);
  } else if (mine.length === 0 && state.thrownThisEnd > 3) {
    // Nothing of ours in play late: draw behind their guard line.
    call = "draw";
    target = { x: SHEET.teeX - 44, y: SHEET.centerY + (Math.random() < 0.5 ? -58 : 58) };
    speed = speedForDistance(target.x - hack.x + 24);
  }
  const curl = target.y >= SHEET.centerY ? -1 : 1;
  const shotPlan = aimAt(hack, target, speed, curl);
  shotPlan.angle += jitter(0.0045);
  shotPlan.speed *= 1 + jitter(0.028);
  shotPlan.speed = clamp(shotPlan.speed, 190, 565);
  shotPlan.call = call;
  shotPlan.target = target;
  return shotPlan;
}

export const AI_CALL_LINES = {
  draw: "Sinta calls the draw, broom on the button edge.",
  guard: "Sinta puts a guard on the centre line. Rude, and correct.",
  takeout: "Sinta calls the takeout. The house is about to get loud.",
  freeze: "Sinta freezes onto your shot stone, nose to nose.",
};
