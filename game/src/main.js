// Batu Api match flow: six ends, eight stones each, hammer to the team
// that did not score, free-guard-zone protection, and Sinta the AI skip.
import { SHEET, CALLS, STONES_PER_END, ENDS, weightToSpeed, clamp } from "./config.js";
import { makeStone, stepStones, anyMoving, removeDeadStones, scoreEnd, inFreeGuardZone } from "./physics.js";
import { chooseAiShot, AI_CALL_LINES } from "./ai.js";
import { render } from "./render.js";
import { ensureAudio, setSlideAudio, clack, crowdSwell } from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");
const sweepButton = document.getElementById("sweep");

const state = {
  stones: [], trail: [], sparks: [],
  end: 1, score: [0, 0], endScores: Array(ENDS).fill(null),
  hammer: 0, turn: 1, remaining: [STONES_PER_END, STONES_PER_END],
  thrownThisEnd: 0, phase: "aim", weight: CALLS.draw.weight, curl: 1,
  aimAngle: 0, call: "draw", thrown: null, sweeping: false,
  message: "End 1. Obsidian throws first; you hold the hammer.",
  banner: null, aiTimer: 0, settleTimer: 0, snapshot: null, shotTeam: 0,
  mouse: { x: SHEET.teeX, y: SHEET.centerY },
};

function setMessage(text) { state.message = text; }
function other(team) { return team === 0 ? 1 : 0; }

function startEnd() {
  state.stones = [];
  state.trail = [];
  state.remaining = [STONES_PER_END, STONES_PER_END];
  state.thrownThisEnd = 0;
  state.thrown = null;
  state.turn = other(state.hammer);
  state.banner = null;
  beginTurn();
}

function beginTurn() {
  if (state.remaining[0] === 0 && state.remaining[1] === 0) return finishEnd();
  state.phase = state.turn === 0 ? "aim" : "aiAim";
  state.aiTimer = 1.15;
  if (state.turn === 0) {
    applyCall(state.call);
    setMessage(state.remaining[0] === 1 && state.hammer === 0
      ? "Last stone, hammer in hand. This is the end, Raka."
      : `Your stone ${STONES_PER_END - state.remaining[0] + 1} of ${STONES_PER_END}. ${CALLS[state.call].note}`);
  } else {
    const plan = chooseAiShot(state);
    state.aiPlan = plan;
    state.aimAngle = plan.angle;
    state.curl = plan.curl;
    state.weight = clamp((plan.speed - 140) / 2.6, 5, 100);
    setMessage(AI_CALL_LINES[plan.call]);
  }
}

function applyCall(name) {
  state.call = name;
  state.weight = CALLS[name].weight;
  state.curl = CALLS[name].curl;
  document.querySelectorAll("[data-call]").forEach((button) => {
    button.classList.toggle("active", button.dataset.call === name);
  });
  if (state.phase === "aim") setMessage(CALLS[name].note);
}

function release(team, angle, speed, curl) {
  ensureAudio();
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl;
  stone.thrown = true;
  state.snapshot = state.stones.map((s) => ({ ...s }));
  state.stones.push(stone);
  state.thrown = stone;
  state.shotTeam = team;
  state.remaining[team]--;
  state.thrownThisEnd++;
  state.phase = "slide";
  state.settleTimer = 0;
  setMessage(team === 0 ? "Away it goes. Sweep to carry and bend it!" : "Sinta releases. Watch the curl come late.");
}

function freeGuardViolation() {
  if (state.thrownThisEnd > 5 || !state.snapshot) return null;
  for (const before of state.snapshot) {
    if (before.team === state.shotTeam || !inFreeGuardZone(before)) continue;
    const now = state.stones.find((s) => s.id === before.id);
    const knockedOut = !now || now.x > SHEET.backX || now.y < SHEET.top || now.y > SHEET.bottom;
    if (knockedOut) return before;
  }
  return null;
}

function finishShot() {
  const violation = freeGuardViolation();
  if (violation) {
    state.stones = state.snapshot.map((s) => ({ ...s, vx: 0, vy: 0, moving: false }));
    setMessage("Free guard zone: that guard was protected. Stones restored, thrown stone removed.");
    crowdSwell(false);
  } else {
    const removed = removeDeadStones(state.stones, state.thrown);
    const result = scoreEnd(state.stones);
    if (removed.length) {
      setMessage(`${removed.map((r) => `${r.stone.team === 0 ? "Amber" : "Obsidian"} stone ${r.reason}`).join("; ")}.`);
    } else if (result.team === 0) {
      setMessage(`Amber sits ${result.points} in the house. Sinta is studying the angles.`);
    } else if (result.team === 1) {
      setMessage(`Obsidian counts ${result.points}. Your next call matters.`);
    } else {
      setMessage("House empty. The end is wide open.");
    }
    if (result.points >= 2) crowdSwell(true);
  }
  state.thrown = null;
  state.sweeping = false;
  setSlideAudio(0, false);
  state.turn = other(state.turn);
  if (state.remaining[state.turn] === 0 && state.remaining[other(state.turn)] > 0) {
    state.turn = other(state.turn);
  }
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  if (result.team >= 0) {
    state.score[result.team] += result.points;
    state.endScores[state.end - 1] = result.team === 0 ? result.points : -result.points;
    state.hammer = other(result.team);
  } else {
    state.endScores[state.end - 1] = 0;
  }
  const title = result.team < 0 ? `END ${state.end}: BLANK`
    : `END ${state.end}: ${result.team === 0 ? "AMBER" : "OBSIDIAN"} +${result.points}`;
  state.phase = "banner";
  state.settleTimer = 3.4;
  state.banner = {
    title,
    sub: `Score  Amber ${state.score[0]} — ${state.score[1]} Obsidian   ·   hammer: ${state.hammer === 0 ? "AMBER (you)" : "OBSIDIAN"}`,
    hint: state.end >= ENDS ? "Final result coming up." : "Next end: the sheet is re-pebbled, frost moves on.",
  };
  crowdSwell(result.points >= 2);
}

function finishMatch() {
  state.phase = "over";
  const tied = state.score[0] === state.score[1];
  state.banner = {
    title: tied ? "A DRAW ON THE LAKE" : state.score[0] > state.score[1] ? "AMBER TAKES THE LAKE" : "SINTA TAKES THE LAKE",
    sub: `Final  Amber ${state.score[0]} — ${state.score[1]} Obsidian over ${ENDS} ends.`,
    hint: "Press R or New match for a rematch. The lanterns stay lit.",
  };
  setMessage(tied ? "Honours even. Sinta offers a rematch and hot ginger tea."
    : state.score[0] > state.score[1] ? "You out-curled the Surgeon. The dock erupts." : "Sinta bows. Study her guards and come back.");
  crowdSwell(true);
}

function restart() {
  state.end = 1;
  state.score = [0, 0];
  state.endScores = Array(ENDS).fill(null);
  state.hammer = 0;
  setMessage("End 1. Obsidian throws first; you hold the hammer.");
  startEnd();
}

// --- input ---------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}
canvas.addEventListener("pointermove", (event) => {
  state.mouse = canvasPoint(event);
  if (state.phase === "aim") {
    state.aimAngle = clamp(Math.atan2(state.mouse.y - SHEET.centerY, state.mouse.x - SHEET.hackX), -0.34, 0.34);
  }
});
canvas.addEventListener("pointerdown", (event) => {
  ensureAudio();
  state.mouse = canvasPoint(event);
  if (state.phase === "slide" && state.shotTeam === 0) state.sweeping = true;
});
window.addEventListener("pointerup", () => { state.sweeping = false; });
document.querySelectorAll("[data-call]").forEach((button) => {
  button.addEventListener("click", () => { ensureAudio(); applyCall(button.dataset.call); });
});
document.getElementById("curl-left").addEventListener("click", () => { state.curl = -1; });
document.getElementById("curl-right").addEventListener("click", () => { state.curl = 1; });
document.getElementById("release").addEventListener("click", () => {
  if (state.phase === "aim") release(0, state.aimAngle, weightToSpeed(state.weight), state.curl);
});
document.getElementById("restart").addEventListener("click", restart);
sweepButton.addEventListener("pointerdown", () => { if (state.phase === "slide") state.sweeping = true; });
sweepButton.addEventListener("pointerup", () => { state.sweeping = false; });

window.addEventListener("keydown", (event) => {
  if (event.repeat && event.code !== "Space") return;
  ensureAudio();
  if (event.code === "ArrowUp") state.weight = clamp(state.weight + 2, 5, 100);
  if (event.code === "ArrowDown") state.weight = clamp(state.weight - 2, 5, 100);
  if (event.code === "ArrowLeft") state.aimAngle = clamp(state.aimAngle - 0.006, -0.34, 0.34);
  if (event.code === "ArrowRight") state.aimAngle = clamp(state.aimAngle + 0.006, -0.34, 0.34);
  if (event.code === "KeyQ") state.curl = -1;
  if (event.code === "KeyE") state.curl = 1;
  if (event.code === "Digit1") applyCall("draw");
  if (event.code === "Digit2") applyCall("guard");
  if (event.code === "Digit3") applyCall("takeout");
  if (event.code === "Digit4") applyCall("freeze");
  if (event.code === "KeyR") restart();
  if (event.code === "Space") {
    event.preventDefault();
    if (state.phase === "slide" && state.shotTeam === 0) state.sweeping = true;
  }
  if (event.code === "Enter" && state.phase === "aim") {
    release(0, state.aimAngle, weightToSpeed(state.weight), state.curl);
  }
});
window.addEventListener("keyup", (event) => {
  if (event.code === "Space") state.sweeping = false;
});

// --- deterministic screenshot scenes -------------------------------------
function demoStone(team, x, y, angle = 0.6) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  state.stones.push(stone);
  return stone;
}
function setupShot(name) {
  state.end = 5;
  state.score = [4, 3];
  state.endScores = [2, -1, 0, 2, null, null];
  state.hammer = 0;
  state.remaining = [2, 2];
  state.stones = [];
  demoStone(1, 884, 318); demoStone(0, 922, 402); demoStone(1, 972, 300);
  demoStone(0, 1008, 392); demoStone(1, 1068, 318); demoStone(0, 1032, 352);
  demoStone(1, 1116, 414); demoStone(0, 958, 452);
  if (name === "cover" || name === "sweep") {
    state.phase = "slide";
    state.shotTeam = 0;
    state.sweeping = true;
    const thrown = demoStone(0, 760, 386, 1.2);
    thrown.vx = 210; thrown.vy = -26; thrown.spin = -1;
    state.thrown = thrown;
    state.trail = Array.from({ length: 34 }, (_, i) => ({
      x: 330 + i * 13, y: 352 + Math.sin(i / 5) * 16 + i * 0.7,
      angle: 0.08, alpha: 0.1 + i * 0.012,
    }));
    setMessage("End 5, hammer stone running: sweep bends it behind the guard!");
  } else if (name === "aim") {
    state.phase = "aim"; state.turn = 0; state.weight = 63; state.curl = -1;
    state.aimAngle = -0.035;
    setMessage("Your draw: broom wide, curl brings it back to the button.");
  } else if (name === "takeout") {
    state.phase = "slide";
    state.shotTeam = 0;
    state.sweeping = false;
    const thrown = demoStone(0, 998, 338, 2.1);
    thrown.vx = 150; thrown.vy = 34; thrown.spin = 1;
    state.thrown = thrown;
    state.sparks = Array.from({ length: 26 }, (_, i) => ({
      x: 1016 + Math.cos(i * 2.4) * (12 + i), y: 346 + Math.sin(i * 2.4) * (8 + i * 0.7),
      r: 2 + (i % 4), alpha: 0.95,
    }));
    state.trail = Array.from({ length: 30 }, (_, i) => ({
      x: 360 + i * 21, y: 330 + Math.sin(i / 6) * 9, angle: 0.03, alpha: 0.08 + i * 0.008,
    }));
    setMessage("Takeout! Amber hits and rolls to the button.");
  } else if (name === "end") {
    state.phase = "banner"; state.remaining = [0, 0];
    state.banner = {
      title: "END 5: AMBER +2",
      sub: "Score  Amber 6 — 3 Obsidian   ·   hammer: OBSIDIAN",
      hint: "One end left. Sinta needs three with the hammer.",
    };
    setMessage("Amber counts two. The dock lanterns swing.");
  }
}

// --- main loop -------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!state.demo) {
    if (state.phase === "aiAim") {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) release(1, state.aiPlan.angle, state.aiPlan.speed, state.aiPlan.curl);
    } else if (state.phase === "slide") {
      const aiSweeps = state.shotTeam === 1 && state.thrown
        && Math.hypot(state.thrown.vx, state.thrown.vy) < 190 && state.thrown.x > 620;
      const sweep = state.sweeping || aiSweeps ? 1 : 0;
      if (aiSweeps) state.sweeping = true;
      const events = stepStones(state.stones, dt, sweep, state.thrown);
      for (const hit of events) {
        clack(hit.power);
        for (let i = 0; i < 12; i++) {
          state.sparks.push({
            x: hit.x, y: hit.y, r: 1.5 + Math.random() * 2.5, alpha: 0.95,
            vx: (Math.random() - 0.5) * 190, vy: (Math.random() - 0.5) * 190,
          });
        }
        if (hit.power > 130) setMessage("Granite on granite! That takeout rang across the lake.");
      }
      if (state.thrown && Math.hypot(state.thrown.vx, state.thrown.vy) > 20) {
        state.trail.push({
          x: state.thrown.x - 18, y: state.thrown.y,
          angle: Math.atan2(state.thrown.vy, state.thrown.vx),
          alpha: sweep ? 0.5 : 0.16,
        });
        if (state.trail.length > 220) state.trail.shift();
      }
      const speed = state.thrown ? Math.hypot(state.thrown.vx, state.thrown.vy) : 0;
      setSlideAudio(speed, sweep > 0);
      sweepButton.classList.toggle("sweeping", sweep > 0);
      if (!anyMoving(state.stones)) {
        state.settleTimer += dt;
        if (state.settleTimer > 0.55) finishShot();
      }
    } else if (state.phase === "banner") {
      state.settleTimer -= dt;
      if (state.settleTimer <= 0) {
        if (state.end >= ENDS) finishMatch();
        else { state.end++; startEnd(); setMessage(`End ${state.end}. ${state.hammer === 0 ? "You hold the hammer." : "Sinta holds the hammer."}`); }
      }
    }
  }
  for (const spark of state.sparks) {
    spark.x += (spark.vx || 0) * dt; spark.y += (spark.vy || 0) * dt;
    spark.alpha -= dt * 1.8;
  }
  state.sparks = state.sparks.filter((s) => s.alpha > 0);
  render(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) { state.demo = true; setupShot(shot); }
else startEnd();
requestAnimationFrame(frame);
