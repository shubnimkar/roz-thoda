import { MOVES } from '../coach.js';
import { PAINTED } from '../painted.js';

const $ = (id) => document.getElementById(id);
const lines = await (await fetch('../lines.json')).json();
const places = { seat: 'Seated on chair', chair: 'Standing with chair support', wall: 'Standing at the wall', stand: 'Standing freely' };
const positions = ['0%', '33.333%', '66.667%', '100%'];
let coach = 'aparna';
let pose = 0;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const id of PAINTED) $('exercise').add(new Option(lines[id].en, id));
$('exercise').value = 'shoulder_roll';

function render() {
  const id = $('exercise').value;
  const name = coach === 'aparna' ? 'Aparna' : 'Shubh';
  $('position').textContent = places[MOVES[id].at];
  $('cue').textContent = lines[MOVES[id].cue].en;
  $('sprite').style.backgroundImage = `url(../art/${coach}-${id}.webp)`;
  $('sprite').style.backgroundPositionX = positions[pose];
  $('sprite').setAttribute('aria-label', `${name} demonstrates ${lines[id].en}`);
  $('status').textContent = `${name} · pose ${pose + 1} of 4 · ${Object.keys(MOVES).length} exercises`;
  $('play').textContent = playing ? 'Pause animation' : 'Play animation';
}

$('exercise').addEventListener('change', () => { pose = 0; render(); });
document.querySelectorAll('[data-coach]').forEach((button) => button.addEventListener('click', () => {
  coach = button.dataset.coach;
  document.querySelectorAll('[data-coach]').forEach((choice) => choice.setAttribute('aria-pressed', String(choice === button)));
  render();
}));
$('play').addEventListener('click', () => { playing = !playing; render(); });
setInterval(() => { if (playing) { pose = (pose + 1) % 4; render(); } }, 850);
render();
