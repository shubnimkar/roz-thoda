// Phones and the installed app never stay here
if (!matchMedia('(min-width: 900px) and (pointer: fine)').matches || matchMedia('(display-mode: standalone)').matches) location.replace('/?app');

// Each list is what public/planner.js really returns for that one limit, at the regular pace.
const NAMES = { seated_march: 'Seated march', mini_squats: 'Mini-squats', calf_raises: 'Calf raises', shoulder_roll: 'Shoulder rolls', elbow_bend: 'Elbow bends', wall_press_ups: 'Wall press-ups', seated_arm_raise: 'Seated arm raises', seated_heel_raise: 'Seated heel raises', seated_toe_raise: 'Seated toe raises', neck_turn: 'Neck turn', body_twist: 'Upper-body twist', chest_stretch: 'Seated arm opening', shoulder_blade_squeeze: 'Shoulder blade squeeze', wrist_turn: 'Palm turns', hand_open_close: 'Hand open and close', neck_tilt: 'Neck tilt', standing_neck_turn: 'Neck turn' };
const DAYS = [
  ['Only 3 minutes', 3, 'A short session that fits the time you have.', 'seated_march mini_squats calf_raises shoulder_roll elbow_bend'],
  ['Office clothes', 4, 'No moves that need loose clothes.', 'seated_march calf_raises wall_press_ups seated_arm_raise seated_heel_raise seated_toe_raise'],
  ['Sore knee', 4, 'The sore leg rests. Only the upper body moves.', 'neck_turn body_twist seated_arm_raise chest_stretch'],
  ['No chair', 4, 'Every move is done standing.', 'shoulder_blade_squeeze wrist_turn hand_open_close neck_tilt standing_neck_turn'],
];
const $ = (id) => document.getElementById(id);
const pose = (el, id) => { el.style.backgroundImage = `url(art/aparna-${id}.webp)`; return el; };
let timer;
function show(i) {
  const [, minutes, why, list] = DAYS[i], ids = list.split(' ');
  $('title').textContent = `Your ${minutes} minutes today`;
  $('why').textContent = why;
  $('moves').replaceChildren(...ids.map((id) => {
    const li = document.createElement('li'), art = pose(document.createElement('div'), id);
    art.className = 'pose';
    li.append(art, NAMES[id]);
    return li;
  }));
  [...$('chips').children].forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  clearInterval(timer);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let frame = 0; // each move plays through once, then rests
  timer = setInterval(() => { frame++; for (const art of $('moves').querySelectorAll('.pose')) art.style.backgroundPosition = `${(frame % 4) * 100 / 3}% 0`; if (frame === 4) clearInterval(timer); }, 600);
}
$('chips').append(...DAYS.map(([label], i) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick: () => show(i) })));
show(0);
