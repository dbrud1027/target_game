// 라이트 기능. 방 그림(재질)에 전등과 빛나는 물건의 빛을 실시간으로 비춘다.
// 밝기 = 재질 × (주변광 + 전등 + 빛나는 물건) + 공기 중에 번지는 빛
(() => {
  const W = 810, H = 270, FLOOR = 249, SPAN = 390; // 층의 크기, 바닥선, 빛기둥 그림의 폭
  const LAMP_X = [163, 329, 497, 666], LAMP_Y = 23, TUBE = 41; // 천장 전등 4개의 가운데, 높이, 반 길이
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const canvas = (w = W, h = H) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
  const smooth = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };

  // 전등 하나가 만드는 빛기둥. 도트에 어울리게 몇 단계로 끊고 경계만 점묘로 섞는다.
  function beam(color, steps = 9) {
    const c = canvas(SPAN, H);
    const image = c.createImageData(SPAN, H);
    for (let y = LAMP_Y; y < H; y++) {
      const down = (y - LAMP_Y) / (FLOOR - LAMP_Y);
      const half = TUBE + down * 88;
      for (let x = 0; x < SPAN; x++) {
        const side = Math.abs(x - SPAN / 2);
        const core = smooth((half - side) / (14 + down * 50));
        const spill = smooth((half + 70 - side) / 120) * 0.3;
        const near = Math.exp(-((side / 58) ** 2 + ((y - LAMP_Y) / 30) ** 2)) * 0.7; // 등 바로 아래의 강한 빛
        const value = Math.min(1, (core * (0.94 - down * 0.5) + spill * (1 - down * 0.5) + near) * (y > FLOOR ? 0.4 : 1));
        const level = Math.floor(value * steps + BAYER[(y % 4) * 4 + (x % 4)] * 0.75) / steps;
        const i = (y * SPAN + x) * 4;
        const bright = Math.min(1, level);
        for (let k = 0; k < 3; k++) image.data[i + k] = 255 * bright * (color[k] / 255) ** (3 - 1.7 * bright); // 어두워질수록 색이 짙어진다
        image.data[i + 3] = 255;
      }
    }
    c.putImageData(image, 0, 0);
    return c.canvas;
  }

  const beams = new Map();
  const beamOf = (color) => beams.get(String(color)) ?? beams.set(String(color), beam(color)).get(String(color));
  const [scene, light, people, lift, rim] = [canvas(), canvas(), canvas(), canvas(), canvas()];
  const clear = (c) => { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); };

  // 전등 4개의 밝기. mode: on | flicker | off
  function lamps(mode, t, seed = 0) {
    return LAMP_X.map((_, i) => {
      if (mode === 'off') return 0;
      const hum = 0.96 + 0.04 * Math.sin(t * 9 + i * 2 + seed);
      const beat = Math.floor(t * 11 + i * 3.7 + seed * 5);
      if (mode === 'flicker') return ((beat * 7919 + i * 104729) % 17) < 5 ? 0.08 : hum;
      const dying = i === (seed * 2 + 1) % 4 && (Math.floor(t * 0.4 + seed) % 5 === 0) && beat % 5 < 2; // 층마다 하나는 가끔 끊긴다
      return dying ? 0.15 : hum;
    });
  }

  // room: { base, glow, light } 그림,  tint: 전등 색
  // drawBehind: 벽과 바닥의 자국,  drawActors: 빛을 받는 직원과 괴물,  drawGlow: 어둠에서도 빛나는 눈
  function render({ room, tint, levels, power = 1, time = 0, drawBehind, drawActors, drawGlow }) {
    clear(light);
    const awake = Math.max(...levels);
    light.fillStyle = `rgb(${tint.map((c) => (8 + 30 * (c / 255) ** 3) * (0.4 + 0.6 * awake)).join(' ')})`;
    light.fillRect(0, 0, W, H);
    light.globalCompositeOperation = 'lighter';
    levels.forEach((v, i) => { light.globalAlpha = v; light.drawImage(beamOf(tint), LAMP_X[i] - SPAN / 2, 0); });
    light.globalAlpha = power * (0.94 + 0.06 * Math.sin(time * 5));
    light.drawImage(room.light, 0, 0);

    clear(scene);
    scene.drawImage(room.base, 0, 0);
    scene.globalCompositeOperation = 'multiply';
    scene.drawImage(light.canvas, 0, 0);
    // 공기 중에 번지는 빛. 사람과 괴물보다 뒤에 깔아야 검은색이 뜨지 않는다
    scene.globalCompositeOperation = 'lighter';
    levels.forEach((v, i) => { scene.globalAlpha = v * 0.24; scene.drawImage(beamOf(tint), LAMP_X[i] - SPAN / 2, 0); });
    scene.globalAlpha = 0.3 * power;
    scene.drawImage(room.light, 0, 0);

    // 스스로 빛나는 것은 어둠과 상관없이 제 색으로
    scene.globalCompositeOperation = 'source-over';
    scene.globalAlpha = power;
    scene.drawImage(room.glow, 0, 0);
    scene.globalAlpha = 1;
    drawBehind?.(scene); // 핏자국: 어둠 속에서도 제 색
    levels.forEach((v, i) => {
      scene.fillStyle = `rgb(${tint.map((c) => Math.round(18 + (c + (255 - c) * 0.6 - 18) * v)).join(' ')})`;
      scene.fillRect(LAMP_X[i] - TUBE, LAMP_Y - 2, TUBE * 2, 3);
    });

    // 사람과 괴물도 같은 빛을 받되, 어두운 곳에서도 알아볼 수 있게 최소 밝기를 둔다
    clear(people);
    drawActors(people);
    clear(lift);
    lift.drawImage(people.canvas, 0, 0);
    const floorLight = 60 + 80 * awake;
    light.globalAlpha = 1;
    light.fillStyle = `rgb(${floorLight} ${floorLight} ${floorLight + 8})`;
    light.fillRect(0, 0, W, H);
    people.globalCompositeOperation = 'multiply';
    people.drawImage(light.canvas, 0, 0);
    people.globalCompositeOperation = 'destination-in';
    people.drawImage(lift.canvas, 0, 0);
    scene.globalCompositeOperation = 'source-over';
    scene.drawImage(people.canvas, 0, 0);

    // 위에서 떨어지는 빛이 머리와 어깨 끝에 걸린다. 검은 괴물과 정장이 배경에 묻히지 않는다
    clear(rim);
    rim.drawImage(lift.canvas, 0, 0);
    rim.globalCompositeOperation = 'destination-out';
    rim.drawImage(lift.canvas, 0, 1);
    rim.globalCompositeOperation = 'source-in';
    rim.fillStyle = `rgb(${tint.join(' ')})`;
    rim.fillRect(0, 0, W, H);
    scene.globalAlpha = 0.1 + 0.3 * awake;
    scene.drawImage(rim.canvas, 0, 0);

    // 전등 아래 떠다니는 먼지
    scene.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const lamp = i % 4;
      const x = LAMP_X[lamp] - 90 + ((i * 37 + time * (4 + (i % 3))) % 180);
      const y = 36 + ((i * 53 + time * (6 + (i % 4))) % 200);
      scene.globalAlpha = levels[lamp] * 0.3 * (0.5 + 0.5 * Math.sin(time * 1.3 + i));
      scene.fillStyle = `rgb(${tint.join(' ')})`;
      scene.fillRect(Math.round(x), Math.round(y), 1, 1);
    }

    scene.globalCompositeOperation = 'source-over';
    scene.globalAlpha = 1;
    drawGlow?.(scene);
    return scene.canvas;
  }
  window.Light = { render, lamps };
})();
