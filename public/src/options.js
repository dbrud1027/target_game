// 옵션 창. 고른 값은 바로 적용되고 저장된다. 타이틀과 일시정지 화면에서 연다.
import { loadNumber, save } from './storage.js';

const $ = (id) => document.getElementById(id);
const SENSITIVITY = { min: 0.2, max: 3, standard: 1 };
const VOLUME = 0.7;

export function setupOptions({ aim, sound, fullscreen, onPreview }) {
  const setSensitivity = (value) => {
    aim.sensitivity = value;
    save('sensitivity', value);
    refresh();
  };
  aim.sensitivity = loadNumber('sensitivity', SENSITIVITY.min, SENSITIVITY.max, SENSITIVITY.standard);

  function refresh() {
    $('opt-sensitivity').value = aim.sensitivity;
    $('opt-sensitivity-value').textContent = `${aim.sensitivity.toFixed(2)}배`;
    $('opt-volume').value = Math.round(sound.volume * 100);
    $('opt-volume-value').textContent = `${Math.round(sound.volume * 100)}%`;
    for (const [id, on] of [['opt-sound', !sound.muted], ['opt-fullscreen', fullscreen.on]]) {
      $(id).textContent = on ? '켜짐' : '꺼짐';
      $(id).setAttribute('aria-pressed', on);
    }
    for (const slider of [$('opt-sensitivity'), $('opt-volume')]) {
      const { min, max, value } = slider;
      slider.style.setProperty('--fill', `${((value - min) / (max - min)) * 100}%`);
    }
  }

  $('opt-sensitivity').addEventListener('input', (e) => setSensitivity(Number(e.target.value)));
  $('opt-volume').addEventListener('input', (e) => {
    sound.setVolume(Number(e.target.value) / 100);
    refresh();
  });
  $('opt-volume').addEventListener('change', onPreview); // 손을 뗐을 때 한 발 들려준다
  $('opt-sound').addEventListener('click', () => {
    sound.setMuted(!sound.muted);
    if (!sound.muted) onPreview();
    refresh();
  });
  $('opt-fullscreen').addEventListener('click', () => {
    fullscreen.set(!fullscreen.on);
    refresh();
  });
  $('opt-reset').addEventListener('click', () => {
    sound.setVolume(VOLUME);
    sound.setMuted(false);
    fullscreen.set(true);
    setSensitivity(SENSITIVITY.standard);
  });
  setupPad(aim, sound);
  return refresh;
}

// 감도를 시험해 보는 칸. 안에서는 게임과 똑같이 움직인 거리에 감도를 곱하고, 누르면 총알구멍이 남는다
function setupPad(aim, sound) {
  const pad = $('opt-pad');
  const dot = pad.querySelector('i');
  const spot = { x: 0, y: 0 };
  let entered = false; // 칸 밖에서 들어온 거리는 움직임으로 치지 않는다
  const place = () => (dot.style.transform = `translate(${spot.x}px, ${spot.y}px)`);
  pad.addEventListener('pointerenter', (e) => {
    const box = pad.getBoundingClientRect();
    Object.assign(spot, { x: e.clientX - box.left, y: e.clientY - box.top });
    entered = true;
    place();
  });
  pad.addEventListener('pointermove', (e) => {
    if (entered) {
      entered = false;
      return;
    }
    spot.x = Math.min(pad.clientWidth, Math.max(0, spot.x + e.movementX * aim.sensitivity));
    spot.y = Math.min(pad.clientHeight, Math.max(0, spot.y + e.movementY * aim.sensitivity));
    place();
  });
  pad.addEventListener('pointerdown', () => {
    const hole = document.createElement('b');
    hole.style.transform = dot.style.transform;
    pad.append(hole);
    sound.puncture();
    const holes = pad.querySelectorAll('b');
    if (holes.length > 12) holes[0].remove();
  });
}
