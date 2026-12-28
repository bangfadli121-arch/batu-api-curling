// Sheet geometry, teams and shot-call presets for Batu Api.
// The sheet runs left to right: hack, hog lines, house, back line.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = {
  left: 64, right: 1216, top: 118, bottom: 602,
  centerY: 360, hackX: 148, nearHogX: 338, farHogX: 838,
  teeX: 1036, backX: 1188, houseR: 152,
};
export const STONE_R = 17;
export const ENDS = 6;
export const STONES_PER_END = 8;
export const FRICTION = 54;          // px/s^2 on clean pebble
export const CURL_ACCEL = 9;        // late-slide lateral bend
export const TEAMS = [
  { id: 0, name: "AMBER", skip: "Raka (you)", handle: "#f59b23", dark: "#8a4b08", pale: "#ffd28a" },
  { id: 1, name: "OBSIDIAN", skip: "Sinta, the Surgeon", handle: "#7c4dff", dark: "#2c1660", pale: "#c9b8ff" },
];
export const CALLS = {
  draw:    { label: "DRAW",    weight: 63, curl: 1,  note: "Draw weight: settle on the button." },
  guard:   { label: "GUARD",   weight: 47, curl: 1,  note: "Guard weight: stop in front of the house." },
  takeout: { label: "TAKEOUT", weight: 92, curl: -1, note: "Takeout weight: hit, roll, and stay." },
  freeze:  { label: "FREEZE",  weight: 68, curl: 1,  note: "Freeze weight: kiss their shot stone." },
};
// Frost patches: rougher ice that grabs a slow stone.
export const FROST = [
  { x: 560, y: 252, rx: 118, ry: 42, grab: 1.35 },
  { x: 742, y: 468, rx: 132, ry: 46, grab: 1.28 },
  { x: 452, y: 452, rx: 92, ry: 34, grab: 1.22 },
];
// Weight 63 is true draw weight to the tee; 92 is a firm takeout.
export const weightToSpeed = (weight) => 140 + weight * 2.6;
export const speedForDistance = (distance) => Math.sqrt(2 * FRICTION * Math.max(0, distance));
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
