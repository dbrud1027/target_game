// 라이트 기능. 방 그림(재질)에 전등과 빛나는 물건의 빛을 실시간으로 비춘다.
// 밝기 = 재질 × (주변광 + 전등 + 빛나는 물건) + 공기 중에 번지는 빛
(() => {
  const W = 810, H = 270, FLOOR = 249, CEILING = 18; // 층의 크기, 바닥선, 등기구가 달리는 높이
  const WHITE = [196, 218, 245], GREEN = [140, 255, 185];

  // 공간마다 등기구, 자리, 밝기, 빛의 폭이 다르다. 서버실만 초록, 나머지는 사무실 톤의 백색.
  // lamp: 등기구 그림,  at: [가운데 x, 밝기],  half: 등에서의 반 폭,  reach: 바닥에서의 반 폭,  soft: 가장자리가 흐려지는 폭,  dim: 전등이 닿지 않는 곳의 밝기
  const LIGHTS = {
    office: { tint: WHITE, lamp: 'tube', at: [[163, 0.52], [329, 0.4], [497, 0], [666, 0.34]], half: 38, reach: 112, soft: 74, dim: 118 }, // 넓고 고른 형광등, 하나는 나갔다
    meeting: { tint: WHITE, lamp: 'spot', at: [[120, 0.3], [205, 0.3], [310, 0.22], [590, 0.22], [675, 0.3], [760, 0.3]], half: 5, reach: 25, soft: 12, dim: 108 }, // 가늘고 약한 매입등
    pantry: { tint: WHITE, lamp: 'dome', at: [[205, 0.62], [310, 0.62], [584, 0.46]], half: 15, reach: 66, soft: 14, dim: 133 }, // 조리대와 탁자 위 갓등
    server: { tint: GREEN, lamp: 'cage', at: [[262, 0.36], [560, 0.36]], half: 12, reach: 190, soft: 150, dim: 90 }, // 넓게 깔리는 어두운 비상등
    lounge: { tint: WHITE, lamp: 'disc', at: [[462, 0.5]], half: 40, reach: 210, soft: 120, dim: 125 }, // 가운데 큰 원반등 하나
    archive: { tint: WHITE, lamp: 'cone', at: [[285, 0.66], [482, 0.5]], half: 7, reach: 44, soft: 10, dim: 133 }, // 좁고 또렷한 고깔등
    executive: { tint: WHITE, lamp: 'track', at: [[388, 0.8], [150, 0.34]], half: 5, reach: 58, soft: 8, dim: 118 }, // 책상만 비추는 강한 스포트라이트
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const canvas = (w = W, h = H) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
  const smooth = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };

  // 전등 하나가 만드는 빛기둥. 도트에 어울리게 몇 단계로 끊고 경계만 점묘로 섞는다.
  function beam({ tint, half, reach, soft }, top, steps = 12) {
    const span = 2 * Math.ceil(reach + soft + 20);
    const c = canvas(span, H);
    const image = c.createImageData(span, H);
    for (let y = top; y < H; y++) {
      const down = (y - top) / (FLOOR - top);
      const wide = half + down * (reach - half);
      const edge = 3 + soft * (0.35 + 0.65 * down);
      for (let x = 0; x < span; x++) {
        const side = Math.abs(x + 0.5 - span / 2);
        const core = smooth((wide + edge / 2 - side) / edge) * (1 - down * 0.45);
        const near = Math.exp(-((side / (half + 1)) ** 4 + ((y - top) / (10 + half * 0.35)) ** 2)) * 0.6; // 등 바로 아래의 강한 빛
        const value = Math.min(1, (core + near) * (y > FLOOR ? 0.4 : 1));
        const bright = Math.min(1, Math.floor(value * steps + BAYER[(y % 4) * 4 + (x % 4)] * 0.8) / steps);
        const i = (y * span + x) * 4;
        for (let k = 0; k < 3; k++) image.data[i + k] = 255 * bright * (tint[k] / 255) ** (2 - 0.9 * bright);
        image.data[i + 3] = 255;
      }
    }
    c.putImageData(image, 0, 0);
    return c.canvas;
  }

  // 등기구 그림. setup 으로 한 번 건네받고, 켜진 면은 전등 색으로 물들여 둔다
  let fixtures;
  const beams = {}, lit = {};
  function setup(sheet, glow, meta) {
    fixtures = { sheet, ...meta };
    for (const [id, spec] of Object.entries(LIGHTS)) {
      beams[id] = beam(spec, CEILING + heightOf(spec.lamp));
      const c = canvas(sheet.width, sheet.height);
      c.drawImage(glow, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = `rgb(${spec.tint.map((v) => Math.round(v + (255 - v) * 0.6)).join(' ')})`;
      c.fillRect(0, 0, sheet.width, sheet.height);
      lit[id] = c.canvas;
    }
  }
  const heightOf = (lamp) => fixtures.heights[fixtures.frames[lamp]];
  function fixture(ctx, image, lamp, x) {
    const { w, h, cols, frames, x: anchor } = fixtures;
    const k = frames[lamp];
    ctx.drawImage(image, (k % cols) * w, Math.floor(k / cols) * h, w, h, x - anchor, CEILING + heightOf(lamp) - h, w, h);
  }

  const [scene, light, people, lift, rim] = [canvas(), canvas(), canvas(), canvas(), canvas()];
  const clear = (c) => { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); };

  // 전등마다 지금 켜진 정도(0~1). mode: on | flicker | off
  function lamps(id, mode, t) {
    const seed = Object.keys(LIGHTS).indexOf(id);
    return LIGHTS[id].at.map((_, i) => {
      if (mode === 'off') return 0;
      const hum = 0.96 + 0.04 * Math.sin(t * 9 + i * 2 + seed);
      const beat = Math.floor(t * 11 + i * 3.7 + seed * 5);
      if (mode === 'flicker') return ((beat * 7919 + i * 104729) % 17) < 5 ? 0.08 : hum;
      const dying = i === (seed * 2 + 1) % 4 && (Math.floor(t * 0.4 + seed) % 5 === 0) && beat % 5 < 2; // 층마다 하나는 가끔 끊긴다
      return dying ? 0.15 : hum;
    });
  }

  // id: 방 이름,  room: { base, glow, light } 그림,  levels: lamps() 의 결과
  // drawBehind: 벽과 바닥의 자국,  drawActors: 빛을 받는 직원과 괴물,  drawGlow: 어둠에서도 빛나는 눈
  function render({ id, room, levels, power = 1, time = 0, drawBehind, drawActors, drawGlow }) {
    const { tint, at, lamp, dim, reach } = LIGHTS[id];
    const shine = (ctx, k) => at.forEach(([x, v], i) => { ctx.globalAlpha = Math.min(1, v * levels[i] * k); ctx.drawImage(beams[id], x - beams[id].width / 2, 0); });
    const awake = Math.max(...levels);
    clear(light);
    light.fillStyle = `rgb(${tint.map((c) => dim * (c / 255) ** 1.6 * (0.2 + 0.8 * awake)).join(' ')})`;
    light.fillRect(0, 0, W, H);
    light.globalCompositeOperation = 'lighter';
    shine(light, 1);
    light.globalAlpha = power * (0.94 + 0.06 * Math.sin(time * 5));
    light.drawImage(room.light, 0, 0);

    clear(scene);
    scene.drawImage(room.base, 0, 0);
    scene.globalCompositeOperation = 'multiply';
    scene.drawImage(light.canvas, 0, 0);
    // 공기 중에 번지는 빛. 사람과 괴물보다 뒤에 깔아야 검은색이 뜨지 않는다
    scene.globalCompositeOperation = 'lighter';
    shine(scene, 0.17);
    scene.globalAlpha = 0.3 * power;
    scene.drawImage(room.light, 0, 0);

    // 스스로 빛나는 것은 어둠과 상관없이 제 색으로
    scene.globalCompositeOperation = 'source-over';
    scene.globalAlpha = power;
    scene.drawImage(room.glow, 0, 0);
    scene.globalAlpha = 1;
    drawBehind?.(scene); // 핏자국: 어둠 속에서도 제 색
    at.forEach(([x, v], i) => {
      scene.globalAlpha = 1;
      fixture(scene, fixtures.sheet, lamp, x);
      scene.globalAlpha = levels[i] * Math.min(1, v * 2.2);
      fixture(scene, lit[id], lamp, x);
    });
    scene.globalAlpha = 1;

    // 사람과 괴물도 같은 빛을 받되, 어두운 곳에서도 알아볼 수 있게 최소 밝기를 둔다
    clear(people);
    drawActors(people);
    clear(lift);
    lift.drawImage(people.canvas, 0, 0);
    const floorLight = 64 + 116 * awake;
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
    rim.drawImage(light.canvas, 0, 0); // 빛이 닿는 곳일수록 밝게
    scene.globalAlpha = 0.45;
    scene.drawImage(rim.canvas, 0, 0);

    // 전등 아래 떠다니는 먼지
    scene.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const k = i % at.length;
      const x = at[k][0] - reach * 0.6 + ((i * 37 + time * (4 + (i % 3))) % (reach * 1.2));
      const y = 60 + ((i * 53 + time * (6 + (i % 4))) % 180);
      scene.globalAlpha = levels[k] * at[k][1] * 0.5 * (0.5 + 0.5 * Math.sin(time * 1.3 + i));
      scene.fillStyle = `rgb(${tint.join(' ')})`;
      scene.fillRect(Math.round(x), Math.round(y), 1, 1);
    }

    scene.globalCompositeOperation = 'source-over';
    scene.globalAlpha = 1;
    drawGlow?.(scene);
    return scene.canvas;
  }
  window.Light = { setup, render, lamps, LIGHTS };
})();
