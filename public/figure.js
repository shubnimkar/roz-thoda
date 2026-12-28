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

const arm = (s, e, w, shade, sleeve = `top ${shade || 'sleeve'}`, flat = false) => limb(e, 5, w, 3.8, `skin ${shade}`)
  + (flat ? limb([w[0] + 1, w[1] + 3], 4.4, [w[0] + 2.5, w[1] - 14], 3, `skin ${shade}`) : `<circle class="skin ${shade}" cx="${f1(w[0])}" cy="${f1(w[1])}" r="5.6"/>`)
  + limb(s, 8, [mix(s[0], e[0], 0.8), mix(s[1], e[1], 0.8)], 7, sleeve);

const ground = (x, w) => `<path class="floor" d="M24 221H236"/><ellipse class="shadow" cx="${x}" cy="221" rx="${w}" ry="5"/>`;
const CHAIR = {
  behind: '<path class="chair" d="M46 216V96M46 178H96M94 180V216"/><rect class="pad" x="41" y="92" width="10" height="52" rx="5"/><rect class="pad" x="42" y="172" width="62" height="10" rx="5"/>',
  front: '<path class="chair" d="M170 216V98M170 164H216M214 166V216"/><rect class="pad" x="165" y="94" width="10" height="48" rx="5"/><rect class="pad" x="164" y="158" width="58" height="10" rx="5"/>',
};

const WALL = 214;
// Things that go by while walking fade as they leave the picture, which is 20 to 240 wide.
// Clipped because on a wide screen the drawing area is wider than the picture
function passing(dx, left, right, inner) {
  const out = Math.max(20 - left - dx, right + dx - 240, 0);
  return out < 45 ? `<clipPath id="room"><path d="M20 -16H240V230H20Z"/></clipPath><g clip-path="url(#room)"><g transform="translate(${f1(dx)} 0)" opacity="${(1 - out / 45).toFixed(2)}">${inner}</g></g>` : '';
}

const SHOE = '<path class="shoe" d="M-8 -6H5C8 -2 17 -2 19 3Q20 7 16 7H-6Q-10 7 -9 2Z"/>';
const HEAD = '<path class="skin" d="M-15 0C-15 -11 -8 -17 1 -17C10 -17 15 -11 15 -4L18.5 2Q19 4 15.5 4C15 12 9 16 2 16C-8 16 -15 9 -15 0Z"/>'
  + '<path class="hair" d="M14 -9C13 -19 4 -22 -4 -20C-15 -18 -20 -8 -17 3C-16 8 -13 11 -9 12C-10 6 -9 1 -5 -1C-5 -5 -3 -7 0 -8C5 -7 10 -7 14 -9Z"/>'
  + '<path class="skin far" d="M-6 1a3.5 4 0 1 0 5 -1Z"/><circle class="ink" cx="9" cy="-1" r="1.9"/><path class="line" d="M8 9Q11 10.5 13 8.5"/>';

const EAR = '<path class="skin far" d="M-6 1a3.5 4 0 1 0 5 -1Z"/>';
// Long hair in a bun, and a kurta over the hips
const BUN = '<circle class="hair" cx="-20" cy="5" r="8.5"/>';
const LONG_HAIR = '<path class="hair" d="M14 -9C13 -20 3 -23 -5 -21C-17 -18 -21 -7 -18 4C-16 12 -12 15 -8 15C-5 10 -7 3 -4 -2C1 -4 8 -6 14 -9Z"/>';

// Heels up, toes flat on the floor
const TOES = '<path class="shoe" d="M5 -5C9 -2 17 -2 19 3Q20 7 16 7H5Z"/>';
const HEEL = '<path class="shoe" d="M-8 -6H5Q11 -4 14 0L12 7H-6Q-10 7 -9 2Z"/>';

function side(body, woman) {
  const { sit = 0, squat = 0, near = 0, far = 0, breath = 0, chair, working } = body;
  const exercise = body.exercise, excursion = body.progress ?? 0;
  const movingSide = body.side ? 'far' : '';
  const { kickNear = 0, kickFar = 0, toes = 0, rise } = body; // legs
  const { wallX, atWall = 0, hands = 0, press = 0 } = body; // at the wall
  const { chairX, grip = 1, face = 1, step = 0, stride = 0 } = body; // walking
  const heel = 42 * (rise ?? 0);
  const foot = [122 + 9 * atWall, 209];
  const ball = [foot[0] + 12, foot[1] + 6];
  const ankle = rise ? up(up(ball, 12, heel - 90), 6, heel) : foot;
  const lean = 6 * hands + 9 * press; // one straight line from the ankles up
  const shin = mix(0, 16, squat) + lean;
  const thigh = mix(mix(0, 40, squat), 88, sit) - lean;
  const torso = mix(2, 18, squat) + lean - 2 * hands;
  const hip = down(up(ankle, SHIN, shin), -THIGH, thigh);

  // Two legs half a step apart. The one on the ground sets how high the hips are
  const pace = (half) => {
    const a = 2 * Math.PI * (step + half);
    const flex = stride * (4 + 34 * Math.max(0, Math.cos(a)));
    return { swing: 15 * stride * Math.sin(a) + 0.45 * flex, flex };
  };
  const steps = [pace(0), pace(0.5)];
  if (stride) hip[1] = foot[1] - Math.max(...steps.map(({ swing, flex }) => THIGH * Math.cos(rad(swing)) + SHIN * Math.cos(rad(swing - flex))));

  const shoulder = up(hip, TORSO + breath, torso);
  const head = up(shoulder, 31, torso + 4);

  const leg = (lift, dx, scale, shade, kick, { swing, flex }) => {
    const marchPhase = Math.max(0, Math.min(1, 2 * (body.phase ?? 0) - (shade ? 1 : 0)));
    const active = exercise === 'supported_march' ? (1 - Math.cos(2 * Math.PI * marchPhase)) / 2 : shade === movingSide ? excursion : 0;
    let upper = mix(thigh + 24 * lift, 96, kick) + swing;
    let lower = mix(-shin, 96, kick) + swing - flex;
    if (exercise === 'seated_knee_extension') lower += 86 * active;
    if (exercise === 'supported_march') { upper += 52 * active; lower -= 18 * active; }
    if (exercise === 'standing_hip_extension') { upper -= 24 * active; lower -= 24 * active; }
    if (exercise === 'standing_knee_bend') lower -= 78 * active;
    const k = down(hip, THIGH, upper);
    const a = down(k, SHIN, lower);
    k[0] += dx / 2; a[0] += dx;
    const footRaise = ['seated_heel_raise', 'seated_toe_raise'].includes(exercise);
    const heelRaise = exercise === 'seated_heel_raise';
    const footAngle = footRaise ? (heelRaise ? 30 : -26) * excursion : 0;
    if (footRaise) {
      const [px, py] = heelRaise ? [14, 6] : [-6, 6];
      a[0] += px - (px * Math.cos(rad(footAngle)) - py * Math.sin(rad(footAngle)));
      a[1] += py - (px * Math.sin(rad(footAngle)) + py * Math.cos(rad(footAngle)));
    }
    const lit = working && (active > 0.05 || lift > 0.05 || (!sit && !shade && !atWall));
    const shoe = footRaise ? at(a, footAngle, SHOE) : rise ? at([ball[0] - 12 + dx, foot[1]], 0, TOES) + at(a, heel, HEEL) : at(a, mix(14 * lift, -80 + 32 * toes, kick) + 0.5 * flex, SHOE);
    // Calves do the work in heel raises and toe points, thighs in the rest, arms at the wall
    const calf = working && (footRaise || kick > 0.05 || (rise !== undefined && !shade));
    return shoe + limb(k, 9.5 * scale, a, 6 * scale, calf ? 'work' : `legs ${shade}`)
      + limb(hip, 13.5 * scale, k, 10 * scale, lit && !calf ? 'work' : `legs ${shade}`);
  };

  // Hands on the chair back when it is in front, on the seat when sitting, flat on the wall, else by the side
  const chest = down(shoulder, 5, 0);
  const swingArm = 14 * steps[1].swing / 15;
  const free = (dx) => [shoulder[0] + mix(8, 14, sit) + dx, shoulder[1] + mix(68, 64, sit)];
  const place = (dx) => {
    const to = wallX !== undefined && atWall === 1 ? [WALL - 5.5, 58] : chair === 'front' ? [170, 94] : null;
    const by = to && (to[0] === 170 ? grip : hands);
    const from = free(dx);
    return !to ? from : by === 1 ? to : [mix(from[0], to[0], by), mix(from[1], to[1], by)];
  };
  const hand = place(swingArm), farHand = place(-swingArm);
  const [e, w] = reach(chest, hand);
  const farChest = [chest[0] + 5, chest[1]];
  const [fe, fw] = reach(farChest, [farHand[0] + 5 * (1 - hands), farHand[1] - (1 - hands)]);
  const flat = hands > 0.95;
  const sleeve = atWall && working && !near ? 'work' : undefined;

  const walking = face !== 1 || chairX !== undefined;
  const turned = (inner) => (face === 1 ? inner : `<g transform="translate(${f1((foot[0] + 3) * (1 - face))} 0) scale(${face.toFixed(3)} 1)">${inner}</g>`);
  const seat = !walking ? CHAIR[chair] ?? '' : passing(chairX, ...(chair === 'front' ? [164, 222] : [41, 104]), CHAIR[chair]);
  const wall = wallX === undefined ? '' : passing(wallX, WALL, WALL + 12, `<path class="pad" d="M${WALL} -14h12V221h-12Z"/>`);

  const arrow = rise > 0.05 ? `<path class="arrow" opacity="${rise.toFixed(2)}" d="M88 208V178M79 187L88 177L97 187"/>` : '';

  return ground(mix(126, 96, sit) + 9 * atWall, mix(34, 52, sit)) + wall + (walking ? seat : '') + turned(arm(farChest, fe, fw, 'far', undefined, flat) + (walking ? '' : seat)
    + leg(far, -9, 0.9, 'far', kickFar, steps[1]) + leg(near, 0, 1, '', kickNear, steps[0])
    + limb(shoulder, 6.5, up(shoulder, 17, torso + 4), 6, 'skin far')
    + limb(up(hip, 3, torso), 14.5, down(shoulder, 5, -torso), 14, 'top')
    + (woman ? limb(up(hip, 2, torso), 15, down(hip, 24, thigh), 14.5, 'top') : '')
    + at(head, torso * 0.5, `<g transform="scale(1.1)">${woman ? BUN + HEAD + LONG_HAIR + EAR : HEAD}</g>`) + arm(chest, e, w, '', sleeve, flat)) + arrow;
}

const FOOT = '<path class="shoe" d="M-9 5Q-9 -7 0 -7Q9 -7 9 5Q9 8 0 8Q-9 8 -9 5Z"/>';

function headFront(turn, woman) {
  const away = Math.abs(turn), face = 9 * turn;
  const eye = (s) => `<circle class="ink" cx="${f1(face + 7 * s * (1 - 0.35 * away))}" cy="-1" r="2.1"/>`;
  // Turning hides the ear on that side and brings the other one round
  const ear = (s, show) => (show || !turn ? `<ellipse class="skin far" cx="${f1(s * (19 - 9 * away))}" cy="2" rx="4" ry="5"/>` : '');
  return (woman ? `<circle class="hair" cx="${f1(-8 * turn)}" cy="-27" r="9"/><path class="hair" d="M-20 -4C-24 -20 -12 -28 0 -28C12 -28 24 -20 20 -4C22 6 20 14 16 17H-16C-20 14 -22 6 -20 -4Z"/>` : '')
    + ear(1, turn > 0) + ear(-1, turn < 0)
    + '<path class="skin" d="M-18 -3C-18 -15 -9 -20 0 -20C9 -20 18 -15 18 -3C18 11 10 21 0 21C-10 21 -18 11 -18 -3Z"/>' + ear(1, turn < 0) + ear(-1, turn > 0)
    + `<path class="hair" d="M-19 0C-23 -17 -13 -26 1 -25C15 -26 23 -16 19 0C17 -5 16 -8 ${f1(12 + 3 * turn)} -11C${f1(4 + 4 * turn)} -8 ${f1(-6 + 4 * turn)} -9 ${f1(-10 + 3 * turn)} -12C-15 -9 -17 -5 -19 0Z"/>`
    + eye(-1) + eye(1) + `<path class="line" d="M${f1(face + 4 * turn)} 4l${f1(1 + 2 * turn)} 4h-2.5M${f1(face - 4)} 12Q${f1(face)} 15 ${f1(face + 4)} 12"/>`;
}

function front({ turn = 0, twist, hands = 0, breath = 0, working }, woman) {
  const x = 130, y = -breath, twisting = twist !== undefined;
  const yaw = rad(42 * (twist ?? 0));
  const c = Math.cos(yaw), sin = Math.sin(yaw);
  const round = (px, py, z) => [x + px * c + z * sin, py + y]; // seen from the front after turning about the spine
  const legs = (s) => at([x + 23 * s, 212], 0, FOOT)
    + limb([x + 22 * s, 170], 10.5, [x + 23 * s, 204], 7, 'legs far') + limb([x + 12 * s, 154], 13, [x + 22 * s, 170], 12, 'legs');
  const resting = (s) => arm([x + 24 * s, 93 + y], [x + 36 * s, 125 + y], [x + 24 * s, 156], '');
  // From the lap to the opposite shoulder
  const crossed = (s) => arm(round(23 * s, 94, 0), round(s * mix(36, 15, hands), mix(125, 119, hands), 24 * hands),
    round(s * mix(24, -17, hands), mix(156, 95, hands), 14 * hands), '');
  const half = (s) => legs(s) + (twisting ? '' : resting(s));
  const chest = (px) => f1(x + px * c + 5 * sin);
  const torso = twisting
    ? `<path class="${working ? 'work' : 'top'}" d="M${chest(-20)} ${84 + y}Q${chest(0)} ${78 + y} ${chest(20)} ${84 + y}Q${chest(30)} ${87 + y} ${chest(28)} ${100 + y}L${x + 21} 156Q${x} 163 ${x - 21} 156L${chest(-28)} ${100 + y}Q${chest(-30)} ${87 + y} ${chest(-20)} ${84 + y}Z"/>`
    : `<path class="top" d="M${x - 20} ${84 + y}Q${x} ${78 + y} ${x + 20} ${84 + y}Q${x + 30} ${87 + y} ${x + 28} ${100 + y}L${x + 21} 156Q${x} 163 ${x - 21} 156L${x - 28} ${100 + y}Q${x - 30} ${87 + y} ${x - 20} ${84 + y}Z"/>`;
  const sign = Math.sign(turn || twist);
  const away = Math.abs(turn || twist || 0);
  const arrow = away > 0.05
    ? `<path class="arrow" opacity="${away.toFixed(2)}" transform="translate(${x} 0) scale(${sign} 1)" d="${twisting ? 'M-26 180Q0 194 26 180M12 177L27 179L20 192' : 'M-24 6Q0 -12 24 4M10 5L25 5L20 -9'}"/>` : '';
  return ground(x, 50)
    + '<path class="chair" d="M96 216V100M164 216V100"/><rect class="pad" x="92" y="94" width="76" height="52" rx="8"/><rect class="pad" x="92" y="172" width="76" height="10" rx="5"/>'
    + torso + half(-1) + half(1)
    + (woman ? `<path class="top" d="M${x - 21} 140H${x + 21}L${x + 31} 172Q${x} 179 ${x - 31} 172Z"/>` : '')
    + limb([x, 85 + y], 8, [x, 66 + y], 7, working && !twisting ? 'work' : 'skin far')
    + at([x, 44 + y], 0, headFront(twist ?? turn, woman))
    + (twisting ? (twist > 0 ? crossed(1) + crossed(-1) : crossed(-1) + crossed(1)) : '')
    + arrow;
}

// Standing, seen from the front, with the chair in reach. bend is -1 to 1
function standing({ bend = 0, breath = 0, working }, woman) {
  const s = Math.sign(bend) || 1, much = Math.abs(bend), angle = 27 * bend;
  const hipX = -5 * bend;
  const about = (px, py, a = angle) => { // tilt about the small of the back
    const [dx, dy] = [px, py + 8 - breath];
    return [hipX + dx * Math.cos(rad(a)) - dy * Math.sin(rad(a)), -8 + dx * Math.sin(rad(a)) + dy * Math.cos(rad(a))];
  };
  const p = (px, py, a) => about(px, py, a).map(f1).join(' ');
  const leg = (d) => at([17 * d, 104], 0, FOOT) + limb([16 * d, 54], 10, [17 * d, 96], 6.5, 'legs far') + limb([hipX + 10 * d, 6], 12, [16 * d, 54], 10, 'legs');
  const side = (d) => {
    const bent = d === s ? much : 0, raised = d === s ? 0 : much;
    const from = about(24 * d, -60);
    const to = [d * (30 - 2 * bent - 6 * raised), 4 + 16 * bent - 10 * raised];
    const [e, w] = reach([-d * from[0], from[1]], [-d * to[0], to[1]]); // mirrored, so both elbows point out
    return arm(from, [-d * e[0], e[1]], [-d * w[0], w[1]], '');
  };
  const torso = `M${p(-20, -69)}Q${p(0, -75)} ${p(20, -69)}Q${p(30, -66)} ${p(28, -53)}Q${p(20, -22, angle * 0.6)} ${f1(hipX + 22)} 6Q${f1(hipX)} 13 ${f1(hipX - 22)} 6Q${p(-20, -22, angle * 0.6)} ${p(-28, -53)}Q${p(-30, -66)} ${p(-20, -69)}Z`;
  // The side being stretched
  const flank = working && much > 0.05
    ? `<path class="work" opacity="${Math.min(1, 3 * much).toFixed(2)}" d="M${p(-28 * s, -53)}Q${p(-20 * s, -22, angle * 0.6)} ${f1(hipX - 22 * s)} 6L${f1(hipX - 9 * s)} 9Q${p(-6 * s, -22, angle * 0.6)} ${p(-13 * s, -55)}Z"/>` : '';
  const arrow = much > 0.05 ? `<path class="arrow" opacity="${much.toFixed(2)}" d="M${62 * s} -46Q${70 * s} -28 ${64 * s} -8M${54 * s} -16L${63 * s} -5L${74 * s} -13"/>` : '';
  return ground(146, 40)
    + '<path class="chair" d="M30 216V116M74 216V116"/><rect class="pad" x="26" y="110" width="52" height="42" rx="7"/><rect class="pad" x="26" y="172" width="52" height="10" rx="5"/>'
    + `<g transform="translate(146 119.6) scale(0.9)">${leg(-1)}${leg(1)}<path class="top" d="${torso}"/>`
    + (woman ? `<path class="top" d="M${f1(hipX - 22)} -4H${f1(hipX + 22)}L30 34Q0 41 -30 34Z"/>` : '')
    + flank + limb(about(0, -68), 8, about(0, -87), 7, 'skin far') + at(about(0, -109 + 4 * much), angle * 1.1, headFront(0, woman))
    + `${side(-s)}${side(s)}${arrow}</g>`;
}

// A front view makes shoulder, hand and sideways leg movements readable.
function exerciseFront(body, woman) {
  const { exercise, progress: m = 0, phase = 0, side: activeSide = 0, ready = 1, working, sit = 0 } = body;
  const x = 130, seated = sit > 0.5;
  const supported = exercise === 'standing_hip_abduction';
  const hipY = supported ? 130 : mix(126, 154, sit);
  const shoulderY = hipY - 63;
  const direction = body.direction ?? (activeSide ? -1 : 1);
  const bending = exercise === 'seated_side_bend' ? 18 * m * direction : 0;
  const neckAngle = exercise === 'neck_tilt' ? 19 * m * direction : 0;
  const headTurn = exercise === 'standing_neck_turn' ? m * direction : 0;
  const rotated = (px, py) => {
    const dx = px - x, dy = py - hipY;
    return [x + dx * Math.cos(rad(bending)) - dy * Math.sin(rad(bending)), hipY + dx * Math.sin(rad(bending)) + dy * Math.cos(rad(bending))];
  };
  const pt = (px, py) => rotated(px, py).map(f1).join(' ');
  const leg = (s) => {
    const moving = exercise === 'standing_hip_abduction' && s === (activeSide ? -1 : 1);
    const spread = moving ? 27 * m : 0;
    const hip = [x + 12 * s, hipY];
    const standingKnee = down(hip, 43, s * spread);
    const knee = [mix(standingKnee[0], x + 22 * s, sit), mix(standingKnee[1], 170, sit)];
    const standingAnkle = down([x + 12 * s, supported ? 130 : 126], 80, s * spread);
    const ankle = [mix(standingAnkle[0], x + 23 * s, sit), mix(standingAnkle[1], 205, sit)];
    return at([ankle[0], ankle[1] + 7], -s * spread * 0.3, FOOT)
      + limb(knee, 10, ankle, 6.5, moving && working && m > 0.05 ? 'work' : 'legs far')
      + limb(hip, 13, knee, 10.5, moving && working && m > 0.05 ? 'work' : 'legs');
  };
  const armParts = (s) => {
    const roll = exercise === 'shoulder_roll';
    const squeeze = exercise === 'shoulder_blade_squeeze';
    const rolling = roll ? 2 * Math.PI * phase * phase * (3 - 2 * phase) : 0;
    const shoulder = rotated(x + s * (24 + (squeeze ? 4 * m : 0) + (roll ? 3 * Math.sin(rolling) * ready : 0)), shoulderY - (roll ? 6 * m : 0));
    let elbow = down(shoulder, UPPER, 12 * s);
    let wrist = down(elbow, FORE, -12 * s);
    if (exercise === 'seated_arm_raise') {
      elbow = down(shoulder, UPPER, s * (12 + 143 * m));
      wrist = down(elbow, FORE, s * (4 + 150 * m));
    } else if (exercise === 'chest_stretch') {
      elbow = down(shoulder, UPPER, s * (12 + 70 * m));
      wrist = down(elbow, FORE, s * (-12 + 170 * m));
    } else if (squeeze) {
      elbow = down(shoulder, UPPER, s * (12 + 4 * m));
      wrist = down(elbow, FORE, s * (-12 - 70 * m));
    } else if (exercise === 'elbow_bend') {
      wrist = down(elbow, FORE, s * (-12 - 138 * m));
    } else if (['wrist_turn', 'hand_open_close'].includes(exercise)) {
      elbow = down(shoulder, UPPER, 12 * s);
      wrist = down(elbow, FORE, s * (-12 - 75 * ready));
    } else if (exercise === 'seated_side_bend') {
      wrist = [x + 28 * s, hipY + 4 + s * direction * 14 * m];
      elbow = [mix(shoulder[0], wrist[0], 0.5) + 9 * s, mix(shoulder[1], wrist[1], 0.5)];
    }
    if (supported) {
      wrist = [130 + 32 * s, 109];
      [elbow, wrist] = reach(shoulder, wrist);
    }
    return arm(shoulder, elbow, wrist, '', working && exercise !== 'standing_neck_turn' && (m > 0.05 || roll) ? 'work' : undefined);
  };
  const chair = sit > 0
    ? '<path class="chair" d="M96 216V100M164 216V100"/><rect class="pad" x="92" y="94" width="76" height="52" rx="8"/><rect class="pad" x="92" y="172" width="76" height="10" rx="5"/>'
    : supported ? '<path class="chair" d="M92 216V110M168 216V110"/><rect class="pad" x="87" y="104" width="86" height="12" rx="6"/><rect class="pad" x="88" y="165" width="84" height="10" rx="5"/>' : '';
  const torso = `<path class="${working && exercise === 'chest_stretch' ? 'work' : 'top'}" d="M${pt(x - 20, shoulderY - 9)}Q${pt(x, shoulderY - 15)} ${pt(x + 20, shoulderY - 9)}Q${pt(x + 30, shoulderY - 6)} ${pt(x + 28, shoulderY + 7)}L${pt(x + 21, hipY)}Q${pt(x, hipY + 7)} ${pt(x - 21, hipY)}L${pt(x - 28, shoulderY + 7)}Q${pt(x - 30, shoulderY - 6)} ${pt(x - 20, shoulderY - 9)}Z"/>`;
  const kurta = woman ? `<path class="top" d="M${pt(x - 21, hipY - 14)}L${pt(x + 21, hipY - 14)}L${pt(x + 30, hipY + 18)}Q${pt(x, hipY + 25)} ${pt(x - 30, hipY + 18)}Z"/>` : '';
  const handDetail = ['wrist_turn', 'hand_open_close'].includes(exercise) ? handInset(exercise, m, shoulderY, ready) : '';
  const seat = sit > 0 ? `<g opacity="${f1(sit)}">${chair}</g>` : '';
  return ground(x, mix(48, 50, sit)) + seat + leg(-1) + leg(1) + torso + kurta + (supported ? chair : '')
    + limb(rotated(x, shoulderY - 8), 8, rotated(x, shoulderY - 27), 7, working && ['neck_tilt', 'standing_neck_turn'].includes(exercise) ? 'work' : 'skin far')
    + at(rotated(x, shoulderY - (supported ? 49 : mix(43, 49, sit))), bending + neckAngle, headFront(headTurn, woman))
    + armParts(-1) + armParts(1) + handDetail;
}

// Small finger movements get a close-up instead of exaggerated whole-arm motion.
function handInset(exercise, m, shoulderY, ready) {
  const open = exercise === 'hand_open_close' ? 1 - m : 1;
  const turn = exercise === 'wrist_turn' ? 1 - 2 * m : 1;
  const palmWidth = exercise === 'wrist_turn' ? 0.3 + 0.7 * Math.abs(turn) : 1;
  const fingers = [-7, -2, 3, 8].map((dx, i) => {
    const length = [14, 18, 16, 12][i] * open;
    return limb([dx, -3], 2.3, [dx + (i - 1.5) * 1.6 * open, -7 - length], 2, 'skin');
  }).join('');
  const wrist = down(down([154, shoulderY], UPPER, 12), FORE, -12 - 75 * ready);
  return `<path class="line" opacity="0.4" d="M${wrist.map(f1).join(' ')}L188 90"/><circle class="pad" cx="209" cy="66" r="30"/>`
    + at([209, 73], 0, `<g transform="scale(${f1(palmWidth)} 1)">${limb([-2, 20], 5, [-2, 7], 5, 'skin far')}${fingers}<rect class="skin" x="-10" y="-7" width="21" height="22" rx="7"/>${limb([turn < 0 ? -9 : 9, 8], 3.5, [turn < 0 ? -16 : 16, -3 - 3 * open], 2.8, 'skin')}${exercise === 'hand_open_close' ? `<path class="line" opacity="${f1(m)}" d="M-7 -2H7M-6 3H6"/>` : `<path class="line" opacity="${f1(Math.max(0, turn))}" d="M-5 3Q0 9 5 3M-4 0L3 -2"/>`}</g>`);
}

const SIDE_EXERCISES = new Set(['seated_knee_extension', 'seated_heel_raise', 'seated_toe_raise', 'supported_march', 'standing_hip_extension', 'standing_knee_bend']);

export const draw = (body, coach) => {
  const woman = coach === 'aparna';
  if (body.front && body.sit !== undefined && !body.exercise) return exerciseFront(body, woman);
  if (body.exercise) return (SIDE_EXERCISES.has(body.exercise) ? side : exerciseFront)(body, woman);
  return (body.front ? front : body.bend === undefined ? side : standing)(body, woman);
};
