import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame } from './helpers.mjs';

test('START 를 누르면 누른 자리에 총알 자국이 남고, 1초쯤 뒤 게임 방법으로 넘어간다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  assert.equal(await page.title(), 'OVERTIME');
  const marks = [];
  for (const press of ['click', 'Enter']) {
    const box = await page.locator('#start').boundingBox();
    assert.ok(Math.abs(box.x + box.width / 2 - 960) < 2, '버튼은 가로 한가운데');
    const at = { x: box.width * 0.7, y: box.height * 0.5 };
    await page.mouse.move(box.x + at.x, box.y + at.y);
    await page.waitForTimeout(80);
    // 총알 자국이 실제로 그려지는지 버튼 그림의 달라진 화소로 확인한다.
    // 연출이 1초면 끝나므로, 컴퓨터가 바빠도 때를 놓치지 않게 비교와 시간 재기를 페이지 안에서 한다
    await page.evaluate(({ x, y, width, height }) => {
      const read = () => document.getElementById('stage').getContext('2d').getImageData(x, y, width, height).data;
      const before = read();
      const seen = (window.seen = {});
      const watch = () => {
        const { screen, title } = __game;
        if (title.shot) seen.began ??= performance.now();
        if (title.shot?.age > 0.25 && !seen.mark) {
          Object.assign(seen, { mark: [title.shot.x, title.shot.y], screen, changed: read().filter((v, i) => Math.abs(v - before[i]) > 40).length });
        }
        if (screen === 'guide') seen.took = performance.now() - seen.began;
        else requestAnimationFrame(watch);
      };
      watch();
    }, box);
    if (press === 'click') await page.mouse.click(box.x + at.x, box.y + at.y);
    else {
      await page.focus('#start');
      await page.keyboard.press('Enter');
    }
    await page.waitForFunction(() => window.seen.took);
    const seen = await page.evaluate(() => window.seen);
    assert.ok(seen.changed > 1500, '버튼에 자국이 보인다');
    assert.equal(seen.screen, 'title', '자국을 보여 주는 동안은 아직 타이틀');
    assert.ok(seen.took > 700 && seen.took < 2500, `넘어가는 데 ${seen.took}ms`);
    marks.push(seen.mark);
    await page.click('#guide-start');
    await page.keyboard.press('Escape');
    await page.click('#pause-quit');
    assert.equal(await game.state(() => __game.title.shot), null, '타이틀로 돌아오면 새 버튼');
  }
  assert.deepEqual(marks, [[111, 27], [80, 27]], '누른 자리, 키보드면 한가운데');
  assert.deepEqual(game.errors, []);
});

test('게임 방법: 네 장을 버튼과 방향키로 넘기고, 장마다 같은 크기의 움직이는 장면이 나온다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  await page.click('#start');
  await page.waitForFunction(() => __game.screen === 'guide');
  const read = async () => {
    await page.waitForFunction(() => document.getElementById('guide-image').naturalWidth > 0);
    return page.evaluate(async () => {
      const bytes = new Uint8Array(await (await fetch(document.getElementById('guide-image').src)).arrayBuffer());
      let frames = 0; // 한 장마다 붙는 표시(21 F9 04)를 센다
      for (let i = 0; i < bytes.length - 2; i++) if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 4) frames++;
      const { width, height } = document.getElementById('guide-image').getBoundingClientRect();
      return { title: document.getElementById('guide-title').textContent, size: `${width}x${height}`, gif: String.fromCharCode(...bytes.slice(0, 3)), frames };
    });
  };
  const pages = [await read()];
  assert.ok(await page.isDisabled('#guide-prev'));
  await page.click('#guide-next');
  pages.push(await read());
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('ArrowRight');
    pages.push(await read());
  }
  assert.ok(await page.isDisabled('#guide-next'));
  const warning = page.locator('#guide-lines em');
  assert.equal(await warning.textContent(), '멀쩡한 직원을 3번 쏘면 해고되니 주의하세요.');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#guide-lines em, #guide-lines em *')].map((e) => getComputedStyle(e).color)), Array(2).fill('rgb(255, 90, 71)'));
  assert.deepEqual(pages.map((p) => p.title), ['당신의 임무', '층 이동', '직원의 변이', '발사']);
  assert.ok(pages.every((p) => p.size === pages[0].size), JSON.stringify(pages));
  assert.deepEqual(await page.locator('[data-screen=guide] .buttons button').allTextContents(), ['근무 시작']);
  assert.ok(pages.every((p) => p.gif === 'GIF' && p.frames > 60), JSON.stringify(pages));
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.textContent('#guide-count'), '3 / 4');
  await page.waitForTimeout(300);
  assert.equal(await game.state(() => __game.state.actors.some((a) => a.infection)), false, '설명을 읽는 동안에는 아무도 변하지 않는다');
  await page.click('#guide-start');
  assert.deepEqual(await game.state(() => [__game.screen, __game.state.params.level]), ['playing', 1]);
  assert.deepEqual(game.errors, []);
});

test('옵션: 타이틀과 일시정지에서 열리고, 바꾼 값은 바로 적용되고 다시 켜도 남는다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  const values = () => page.evaluate(() => [__game.aim.sensitivity, ...['opt-volume-value', 'opt-sound', 'opt-fullscreen'].map((id) => document.getElementById(id).textContent)]);
  await page.click('#option');
  assert.deepEqual(await values(), [1, '70%', '켜짐', '켜짐']);
  await page.focus('#opt-sensitivity');
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  await page.focus('#opt-volume');
  await page.keyboard.press('ArrowLeft');
  await page.click('#opt-fullscreen');
  await page.keyboard.press('m');
  assert.deepEqual(await values(), [1.5, '65%', '꺼짐', '꺼짐']);

  // 시험해 보는 칸 안에서도 움직인 거리에 감도가 곱해진다
  const pad = await page.locator('#opt-pad').boundingBox();
  const dot = () => page.evaluate(() => new DOMMatrix(document.querySelector('#opt-pad i').style.transform).e);
  await page.mouse.move(pad.x + 100, pad.y + 50);
  await page.mouse.move(pad.x + 101, pad.y + 50);
  const from = await dot();
  await page.mouse.move(pad.x + 201, pad.y + 50);
  assert.ok(Math.abs((await dot()) - from - 150) < 1);

  await page.keyboard.press('Escape');
  assert.equal(await game.state(() => __game.screen), 'title');
  await page.reload();
  await page.waitForFunction(() => globalThis.__game);
  await game.start();
  await page.keyboard.press('Escape');
  const tops = await page.evaluate(() => ['resume', 'pause-options', 'pause-quit'].map((id) => document.getElementById(id).getBoundingClientRect().top));
  assert.ok(tops[1] > tops[0] && tops[2] - tops[1] > (tops[1] - tops[0]) * 1.2, `처음으로는 다른 두 버튼보다 떨어져 있다: ${tops}`);
  await page.click('#pause-options');
  assert.deepEqual(await values(), [1.5, '65%', '꺼짐', '꺼짐']);
  await page.click('#opt-reset');
  assert.deepEqual(await values(), [1, '70%', '켜짐', '켜짐']);
  assert.equal(await page.textContent('#opt-close'), '저장');
  await page.click('#opt-close');
  assert.equal(await game.state(() => __game.screen), 'pause', '일시정지에서 열었으면 일시정지로 돌아간다');
  assert.deepEqual(game.errors, []);
});

test('게임 중에는 마우스를 붙잡아 감도를 곱하고, 놓으면 멈춘다', async (t) => {
  const game = await openGame();
  t.after(game.close);
  const { page } = game;
  await game.start();
  await page.waitForFunction(() => __game.aim.locked);
  const at = () => page.evaluate(() => [__game.aim.x, __game.aim.y]);
  await page.mouse.move(900, 500);
  await page.evaluate(() => (__game.aim.sensitivity = 0.5));
  const [x, y] = await at();
  await page.mouse.move(1000, 540);
  assert.deepEqual(await at(), [x + 50, y + 20]);
  await page.evaluate(() => (__game.aim.sensitivity = 3));
  await page.mouse.move(1900, 1070);
  assert.deepEqual(await at(), [1919, 1079], '조준점은 화면 밖으로 나가지 않는다');
  await page.waitForTimeout(700); // 시작 직후에 풀린 것은 다시 붙잡으므로 그때를 넘긴다
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForFunction(() => __game.screen === 'pause');
  await page.click('#resume');
  assert.equal(await game.state(() => __game.screen), 'playing');
  assert.deepEqual(game.errors, []);
});

test('글자는 모두 갈무리 픽셀 폰트로 나온다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { loaded, plain } = await game.page.evaluate(() => ({
    loaded: [...document.fonts].map((f) => `${f.family} ${f.weight === '700' ? '굵게' : '보통'} ${f.status}`),
    plain: [...document.querySelectorAll('body *')].filter((e) => e.textContent.trim() && !/^"?Galmuri(9|11|14)/.test(getComputedStyle(e).fontFamily)).map((e) => e.id || e.tagName),
  }));
  assert.deepEqual(loaded, ['Galmuri9 보통 loaded', 'Galmuri11 보통 loaded', 'Galmuri11 굵게 loaded', 'Galmuri14 보통 loaded']);
  assert.deepEqual(plain, []);
});

test('마우스를 붙잡지 못하는 창에서도 옵션에서 고른 감도가 게임에 적용된다', async (t) => {
  const game = await openGame({ params: '&windowed=1' });
  t.after(game.close);
  const { page } = game;
  const at = () => page.evaluate(() => [__game.aim.x, __game.aim.y]);
  const choose = async (value) => {
    await page.keyboard.press('Escape');
    await page.click('#pause-options');
    await page.fill('#opt-sensitivity', String(value));
    await page.click('#opt-close');
    await page.click('#resume');
    await page.waitForTimeout(400); // 시작 직후에는 클릭이 잠겨 있다
    await page.mouse.move(960, 540);
  };
  await game.start();
  for (const value of [0.5, 2]) {
    await choose(value);
    const [x, y] = await at();
    await page.mouse.move(1060, 580);
    const moved = await at();
    assert.deepEqual(moved, [x + 100 * value, y + 40 * value], `감도 ${value}배`);
    const { shots } = await game.state(() => ({ shots: __game.state.shots }));
    await page.mouse.down();
    await page.mouse.up();
    assert.deepEqual([await at(), await game.state(() => __game.state.shots)], [moved, shots + 1], '쏘는 순간 조준점이 튀지 않는다');
    // 네 구석까지 모두 겨눌 수 있다
    for (const [px, py] of [[1919, 1079], [0, 0], [1919, 0], [0, 1079]]) {
      await page.mouse.move(px, py, { steps: 25 });
      assert.deepEqual((await at()).map(Math.round), [px, py]);
    }
  }
  assert.deepEqual(game.errors, []);
});
