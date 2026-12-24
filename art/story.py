"""게임 방법 첫 장에 넣을 스토리 장면을 만든다. 배경과 저격수 그림을 겹치고 비, 숨, 코트 자락, 전등을 움직인다.
사용법: python art/story.py  → public/guide/story.gif (다른 설명 GIF 와 같은 480x270 도트)"""
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image

import pixelize as px
from build import BAYER, GREYS, shrink, tidy

W, H = 480, 270
DELAY = 60  # 한 장의 길이(ms)
FRAMES = 120  # 끝과 처음이 이어지도록 모든 움직임의 주기가 이 수를 나눈다
ROOF_LINE = 229
SNIPER_X = 10  # 저격수의 왼쪽 끝
WAIST = 58  # 숨 쉴 때 이 줄 위쪽만 움직인다
COAT = 34  # 바람에 날리는 코트 자락의 폭
LENS = (110, 19)  # 저격수 그림 안에서 조준경 렌즈의 자리
MAST = (139, 132)  # 멀리 있는 철탑의 붉은 등
EYE = (388, 118)  # 괴물의 눈
# 방: 위, 아래, 색
ROOMS = [(10, 55, 'office'), (59, 101, 'meeting'), (105, 146, 'pantry'), (150, 188, 'server'), (192, 227, 'lounge'), (231, 266, 'archive')]
LEFT, RIGHT = 281, 477
BRIGHT = {'office': 0.8, 'meeting': 0.75, 'pantry': 1, 'server': 0.7, 'lounge': 0.72, 'archive': 0.75}
rng = np.random.default_rng(3)


def steps(value, levels=9):
    """밝기를 몇 단계로 끊고 경계만 점묘로 섞는다"""
    grain = np.tile(BAYER, (H // 4 + 1, W // 4 + 1))[:H, :W]
    return np.floor(value * levels + grain * 0.9) / levels


def backdrop():
    raw = shrink('story', W, H)
    a = tidy(px.quantize(raw, [*range(GREYS), *px.HUE['office']]))
    for top, bottom, name in ROOMS:  # 방마다 자기 색만 쓴다
        a[top:bottom, LEFT:RIGHT] = tidy(px.quantize(raw[top:bottom, LEFT:RIGHT], [*range(GREYS), *px.HUE[name]]))
    # 저격수가 설 자리의 문과 가방은 옆의 밤 풍경으로 덮는다
    top = 168
    a[top : ROOF_LINE - 1, :86] = a[top : ROOF_LINE - 1, 86:172][:, ::-1]
    a[ROOF_LINE - 1 : ROOF_LINE + 8, :86] = a[ROOF_LINE - 1 : ROOF_LINE + 8, 100:186]
    luma = raw.astype(float) @ [0.3, 0.59, 0.11]
    bright = luma > 165  # 전등과 모니터는 스스로 빛난다
    top, bottom, _ = ROOMS[2]
    bright[top:bottom] = luma[top:bottom] > 225  # 노란 벽은 원래 밝다
    bright[:, :LEFT] = False
    return a, bright


def lamps_of(bright, top):
    """방 천장에 달린 등의 가운데 자리"""
    row = bright[top + 1 : top + 8, LEFT:RIGHT].any(0)
    edges = np.flatnonzero(np.diff(np.pad(row.astype(int), 1)))
    return [(LEFT + (s + e) / 2, (e - s) / 2) for s, e in edges.reshape(-1, 2) if e - s > 12]


def light(bright):
    """등 아래는 밝고 구석은 어둡게. 게임 속 방처럼 보이게 한다"""
    out = np.ones((H, W))
    ys, xs = np.mgrid[:H, :W]
    for top, bottom, name in ROOMS:
        inside = (ys >= top) & (ys < bottom) & (xs >= LEFT) & (xs < RIGHT)
        down = np.clip((ys - top) / (bottom - top), 0, 1)
        glow = np.zeros((H, W))
        for x, half in lamps_of(bright, top):
            glow = np.maximum(glow, np.clip((half + 6 + down * 13 - np.abs(xs - x)) / 10, 0, 1) * (1 - down * 0.45))
        out[inside] = (BRIGHT[name] * (0.3 + 0.7 * glow))[inside]
    return out


def main():
    a, shine = backdrop()
    rgb = px.COLORS[np.maximum(a, 0)].astype(float)
    shade = light(shine)
    figure = tidy(px.indexed(px.snap(px.load('sniper'), 10), [*range(GREYS), *px.SKIN[:3]]))
    ys, xs = np.nonzero(figure != px.CLEAR)
    figure = figure[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    tall, wide = figure.shape
    drops = [(rng.integers(0, W), rng.integers(0, H), rng.integers(3, 6)) for _ in range(46)]
    leds = [tuple(p) for p in np.argwhere((a == px.HUE['server'][2]) | (a == px.HUE['server'][3])) if 334 < p[1] < 434]

    folder = px.ROOT / '.cache' / 'guide' / 'story'
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    for k in range(FRAMES):
        # 괴물이 있는 방은 전등이 껌뻑이다 나간다
        level = shade.copy()
        dark = k in (30, 31, 35) or 38 <= k < 56
        top, bottom, _ = ROOMS[2]
        if dark:
            level[top:bottom, LEFT:RIGHT] *= 0.16
        lit = steps(level)
        keep = shine.copy()
        if dark:
            keep[top:bottom] = False
        frame = np.where(keep[..., None], rgb, rgb * lit[..., None])
        if not 84 <= k < 87:  # 가끔 눈을 감는다
            x, y = EYE
            eye = rgb[y - 3 : y + 4, x - 3 : x + 4]
            frame[y - 3 : y + 4, x - 3 : x + 4] = np.where((eye.min(2) > 150)[..., None], eye, frame[y - 3 : y + 4, x - 3 : x + 4])
        else:
            x, y = EYE
            frame[y - 3 : y + 4, x - 3 : x + 4] = px.COLORS[1]
        for i, (y, x) in enumerate(leds):  # 서버의 작은 불빛
            if (k // 6 + i * 7) % 5 == 0:
                frame[y, x] = px.COLORS[px.HUE['server'][0]]
        if k % 30 < 15:  # 철탑의 붉은 등
            frame[MAST[1] - 1 : MAST[1] + 1, MAST[0] - 1 : MAST[0] + 1] = (255, 58, 48)

        # 저격수: 천천히 숨을 쉬고, 코트 자락이 바람에 날린다
        breath = 1 if k % 40 >= 20 else 0
        for y in range(tall):
            for x in range(wide):
                from_y = y - breath if y < WAIST else y
                if x < COAT and y > WAIST:
                    from_y = y + int(round(np.sin((k / FRAMES * 5 + x / 26) * 2 * np.pi) * (1 - x / COAT) * 1.6))
                if not 0 <= from_y < tall or figure[from_y, x] == px.CLEAR:
                    continue
                at = ROOF_LINE - tall + y + 1
                if at <= ROOF_LINE:
                    frame[at, SNIPER_X + x] = px.COLORS[figure[from_y, x]]
        # 렌즈에 걸리는 반짝임
        spark = {70: 1, 71: 3, 72: 5, 73: 5, 74: 3, 75: 1}.get(k, 0)
        if spark:
            x, y = SNIPER_X + LENS[0], ROOF_LINE - tall + 1 + LENS[1] + breath
            frame[y, x - spark : x + spark + 1] = frame[y - spark : y + spark + 1, x] = (232, 246, 255)
        # 비. 건물 안에는 내리지 않는다
        for x, y, turns in drops:
            y = (y + k * turns * H // FRAMES) % H
            for step in range(7):
                v, u = (y + step) % H, (x - step // 4) % W
                if u < LEFT - 6 or v % 270 < 9:
                    frame[v, u] = frame[v, u] * 0.82 + np.array([190, 205, 230]) * 0.18
        Image.fromarray(frame.clip(0, 255).astype(np.uint8)).save(folder / f'{k:03d}.png')
    subprocess.run([sys.executable, px.ROOT / 'art' / 'gif.py', folder, px.ROOT / 'public' / 'guide' / 'story.gif', str(DELAY)], check=True)


if __name__ == '__main__':
    main()
