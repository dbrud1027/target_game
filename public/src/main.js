// 입력, 화면 전환, 최고 기록, 게임 루프.
import { Aim } from './aim.js';
import { Ambience } from './ambience.js';
import { Sound } from './audio.js';
import { FloorCamera, browserZoom, wheelNotches } from './camera.js';
import { DOT, FLOOR, ROOMS, RULES, TICK, VIEW } from './config.js';
import { Director } from './director.js';
import { Ending } from './ending.js';
import { partCenter } from './geometry.js';
import { Guide } from './guide.js';
import { loadImages } from './images.js';
import { setup as setupLight } from './light.js';
import { setupOptions } from './options.js';
import { isCulprit, render } from './render.js';
import { createGame, shoot, staffAlive, step, timeLeft } from './sim.js';
import { load, loadNumber, save } from './storage.js';
import { Title } from './title.js';
import { fitView, screenToWorld, worldToScreen } from './viewport.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const debug = query.has('debug');
const canvas = $('stage');
const ctx = canvas.getContext('2d', { alpha: false });
const windowed = query.has('windowed'); // 개발용: 전체화면과 마우스 고정을 쓰지 않는다

let best = Math.trunc(loadNumber('best', 1, 999, 0)); // 망가진 값은 없는 것으로 본다
let bestBefore = best; // 이번 도전을 시작할 때의 최고 기록
let screen = 'title'; // title | guide | options | playing | pause | ending | result
let optionsFrom = 'title'; // 옵션을 닫으면 돌아갈 화면
let view;
let dpr = 1;
let game;
let camera;
let debt = 0; // 아직 계산하지 않은 시간
let last = performance.now();
let clock = 0;
let curtain = 0; // 타이틀에서 넘어온 뒤 걷히는 어둠
let startedAt = 0;
let pausedAt = 0;
let shownAt = 0; // 화면이 바뀐 시각
let pressedAt = 0; // 버튼을 누른 시각
let armedAt = 0; // 이 시각 전의 클릭은 버튼을 누르던 클릭으로 보고 쏘지 않는다
const aim = new Aim(canvas);
const sound = new Sound();
const director = new Director(sound);
const ambience = new Ambience(sound);
const title = new Title();
const ending = new Ending(sound);

function saveBest(level) {
  if (level <= best) return;
  best = level;
  save('best', best);
}

// ───────────── 화면 ─────────────

function resize() {
  dpr = devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  view = fitView(innerWidth, innerHeight);
  // 건물 옆 여백이 좁은 화면(16:10 등)에서는 HUD 를 위쪽 띠로 옮겨 계단의 괴물을 가리지 않게 한다
  document.body.classList.toggle('narrow', (view.w - FLOOR.w) / 2 < 50);
  document.documentElement.style.setProperty('--u', `${view.scale}px`);
  document.documentElement.style.setProperty('--top', `${view.top}px`);
  title.place(view, { start: $('start'), option: $('option') });
}

function show(next) {
  screen = next;
  const overlay = next !== 'playing' && next !== 'ending';
  if (overlay) aim.release();
  $('screen').hidden = !overlay;
  $('screen').classList.toggle('clear', next === 'title' || next === 'result');
  for (const el of document.querySelectorAll('[data-screen]')) el.hidden = el.dataset.screen !== next;
  $('hud').hidden = next === 'guide' || onTitle();
  document.body.classList.toggle('playing', !overlay);
  document.body.classList.toggle('ending', next === 'ending' || next === 'result'); // 게임 정보가 사라지고 연출만 남는다
  shownAt = performance.now();
  // 옵션 창에서는 열기 전의 소리가 그대로 이어진다. 게임 방법의 소리는 화면이 다 밝아진 뒤에 시작한다(gameFrame)
  if (next !== 'guide') sound.scene({ ending: 'playing', result: 'silence' }[next] ?? next);
}

// 타이틀 그림이 보이는 화면인가
const onTitle = () => screen === 'title' || (screen === 'options' && optionsFrom === 'title');

function newGame() {
  // 시작 레벨과 시드 지정은 테스트용(?debug=1)일 때만 듣는다
  const level = debug ? Math.max(1, Math.trunc(Number(query.get('level'))) || 1) : 1;
  const seed = (debug && Number(query.get('seed'))) || Math.floor(Math.random() * 2 ** 31);
  game = createGame({ level, seed });
  camera = new FloorCamera(game.floors.length, Math.floor(game.floors.length / 2));
  director.reset();
  ambience.reset();
  ending.reset();
  debt = 0;
  $('hud-feed').replaceChildren();
  $('banner').replaceChildren();
}

const roomName = (floor) => ROOMS[floor % ROOMS.length].name;
const minutes = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function showRecord() {
  $('title-best').textContent = best > 0 ? `최고 기록: 레벨 ${best}` : '';
}

function showTitle() {
  newGame();
  title.reset();
  $('screen').classList.remove('shot');
  showRecord();
  show('title');
}

// START 를 쏜 뒤 나오는 게임 방법. 뒤에서는 아직 평화롭게 야근 중이다
function showGuide() {
  newGame();
  game.nextInfection = Infinity;
  guide.show(0);
  show('guide');
  curtain = 1;
  enterFullscreen();
  $('guide-start').focus({ focusVisible: false });
}

function openOptions() {
  optionsFrom = screen;
  refreshOptions();
  show('options');
}

// START 버튼을 쏜다. 총알 자국이 남고 사무실 불이 모두 나간 뒤 게임 방법으로 넘어간다
function shootStart(e) {
  const box = $('start').getBoundingClientRect();
  const dots = DOT / view.scale;
  // 키보드로 눌렀으면 한가운데를 쏜 것으로 본다
  const at = e.detail ? [e.clientX - box.left, e.clientY - box.top] : [box.width / 2, box.height / 2];
  if (!title.fire(at[0] * dots, at[1] * dots)) return;
  $('screen').classList.add('shot');
  sound.bang();
}

function start() {
  bestBefore = best;
  newGame();
  show('playing');
  startedAt = performance.now();
  armedAt = startedAt + 350;
  holdMouse();
  enterFullscreen();
  banner(`레벨 ${game.params.level}`, `${minutes(game.params.duration)} 동안 버티세요`);
}

function showResult() {
  const { reason } = game.over;
  const { level } = game.params;
  saveBest(level);
  $('result-level').textContent = `레벨 ${level}`;
  $('result-reason').textContent = {
    wiped: '야근하던 직원이 모두 사라졌습니다.',
    mistakes: `사람을 ${RULES.mistakesToLose}명 쐈습니다.`,
  }[reason];
  const stats = [
    ['버틴 시간', minutes(game.totalTime)],
    ['쌓은 층', `${game.floors.length}층`],
    ['괴물 처치', game.kills],
  ];
  $('result-stats').replaceChildren(
    ...stats.map(([name, value]) => {
      const cell = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = name;
      dd.textContent = value;
      cell.append(dt, dd);
      return cell;
    }),
  );
  $('result-best').textContent = level > bestBefore ? '최고 기록 갱신' : `최고 기록: 레벨 ${best}`;
  show('result');
  // 연사하던 클릭이 결과 화면 버튼을 누르지 않게 잠깐 잠근다.
  const buttons = $('screen').querySelectorAll('[data-screen="result"] button');
  for (const b of buttons) b.disabled = true;
  setTimeout(() => buttons.forEach((b) => (b.disabled = false)), 600);
}

// ───────────── HUD ─────────────

function setText(el, value) {
  if (el.textContent !== String(value)) el.textContent = value;
}

function updateHud() {
  const left = Math.ceil(timeLeft(game) - 1e-6);
  setText($('hud-time'), minutes(left));
  $('hud-time').classList.toggle('urgent', left <= 15 && game.phase === 'play');
  setText($('hud-level'), game.params.level);
  setText($('hud-alive'), staffAlive(game));
  setText($('hud-kills'), game.kills);

  const lives = $('hud-mistakes');
  while (lives.children.length < RULES.mistakesToLose) lives.append(document.createElement('i'));
  [...lives.children].forEach((el, i) => el.classList.toggle('used', i < game.mistakes));
  lives.setAttribute('aria-label', `${RULES.mistakesToLose}번 중 ${game.mistakes}번`);

  const list = $('hud-floors');
  list.style.setProperty('--rows', game.floors.length);
  while (list.children.length > game.floors.length) list.lastChild.remove();
  while (list.children.length < game.floors.length) list.append(document.createElement('li'));
  game.floors.forEach((f, i) => {
    const li = list.children[i];
    setText(li, `${i + 1}F`);
    const state = [
      i === Math.round(camera.position) && 'here',
      f.status !== 'open' ? 'sealed' : f.devastated && 'ruined',
      game.actors.some((a) => a.area && a.floor === i) && 'alarm',
      game.actors.some((a) => a.floor === i && isCulprit(game, a)) && 'culprit',
    ];
    const name = state.filter(Boolean).join(' ');
    if (li.className !== name) li.className = name;
  });
}

function feed(message, tone = '') {
  const li = document.createElement('li');
  li.textContent = message;
  li.className = tone;
  li.addEventListener('animationend', () => li.remove());
  const list = $('hud-feed');
  list.append(li);
  while (list.children.length > 4) list.firstChild.remove();
}

function banner(title, detail) {
  const box = document.createElement('div');
  const strong = document.createElement('strong');
  const span = document.createElement('span');
  strong.textContent = title;
  span.textContent = detail;
  box.append(strong, span);
  box.addEventListener('animationend', () => box.remove());
  $('banner').replaceChildren(box);
}

function announce(event) {
  const floor = `${event.floor + 1}층`;
  switch (event.type) {
    case 'shot':
      if (event.kind === 'human') feed(`사람을 쐈습니다 (${game.mistakes}/${RULES.mistakesToLose})`, 'bad');
      break;
    case 'charge':
      feed(`${floor} 괴물이 폭주하려 합니다`, 'bad');
      break;
    case 'blast':
      if (event.victims > 0) feed(`${floor} 폭주: 직원 ${event.victims}명 사망`, 'bad');
      break;
    case 'devastated':
      if (event.culprit !== null) feed(`${floor} 초토화: 마지막 직원을 죽인 괴물을 잡으세요`, 'bad');
      break;
    case 'shutterClosed':
      if (event.trapped > 0) feed(`${floor} 셔터로 괴물 ${event.trapped}마리 처치`, 'good');
      break;
    case 'restored':
      feed(`${floor} 복구: 새 직원 ${event.count}명 출근`, 'good');
      break;
    case 'over':
      $('hud-feed').replaceChildren();
      $('banner').replaceChildren();
      break;
    case 'levelUp':
      saveBest(event.level); // 도중에 나가거나 창을 닫아도 남도록 오를 때마다 저장한다
      camera.floors = game.floors.length;
      camera.target = event.floor;
      $('hud-feed').replaceChildren();
      banner(`레벨 ${event.level}`, `${event.floor + 1}층 ${roomName(event.floor)} 증축 · ${minutes(game.params.duration)} 버티기`);
      break;
  }
}

// ───────────── 입력 ─────────────

// 전체화면으로 할지는 유저가 고른다. 처음 값은 켜짐
const fullscreen = {
  on: load('fullscreen') !== '0',
  set(on) {
    this.on = on;
    save('fullscreen', on ? 1 : 0);
    if (on) enterFullscreen();
    else if (document.fullscreenElement) document.exitFullscreen();
  },
};

function enterFullscreen() {
  if (windowed || !fullscreen.on || document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.().catch(() => {}); // 막혀도 창 모드로 계속한다. 다음 버튼 클릭 때 다시 시도
}

// 전체화면 요청이 클릭 권한을 써 버리므로 항상 그보다 먼저 부른다
function holdMouse(fresh = true) {
  if (!windowed) aim.lock(fresh);
}

function pause() {
  if (screen !== 'playing') return;
  pausedAt = performance.now();
  show('pause');
}

function resume() {
  show('playing');
  startedAt = performance.now();
  armedAt = startedAt + 350;
  holdMouse();
  enterFullscreen();
}

addEventListener('resize', resize);
// 다른 창으로 가 있는 동안에는 게임도 소리도 멈춘다
addEventListener('blur', () => {
  pause();
  sound.suspend();
});
addEventListener('focus', () => sound.resume());
document.addEventListener('visibilitychange', () => (document.hidden ? sound.suspend() : sound.resume()));
// 브라우저는 무언가를 누른 뒤에만 소리를 허용한다. 버튼보다 먼저 받아, 처음 누른 START 의 총성부터 들리게 한다
for (const type of ['pointerdown', 'keydown', 'click']) addEventListener(type, () => sound.start(), { capture: true });
// 모든 버튼은 커서가 닿을 때와 누를 때 소리를 낸다. START 를 누르면 대신 총성이 난다
let hovered = null;
addEventListener('pointerover', (e) => {
  const button = e.target.closest?.('button') ?? null;
  if (button === hovered) return;
  hovered = button;
  // 화면이 바뀌어 커서 밑에 새 버튼이 온 것은 가리킨 것으로 치지 않는다
  if (button && !button.disabled && performance.now() - Math.max(shownAt, pressedAt) > 200) sound.hover();
});
addEventListener('click', (e) => {
  const button = e.target.closest?.('button');
  if (!button || button.id === 'start') return;
  pressedAt = performance.now();
  sound.press();
  if (button.closest('[data-screen="guide"]') && button.id !== 'guide-start') sound.page();
});
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) pause(); // 전체화면에서 ESC 를 누르면 브라우저가 전체화면부터 끈다
});
// 붙잡아 둔 마우스를 ESC 로 놓으면 멈춘다. 전체화면으로 바뀌면서 풀린 것이면 다시 붙잡는다
document.addEventListener('pointerlockchange', () => {
  if (aim.locked || screen !== 'playing') return;
  if (performance.now() - startedAt < 1000) holdMouse(false);
  else pause();
});
// 새 층이 쌓이는 동안은 층 이동과 사격을 막는다. 연출이 끝나면 새 층을 보고 있는 상태에서 이어진다
const building = () => game?.phase === 'build';
const moveAim = (e) =>
  aim.move(e, { left: 0, right: innerWidth - 1, top: view?.top ?? 0, bottom: innerHeight - 1 - (view?.top ?? 0) }, screen === 'playing');
addEventListener('pointermove', moveAim);
addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (screen === 'playing' && !building()) camera.wheel(wheelNotches(e, window.top === window ? browserZoom(window) : 1), performance.now() / 1000);
  },
  { passive: false },
);
// pointerdown 은 다른 버튼이 이미 눌려 있으면 오지 않아 연사가 씹히므로 mousedown 을 쓴다
canvas.addEventListener('mousedown', (e) => {
  if (screen !== 'playing' || e.button !== 0 || building() || performance.now() < armedAt) return;
  if (!aim.locked) {
    moveAim(e);
    holdMouse(false);
  }
  if (aim.y < view.top || aim.y > view.top + VIEW.h * view.scale) return; // 화면 밖 검은 띠
  // 화면이 흔들린 만큼 되돌려, 흔들리는 중에도 보이는 곳에 맞는다
  const { x, y } = director.offset;
  const target = screenToWorld(view, camera.position, aim.x - x * view.scale, aim.y - y * view.scale);
  shoot(game, target.x, target.y);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (screen === 'playing') pause();
    else if (screen === 'options') show(optionsFrom);
    // 전체화면 복귀는 브라우저가 클릭에만 허용하므로, 창 모드일 때만 ESC 로 바로 이어 한다
    else if (screen === 'pause' && (windowed || !fullscreen.on) && performance.now() - pausedAt > 300) resume();
  } else if (e.code === 'KeyM') {
    sound.setMuted(!sound.muted);
    feed(sound.muted ? '소리 끔' : '소리 켬');
    refreshOptions();
  } else if (e.code === 'KeyF') {
    fullscreen.set(!document.fullscreenElement);
    refreshOptions();
  } else if (screen === 'guide' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
    guide.turn(e.code === 'ArrowLeft' ? -1 : 1);
    sound.page();
  }
});
const guide = new Guide();
const refreshOptions = setupOptions({
  aim,
  sound,
  fullscreen,
});
$('start').addEventListener('click', shootStart);
$('option').addEventListener('click', () => !title.shot && openOptions());
$('opt-close').addEventListener('click', () => show(optionsFrom));
$('guide-start').addEventListener('click', start);
$('pause-options').addEventListener('click', openOptions);
$('resume').addEventListener('click', resume);
$('pause-quit').addEventListener('click', showTitle);
$('result-quit').addEventListener('click', showTitle);

// ───────────── 루프 ─────────────

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (onTitle()) titleFrame(dt);
  else gameFrame(dt);
  requestAnimationFrame(frame);
}

function titleFrame(dt) {
  const hover = screen === 'title' && ['start', 'option'].find((id) => $(id).matches(':hover, :focus-visible'));
  if (title.update(dt)) showGuide();
  else title.draw(ctx, view, dpr, hover);
  if (!title.shot) ambience.title(dt);
}

function gameFrame(dt) {
  if (screen === 'playing' || screen === 'guide') {
    debt += dt;
    while (debt >= TICK) {
      step(game, TICK);
      debt -= TICK;
    }
    if (screen === 'guide') game.time = 0; // 설명을 읽는 동안에는 시간이 가지 않는다
  }
  const events = game.events.splice(0);
  for (const event of events) {
    if (screen !== 'playing') continue;
    director.event(event, game, camera.position);
    announce(event);
  }
  if (!['pause', 'options', 'result'].includes(screen)) {
    clock += dt;
    camera.update(dt);
    director.update(dt, game, camera.position);
    if (screen !== 'ending' && curtain <= 0) ambience.update(dt, game, camera.position, director);
  }
  sound.listen(camera.position);

  if (screen === 'playing' && game.over) {
    ending.start(game.over.reason);
    show('ending');
  }
  ending.update(dt);
  if (screen === 'ending' && ending.ready) showResult();
  updateHud();
  if (!ending.covered) render(ctx, { view, dpr, game, camera: camera.position, director, time: clock, pointer: screen === 'playing' ? aim : null });
  ending.draw(ctx, view, dpr);
  if (curtain > 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `rgb(0 0 0 / ${curtain})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    curtain -= dt * 3;
    if (curtain <= 0 && screen === 'guide') sound.scene('guide');
  }
}

// 캔버스에 쓰는 글자는 미리 받아 두지 않으면 첫 화면에서 다른 글꼴로 나온다. 받지 못해도 기본 글꼴로 할 수 있다
const loadFonts = () => Promise.allSettled([...document.fonts].map((font) => font.load()));

showRecord();
try {
  await Promise.all([loadImages(), loadFonts()]);
  guide.preload(); // 기다리지 않는다. 다 받기 전에 설명을 열면 그 자리에서 받는다
} catch (error) {
  $('start').textContent = '그림을 불러오지 못했습니다. 새로고침해 주세요';
  throw error;
}
setupLight();
$('start').textContent = ''; // 글자는 그림에 들어 있다
$('start').setAttribute('aria-label', 'START');
$('start').disabled = false;
$('option').disabled = false;
resize();
showTitle();
if (!document.hidden) sound.wake();
last = performance.now();
requestAnimationFrame(frame);

if (debug) {
  globalThis.__game = {
    get state() { return game; },
    get camera() { return camera; },
    get view() { return view; },
    get screen() { return screen; },
    get curtain() { return curtain; },
    director,
    title,
    ending,
    aim,
    sound,
    // 캐릭터의 특정 부위가 지금 화면 어디에 보이는지(CSS 픽셀)
    locate(id, part = 'body') {
      const a = game.actors.find((b) => b.id === id);
      const spot = partCenter(a, part);
      const { px, py } = worldToScreen(view, camera.position, spot.x, spot.y);
      return { x: px + director.offset.x * view.scale, y: py + director.offset.y * view.scale };
    },
  };
}
