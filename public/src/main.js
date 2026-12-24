// 입력, 화면 전환, 최고 기록, 게임 루프.
import { Sound } from './audio.js';
import { FloorCamera, browserZoom, wheelNotches } from './camera.js';
import { DOT, FLOOR, ROOMS, RULES, TICK, VIEW } from './config.js';
import { Director } from './director.js';
import { partCenter } from './geometry.js';
import { loadImages } from './images.js';
import { setup as setupLight } from './light.js';
import { render } from './render.js';
import { createGame, shoot, staffAlive, step, timeLeft } from './sim.js';
import { Title } from './title.js';
import { fitView, screenToWorld, worldToScreen } from './viewport.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const debug = query.has('debug');
const canvas = $('stage');
const ctx = canvas.getContext('2d', { alpha: false });
const BEST_KEY = 'nightshift.best';

let best = readBest();
let bestBefore = best; // 이번 도전을 시작할 때의 최고 기록
let screen = 'title'; // title | playing | pause | ending | result
let view;
let dpr = 1;
let game;
let camera;
let debt = 0; // 아직 계산하지 않은 시간
let last = performance.now();
let clock = 0;
let endingLeft = 0;
let wantsFullscreen = false;
let curtain = 0; // 타이틀에서 넘어온 뒤 걷히는 어둠
let armedAt = 0; // 이 시각 전의 클릭은 버튼을 누르던 클릭으로 보고 쏘지 않는다
const pointer = { x: innerWidth / 2, y: innerHeight / 2 };
const sound = new Sound();
const director = new Director(sound);
const title = new Title();

function readBest() {
  try {
    const saved = Number(localStorage.getItem(BEST_KEY));
    return Number.isInteger(saved) && saved > 0 && saved < 1000 ? saved : 0; // 망가진 값은 없는 것으로 본다
  } catch {
    return 0; // 저장소가 막힌 브라우저에서도 플레이는 된다
  }
}

function saveBest(level) {
  if (level <= best) return;
  best = level;
  try {
    localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // 저장하지 못하면 이번 실행 동안만 유지된다
  }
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
}

function show(next) {
  screen = next;
  const overlay = next === 'title' || next === 'pause' || next === 'result';
  $('screen').hidden = !overlay;
  $('screen').classList.toggle('clear', next === 'title');
  for (const el of document.querySelectorAll('[data-screen]')) el.hidden = el.dataset.screen !== next;
  $('hud').hidden = next === 'title';
  document.body.classList.toggle('playing', !overlay);
}

function newGame() {
  // 시작 레벨과 시드 지정은 테스트용(?debug=1)일 때만 듣는다
  const level = debug ? Math.max(1, Math.trunc(Number(query.get('level'))) || 1) : 1;
  const seed = (debug && Number(query.get('seed'))) || Math.floor(Math.random() * 2 ** 31);
  game = createGame({ level, seed });
  camera = new FloorCamera(game.floors.length, Math.floor(game.floors.length / 2));
  director.reset();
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
  sound.suspend();
  show('title');
}

// START 버튼을 쏜다. 총알 자국이 남고 사무실 불이 모두 나간 뒤 게임이 시작된다
function shootStart(e) {
  const box = $('start').getBoundingClientRect();
  const dots = DOT / view.scale;
  // 키보드로 눌렀으면 한가운데를 쏜 것으로 본다
  const at = e.detail ? [e.clientX - box.left, e.clientY - box.top] : [box.width / 2, box.height / 2];
  if (!title.fire(at[0] * dots, at[1] * dots)) return;
  $('screen').classList.add('shot');
  sound.start();
  sound.bang();
}

function start() {
  bestBefore = best;
  newGame();
  show('playing');
  armedAt = performance.now() + 350;
  sound.start();
  enterFullscreen();
  banner(`레벨 ${game.params.level}`, `${minutes(game.params.duration)} 동안 버티세요`);
}

function showResult() {
  const { reason } = game.over;
  const { level } = game.params;
  saveBest(level);
  sound.suspend();
  $('result-level').textContent = `레벨 ${level}`;
  $('result-reason').textContent = {
    wiped: '야근하던 직원이 모두 사라졌습니다.',
    mistakes: `사람을 ${RULES.mistakesToLose}명 쐈습니다.`,
  }[reason];
  const stats = [
    ['버틴 시간', minutes(game.totalTime)],
    ['쌓은 층', `${game.floors.length}층`],
    ['괴물 처치', game.kills],
    ['셔터 처치', game.shutterKills],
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

function enterFullscreen() {
  if (query.has('windowed') || document.fullscreenElement) return;
  wantsFullscreen = true;
  document.documentElement.requestFullscreen?.().catch(() => {}); // 막혀도 창 모드로 계속한다. 다음 버튼 클릭 때 다시 시도
}

function pause() {
  if (screen === 'ending') sound.suspend();
  if (screen !== 'playing') return;
  sound.suspend();
  show('pause');
}

function resume() {
  show('playing');
  armedAt = performance.now() + 350;
  sound.resume();
  if (wantsFullscreen) enterFullscreen();
}

addEventListener('resize', resize);
addEventListener('blur', pause);
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) pause(); // 전체화면에서 ESC 를 누르면 브라우저가 전체화면부터 끈다
});
addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});
addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (screen === 'playing') camera.wheel(wheelNotches(e, window.top === window ? browserZoom(window) : 1), performance.now() / 1000);
  },
  { passive: false },
);
// pointerdown 은 다른 버튼이 이미 눌려 있으면 오지 않아 연사가 씹히므로 mousedown 을 쓴다
canvas.addEventListener('mousedown', (e) => {
  if (screen !== 'playing' || e.button !== 0 || performance.now() < armedAt) return;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  if (e.clientY < view.top || e.clientY > view.top + VIEW.h * view.scale) return; // 화면 밖 검은 띠
  // 화면이 흔들린 만큼 되돌려, 흔들리는 중에도 보이는 곳에 맞는다
  const { x, y } = director.offset;
  const target = screenToWorld(view, camera.position, e.clientX - x * view.scale, e.clientY - y * view.scale);
  shoot(game, target.x, target.y);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (screen === 'playing') pause();
    // 전체화면 복귀는 브라우저가 클릭에만 허용하므로, 창 모드일 때만 ESC 로 바로 이어 한다
    else if (screen === 'pause' && !wantsFullscreen) resume();
  } else if (e.code === 'KeyM') {
    feed(sound.toggleMute() ? '소리 끔' : '소리 켬');
  } else if (e.code === 'KeyF') {
    if (document.fullscreenElement) {
      wantsFullscreen = false;
      document.exitFullscreen();
    } else enterFullscreen();
  }
});
$('start').addEventListener('click', shootStart);
$('resume').addEventListener('click', resume);
$('pause-quit').addEventListener('click', showTitle);
$('result-again').addEventListener('click', start);
$('result-quit').addEventListener('click', showTitle);

// ───────────── 루프 ─────────────

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen === 'title') titleFrame(dt);
  else gameFrame(dt);
  requestAnimationFrame(frame);
}

function titleFrame(dt) {
  if (title.update(dt)) {
    start();
    curtain = 1;
    if (!document.hasFocus()) pause(); // 연출 도중 다른 창으로 옮겨 갔으면 멈춘 채로 기다린다
  } else title.draw(ctx, view, dpr, $('start').matches(':hover, :focus-visible'));
}

function gameFrame(dt) {
  if (screen === 'playing') {
    debt += dt;
    while (debt >= TICK) {
      step(game, TICK);
      debt -= TICK;
    }
  }
  const events = game.events.splice(0);
  for (const event of events) {
    if (screen !== 'playing') continue;
    director.event(event, game, camera.position);
    announce(event);
  }
  if (screen !== 'pause' && screen !== 'result') {
    clock += dt;
    camera.update(dt);
    director.update(dt, game, camera.position);
  }

  if (screen === 'playing' && game.over) {
    endingLeft = game.over.reason === 'wiped' ? 1.5 : 1.1; // 마지막 장면을 보여준 뒤 결과로
    show('ending');
  } else if (screen === 'ending') {
    endingLeft -= dt;
    if (endingLeft <= 0) {
      director.scare = null;
      showResult();
    }
  }
  updateHud();
  render(ctx, { view, dpr, game, camera: camera.position, director, time: clock, pointer: screen === 'playing' ? pointer : null });
  if (curtain > 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `rgb(0 0 0 / ${curtain})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    curtain -= dt * 3;
  }
}

showRecord();
try {
  await loadImages();
} catch (error) {
  $('start').textContent = '그림을 불러오지 못했습니다. 새로고침해 주세요';
  throw error;
}
setupLight();
$('start').textContent = ''; // 글자는 그림에 들어 있다
$('start').setAttribute('aria-label', 'START');
$('start').disabled = false;
title.place($('start'));
resize();
showTitle();
last = performance.now();
requestAnimationFrame(frame);

if (debug) {
  globalThis.__game = {
    get state() { return game; },
    get camera() { return camera; },
    get view() { return view; },
    get screen() { return screen; },
    director,
    title,
    // 캐릭터의 특정 부위가 지금 화면 어디에 보이는지(CSS 픽셀)
    locate(id, part = 'body') {
      const a = game.actors.find((b) => b.id === id);
      const spot = partCenter(a, part);
      const { px, py } = worldToScreen(view, camera.position, spot.x, spot.y);
      return { x: px + director.offset.x * view.scale, y: py + director.offset.y * view.scale };
    },
  };
}
