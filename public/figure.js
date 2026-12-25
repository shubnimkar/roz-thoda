// Draws the coach as SVG. Angles are in degrees from vertical.
const rad = (a) => (a * Math.PI) / 180;
const mix = (a, b, t) => a + (b - a) * t;
const up = ([x, y], len, a) => [x + len * Math.sin(rad(a)), y - len * Math.cos(rad(a))];
const down = ([x, y], len, a) => [x + len * Math.sin(rad(a)), y + len * Math.cos(rad(a))];
const f1 = (n) => n.toFixed(1);

// A limb: two circles of different sizes joined by straight sides
function limb(a, ra, b, rb, cls) {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const spread = Math.acos((ra - rb) / Math.hypot(b[0] - a[0], b[1] - a[1]));
  const on = (c, r, t) => `${f1(c[0] + r * Math.cos(t))} ${f1(c[1] + r * Math.sin(t))}`;
  const wide = spread > Math.PI / 2 ? 1 : 0;
  return `<path class="${cls}" d="M${on(a, ra, angle + spread)}L${on(b, rb, angle + spread)}A${rb} ${rb} 0 ${wide} 0 ${on(b, rb, angle - spread)}L${on(a, ra, angle - spread)}A${ra} ${ra} 0 ${1 - wide} 0 ${on(a, ra, angle + spread)}Z"/>`;
}
const at = ([x, y], angle, inner) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(angle)})">${inner}</g>`;

const THIGH = 52, SHIN = 50, TORSO = 60, UPPER = 34, FORE = 32;

// Where the elbow goes so that the hand reaches its target
function reach(shoulder, hand) {
  const dx = hand[0] - shoulder[0], dy = hand[1] - shoulder[1];
  const d = Math.min(Math.hypot(dx, dy), UPPER + FORE - 0.1);
  const bend = Math.acos((UPPER ** 2 + d ** 2 - FORE ** 2) / (2 * UPPER * d));
  const a = Math.atan2(dy, dx) + bend;
  const e = [shoulder[0] + UPPER * Math.cos(a), shoulder[1] + UPPER * Math.sin(a)];
  const w = Math.atan2(hand[1] - e[1], hand[0] - e[0]);
  return [e, [e[0] + FORE * Math.cos(w), e[1] + FORE * Math.sin(w)]];
}

const arm = (s, e, w, shade) => limb(e, 5, w, 3.8, `skin ${shade}`) + `<circle class="skin ${shade}" cx="${f1(w[0])}" cy="${f1(w[1])}" r="5.6"/>`
  + limb(s, 8, [mix(s[0], e[0], 0.8), mix(s[1], e[1], 0.8)], 7, `top ${shade || 'sleeve'}`);

const ground = (x, w) => `<path class="floor" d="M24 221H236"/><ellipse class="shadow" cx="${x}" cy="221" rx="${w}" ry="5"/>`;
const CHAIR = {
  behind: '<path class="chair" d="M46 216V96M46 178H96M94 180V216"/><rect class="pad" x="41" y="92" width="10" height="52" rx="5"/><rect class="pad" x="42" y="172" width="62" height="10" rx="5"/>',
  front: '<path class="chair" d="M170 216V98M170 164H216M214 166V216"/><rect class="pad" x="165" y="94" width="10" height="48" rx="5"/><rect class="pad" x="164" y="158" width="58" height="10" rx="5"/>',
};

const SHOE = '<path class="shoe" d="M-8 -6H5C8 -2 17 -2 19 3Q20 7 16 7H-6Q-10 7 -9 2Z"/>';
const HEAD = '<path class="skin" d="M-15 0C-15 -11 -8 -17 1 -17C10 -17 15 -11 15 -4L18.5 2Q19 4 15.5 4C15 12 9 16 2 16C-8 16 -15 9 -15 0Z"/>'
  + '<path class="hair" d="M14 -9C13 -19 4 -22 -4 -20C-15 -18 -20 -8 -17 3C-16 8 -13 11 -9 12C-10 6 -9 1 -5 -1C-5 -5 -3 -7 0 -8C5 -7 10 -7 14 -9Z"/>'
  + '<path class="skin far" d="M-6 1a3.5 4 0 1 0 5 -1Z"/><circle class="ink" cx="9" cy="-1" r="1.9"/><path class="line" d="M8 9Q11 10.5 13 8.5"/>';

const EAR = '<path class="skin far" d="M-6 1a3.5 4 0 1 0 5 -1Z"/>';
// Long hair in a bun, and a kurta over the hips
const BUN = '<circle class="hair" cx="-20" cy="5" r="8.5"/>';
const LONG_HAIR = '<path class="hair" d="M14 -9C13 -20 3 -23 -5 -21C-17 -18 -21 -7 -18 4C-16 12 -12 15 -8 15C-5 10 -7 3 -4 -2C1 -4 8 -6 14 -9Z"/>';

function side({ sit = 0, squat = 0, near = 0, far = 0, breath = 0, chair, working }, woman) {
  const ankle = [122, 209];
  const shin = mix(0, 16, squat);
  const thigh = mix(mix(0, 40, squat), 88, sit);
  const torso = mix(2, 18, squat);
  const hip = down(up(ankle, SHIN, shin), -THIGH, thigh);
  const shoulder = up(hip, TORSO + breath, torso);
  const head = up(shoulder, 31, torso + 4);

  const leg = (lift, dx, scale, shade) => {
    const k = down(hip, THIGH, thigh + 24 * lift);
    const a = down(k, SHIN, -shin);
    k[0] += dx / 2; a[0] += dx;
    const lit = working && (lift > 0.05 || (!sit && !shade));
    return at(a, 14 * lift, SHOE) + limb(k, 9.5 * scale, a, 6 * scale, `legs ${shade}`)
      + limb(hip, 13.5 * scale, k, 10 * scale, lit ? 'work' : `legs ${shade}`);
  };

  // Hands on the chair back when it is in front, on the seat when sitting, else by the side
  const chest = down(shoulder, 5, 0);
  const hand = chair === 'front' ? [170, 94] : [shoulder[0] + mix(8, 14, sit), shoulder[1] + mix(68, 64, sit)];
  const [e, w] = reach(chest, hand);
  const farChest = [chest[0] + 5, chest[1]];
  const [fe, fw] = reach(farChest, [hand[0] + 5, hand[1] - 1]);

  return ground(mix(126, 96, sit), mix(34, 52, sit)) + arm(farChest, fe, fw, 'far') + (CHAIR[chair] ?? '')
    + leg(far, -9, 0.9, 'far') + leg(near, 0, 1, '')
    + limb(shoulder, 6.5, up(shoulder, 17, torso + 4), 6, 'skin far')
    + limb(up(hip, 3, torso), 14.5, down(shoulder, 5, -torso), 14, 'top')
    + (woman ? limb(up(hip, 2, torso), 15, down(hip, 24, thigh), 14.5, 'top') : '')
    + at(head, torso * 0.5, `<g transform="scale(1.1)">${woman ? BUN + HEAD + LONG_HAIR + EAR : HEAD}</g>`) + arm(chest, e, w, '');
}

function front({ turn = 0, breath = 0, working }, woman) {
  const x = 130, y = -breath, away = Math.abs(turn), face = 9 * turn;
  const half = (s) => at([x + 23 * s, 212], 0, `<path class="shoe" d="M-9 5Q-9 -7 0 -7Q9 -7 9 5Q9 8 0 8Q-9 8 -9 5Z"/>`)
    + limb([x + 22 * s, 170], 10.5, [x + 23 * s, 204], 7, 'legs far') + limb([x + 12 * s, 154], 13, [x + 22 * s, 170], 12, 'legs')
    + arm([x + 24 * s, 93 + y], [x + 36 * s, 125 + y], [x + 24 * s, 156], '');
  const arrow = away > 0.05
    ? `<path class="arrow" opacity="${away.toFixed(2)}" transform="translate(${x} 0) scale(${Math.sign(turn)} 1)" d="M14 2Q34 6 40 28M31 22L40 31L48 21"/>` : '';
  const eye = (s) => `<circle class="ink" cx="${f1(face + 7 * s * (1 - 0.35 * away))}" cy="-1" r="2.1"/>`;
  // Turning hides the ear on that side and brings the other one round
  const ear = (s, show) => (show || !turn ? `<ellipse class="skin far" cx="${f1(s * (19 - 9 * away))}" cy="2" rx="4" ry="5"/>` : '');
  return ground(x, 50)
    + '<path class="chair" d="M96 216V100M164 216V100"/><rect class="pad" x="92" y="94" width="76" height="52" rx="8"/><rect class="pad" x="92" y="172" width="76" height="10" rx="5"/>'
    + `<path class="top" d="M${x - 20} ${84 + y}Q${x} ${78 + y} ${x + 20} ${84 + y}Q${x + 30} ${87 + y} ${x + 28} ${100 + y}L${x + 21} 156Q${x} 163 ${x - 21} 156L${x - 28} ${100 + y}Q${x - 30} ${87 + y} ${x - 20} ${84 + y}Z"/>`
    + half(-1) + half(1)
    + (woman ? `<path class="top" d="M${x - 21} 140H${x + 21}L${x + 31} 172Q${x} 179 ${x - 31} 172Z"/>` : '')
    + limb([x, 85 + y], 8, [x, 66 + y], 7, working ? 'work' : 'skin far')
    + at([x, 44 + y], 0,
      (woman ? `<circle class="hair" cx="${f1(-8 * turn)}" cy="-27" r="9"/><path class="hair" d="M-20 -4C-24 -20 -12 -28 0 -28C12 -28 24 -20 20 -4C22 6 20 14 16 17H-16C-20 14 -22 6 -20 -4Z"/>` : '')
      + ear(1, turn > 0) + ear(-1, turn < 0)
      + '<path class="skin" d="M-18 -3C-18 -15 -9 -20 0 -20C9 -20 18 -15 18 -3C18 11 10 21 0 21C-10 21 -18 11 -18 -3Z"/>' + ear(1, turn < 0) + ear(-1, turn > 0)
      + `<path class="hair" d="M-19 0C-23 -17 -13 -26 1 -25C15 -26 23 -16 19 0C17 -5 16 -8 ${f1(12 + 3 * turn)} -11C${f1(4 + 4 * turn)} -8 ${f1(-6 + 4 * turn)} -9 ${f1(-10 + 3 * turn)} -12C-15 -9 -17 -5 -19 0Z"/>`
      + eye(-1) + eye(1) + `<path class="line" d="M${f1(face + 4 * turn)} 4l${f1(1 + 2 * turn)} 4h-2.5M${f1(face - 4)} 12Q${f1(face)} 15 ${f1(face + 4)} 12"/>`)
    + arrow;
}

export const draw = (body, coach) => (body.front ? front : side)(body, coach === 'aparna');
