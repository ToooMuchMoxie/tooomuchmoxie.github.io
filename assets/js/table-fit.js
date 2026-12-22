// Where the Table sits in the hero, worked out from what the camera can see.
// Shared by the scene and by the framing check, so both use the same numbers.
export const FOV = 35;
export const CAM_Z = 11;
export const TILT_X = 0.42;   // tip the top toward the visitor, so the record on it shows
export const TURN_Y = 0.5;    // the head of the table turns away to the right
// The big gold record you see first: its radius and where it stands, in the same units.
export const BIG_RECORD = 2.55;
export const BIG_AT = [0, 0.15, 0];
export const PARALLAX = { rx: 0.06, ry: 0.12, cam: 0.3 };

// The assembled Table, chairs and record, in the scene's own units.
// Built in table-scene.js to these sizes.
export const BOX = { min: [-3.4, -1.95, -2.4], max: [3.4, 0.45, 1.6] }; // the Table, chairs and seated record
export const CENTER = BOX.min.map((v, i) => (v + BOX.max[i]) / 2);
export const RADIUS = Math.hypot(...BOX.max.map((v, i) => (v - BOX.min[i]) / 2));

// textRight: how far across the hero (0 to 1) the headline, tagline, numbers
// and buttons reach. The Table fits in the space to the right of them.
export function layout(aspect, heightPx, textRight = 0.56, stacked = aspect < 1.1) {
  const halfH = Math.tan((FOV / 2) * Math.PI / 180) * CAM_Z;
  const halfW = halfH * aspect;
  let r, x, y;
  if (stacked) {
    r = Math.min(halfW * 0.96, halfH * 0.36);
    x = 0;
    y = halfH * 0.5;
  } else {
    const left = Math.min(Math.max(textRight, 0.3), 0.56) + 0.02;
    const room = 0.96 - left;               // share of the width that is free
    const mid = left + room / 2;            // its middle, 0 to 1 across
    r = Math.min(halfH * (heightPx < 500 ? 0.78 : 0.84), room * halfW * 0.95);
    x = (mid * 2 - 1) * halfW;
    y = -halfH * 0.02;
  }
  // RADIUS is a loose sphere around the box; the real pieces fill less of it,
  // so they can be drawn larger. Checked against every vertex in Node.
  const k = stacked ? 1.12 : 1.18;
  return { stacked, x, y, s: (r / RADIUS) * k, halfW, halfH };
}
