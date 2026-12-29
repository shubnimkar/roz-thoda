const $ = (id) => document.getElementById(id);
let coach = 'aparna';
let pace = 'regular';
let paused = false;
let elapsed = 0;
let last = performance.now();
const positions = ['0%', '33.333%', '66.667%', '100%'];

function frame(now) {
  const delta = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!paused) elapsed += delta;
  const secondsPerRep = pace === 'gentle' ? 5 : 3.6;
  const repetitions = pace === 'gentle' ? 4 : 5;
  const total = secondsPerRep * repetitions;
  elapsed %= total;
  const rep = Math.floor(elapsed / secondsPerRep);
  const phase = (elapsed % secondsPerRep) / secondsPerRep;
  const pose = Math.min(3, Math.floor(phase * 4));
  $('coach-art').style.backgroundPositionX = positions[pose];
  $('halo').dataset.pose = pose;
  $('count').textContent = String(rep + 1).padStart(2, '0');
  $('count-label').innerHTML = `of ${repetitions} repetitions<br>at your pace`;
  $('progress-fill').style.width = `${100 * elapsed / total}%`;
  requestAnimationFrame(frame);
}

document.querySelectorAll('[data-coach-choice]').forEach((button) => button.addEventListener('click', () => {
  coach = button.dataset.coachChoice;
  document.querySelectorAll('[data-coach-choice]').forEach((choice) => choice.setAttribute('aria-pressed', String(choice === button)));
  $('coach-name').textContent = coach === 'aparna' ? 'Aparna' : 'Shubh';
  $('coach-art').dataset.coach = coach;
  $('coach-art').setAttribute('aria-label', `${coach === 'aparna' ? 'Aparna' : 'Shubh'} demonstrates a standing shoulder roll`);
}));

$('pace').addEventListener('change', (event) => { pace = event.target.value; elapsed = 0; });
$('pause').addEventListener('click', () => {
  paused = !paused;
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  $('cue').textContent = paused ? 'Paused. Take your time.' : 'Roll your shoulders gently. Stop if it hurts.';
});
$('hurt').addEventListener('click', () => {
  paused = true;
  $('pause').textContent = 'Resume';
  $('cue').textContent = 'Preview paused. In the app, we would ask where it hurts.';
});
requestAnimationFrame(frame);
