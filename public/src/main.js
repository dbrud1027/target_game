// 입력, 화면 전환, 저장된 레벨, 게임 루프.
import { FloorCamera, wheelNotches } from './camera.js';
import { ROOMS, RULES, TICK, levelParams } from './config.js';
import { Effects, render } from './render.js';
import { createGame, shoot, staffAlive, step, timeLeft } from './sim.js';
import { fitView, screenToWorld } from './viewport.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const canvas = $('stage');
const ctx = canvas.getContext('2d', { alpha: false });
const SAVE_KEY = 'nightshift.level';

let unlocked = readUnlocked();
let level = Math.max(1, Math.trunc(Number(query.get('level'))) || unlocked);
let screen = 'title'; // title | playing | pause | ending | result
let view;
let dpr = 1;
let game;
let camera;
let effects;
let debt = 0; // 아직 계산하지 않은 시간
let last = performance.now();
let clock = 0;
let endingLeft = 0;
let wantsFullscreen = false;
const pointer = { x: innerWidth / 2, y: innerHeight / 2 };

function readUnlocked() {
  try {
    return Math.max(1, Math.trunc(Number(localStorage.getItem(SAVE_KEY))) || 1);
  } catch {
    return 1; // 저장소가 막힌 브라우저에서도 플레이는 된다
  }
}

function saveUnlocked(value) {
  unlocked = Math.max(unlocked, value);
  try {
    localStorage.setItem(SAVE_KEY, String(unlocked));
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
  document.documentElement.style.setProperty('--u', `${view.scale}px`);
}

function show(next) {
  screen = next;
  const overlay = next === 'title' || next === 'pause' || next === 'result';
  $('screen').hidden = !overlay;
  for (const el of document.querySelectorAll('[data-screen]')) el.hidden = el.dataset.screen !== next;
  $('hud').hidden = next === 'title';
  document.body.classList.toggle('playing', !overlay);
}

function loadLevel(target) {
  level = target;
  const seed = Number(query.get('seed')) || Math.floor(Math.random() * 2 ** 31);
  game = createGame({ level, seed });
  camera = new FloorCamera(game.floors.length, game.floors.length - 1);
  effects = new Effects();
  debt = 0;
  $('hud-feed').replaceChildren();
}

const roomName = (floor) => ROOMS[floor % ROOMS.length].name;
const minutes = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function showTitle(target = level) {
  loadLevel(target);
  game.nextInfection = Infinity; // 배경에서는 평화롭게 야근 중
  const p = levelParams(level);
  $('title-level').textContent = `레벨 ${level}`;
  $('title-info').textContent = `${p.floors}층 건물 · ${minutes(p.duration)} 버티기`;
  $('level-down').disabled = level <= 1;
  $('level-up').disabled = level >= Math.max(unlocked, Number(query.get('level')) || 1);
  show('title');
}

function startLevel(target) {
  loadLevel(target);
  show('playing');
  enterFullscreen();
  if (level > 1) {
    const top = game.floors.length - 1;
    feed(`${top + 1}층 ${roomName(top)} 증축 완료`, 'good');
  }
}

function showResult() {
  const { result, reason } = game.over;
  const clear = result === 'clear';
  $('result-title').textContent = clear ? '생존 성공' : '게임 오버';
  $('result-reason').textContent = {
    time: `${minutes(game.params.duration)} 동안 회사를 지켰습니다.`,
    wiped: '야근하던 직원이 모두 사라졌습니다.',
    mistakes: `사람을 ${RULES.mistakesToLose}명 쐈습니다.`,
  }[reason];
  const stats = [
    ['생존 직원', staffAlive(game)],
    ['괴물 처치', game.kills],
    ['셔터 처치', game.shutterKills],
    ['오사', game.mistakes],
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
  const nextFloor = game.floors.length;
  $('result-build').textContent = clear ? `다음 근무: ${nextFloor + 1}층에 ${roomName(nextFloor)} 증축` : '';
  $('result-next').textContent = clear ? `레벨 ${level + 1} 시작` : '다시 도전';
  if (clear) saveUnlocked(level + 1);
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
  $('hud-time').classList.toggle('urgent', left <= 10);
  setText($('hud-level'), level);
  setText($('hud-alive'), staffAlive(game));
  setText($('hud-kills'), game.kills);

  const lives = $('hud-mistakes');
  while (lives.children.length < RULES.mistakesToLose) lives.append(document.createElement('i'));
  [...lives.children].forEach((el, i) => el.classList.toggle('used', i < game.mistakes));
  lives.setAttribute('aria-label', `${RULES.mistakesToLose}번 중 ${game.mistakes}번`);

  const list = $('hud-floors');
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

function announce(event) {
  const floor = `${event.floor + 1}층`;
  if (event.type === 'shot' && event.kind === 'human') feed(`사람을 쐈습니다 (${game.mistakes}/${RULES.mistakesToLose})`, 'bad');
  if (event.type === 'charge') feed(`${floor} 괴물이 폭주하려 합니다`, 'bad');
  if (event.type === 'blast' && event.victims > 0) feed(`${floor} 폭주: 직원 ${event.victims}명 사망`, 'bad');
  if (event.type === 'devastated' && event.culprit !== null) feed(`${floor} 초토화: 마지막 직원을 죽인 괴물을 잡으세요`, 'bad');
  if (event.type === 'shutterClosed' && event.trapped > 0) feed(`${floor} 셔터로 괴물 ${event.trapped}마리 처치`, 'good');
  else if (event.type === 'shutterDown') feed(`${floor} 셔터 내려감`);
  if (event.type === 'restored') feed(`${floor} 복구: 새 직원 ${event.count}명 출근`, 'good');
}

// ───────────── 입력 ─────────────

function enterFullscreen() {
  if (query.has('windowed') || document.fullscreenElement) return;
  wantsFullscreen = true;
  document.documentElement.requestFullscreen?.().catch(() => (wantsFullscreen = false));
}

function pause() {
  if (screen === 'playing') show('pause');
}

function resume() {
  show('playing');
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
    if (screen === 'playing' || screen === 'title') camera.wheel(wheelNotches(e), performance.now() / 1000);
  },
  { passive: false },
);
canvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'playing' || e.button !== 0) return;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  const target = screenToWorld(view, camera.position, e.clientX, e.clientY);
  shoot(game, target.x, target.y);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (screen === 'playing') pause();
    else if (screen === 'pause') resume();
  } else if (e.code === 'KeyF') {
    if (document.fullscreenElement) {
      wantsFullscreen = false;
      document.exitFullscreen();
    } else enterFullscreen();
  }
});
$('start').addEventListener('click', () => startLevel(level));
$('level-down').addEventListener('click', () => showTitle(level - 1));
$('level-up').addEventListener('click', () => showTitle(level + 1));
$('resume').addEventListener('click', resume);
$('pause-quit').addEventListener('click', () => showTitle());
$('result-next').addEventListener('click', () => startLevel(game.over.result === 'clear' ? level + 1 : level));
$('result-quit').addEventListener('click', () => showTitle(Math.min(level, unlocked)));

// ───────────── 루프 ─────────────

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen !== 'pause') {
    clock += dt;
    camera.update(dt);
    effects.update(dt);
  }
  if (screen === 'playing' || screen === 'title') {
    debt += dt;
    while (debt >= TICK) {
      step(game, TICK);
      debt -= TICK;
    }
    if (screen === 'title' && game.over) showTitle();
  }
  for (const event of game.events) {
    effects.add(event);
    if (screen === 'playing') announce(event);
  }
  game.events.length = 0;

  if (screen === 'playing' && game.over) {
    endingLeft = 0.9; // 마지막 장면을 잠깐 보여준 뒤 결과로
    show('ending');
  } else if (screen === 'ending') {
    endingLeft -= dt;
    if (endingLeft <= 0) showResult();
  }
  if (screen !== 'title') updateHud();
  render(ctx, { view, dpr, game, camera: camera.position, effects, time: clock, pointer: screen === 'playing' ? pointer : null });
  requestAnimationFrame(frame);
}

resize();
showTitle();
requestAnimationFrame(frame);

if (query.has('debug')) {
  globalThis.__game = {
    get state() { return game; },
    get camera() { return camera; },
    get view() { return view; },
    get screen() { return screen; },
  };
}
