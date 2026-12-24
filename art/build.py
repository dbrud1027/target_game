"""원본 그림(.cache/art)을 게임 규격 스프라이트(art/sprites)로 바꾼다.  사용법: python art/build.py [이름...]
규격: 화면 640x360 기준 1칸 = 도트 1개. 직원 약 40, 괴물 최대 150, 층 540x180 도트."""
import json
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

import pixelize as px

OUT = px.ROOT / 'art' / 'sprites'
ROOMS = ['office', 'meeting', 'pantry', 'server', 'lounge', 'archive', 'executive']
STAFF_A = ['idle', 'walk1', 'walk2', 'work1', 'talk', 'run1']
STAFF_B = ['run2', 'work2', 'freeze', 'grab1', 'grab2', 'sick', 'convulse', 'transform']
MONSTER = ['move1', 'move2', 'attack', 'charge', 'hurt', 'climb']
BLOOD = ['burst1', 'burst2', 'burst3', 'burst4', 'stain1', 'stain2', 'stain3', 'stain4']
SHADOW = ['death1', 'death2', 'death3', 'death4', 'blast1', 'blast2', 'blast3', 'blast4']

GREYS = 14  # 팔레트 앞쪽 14색이 검정에서 흰색으로 가는 회색
NAVY, SKY, ICE, PALE, DEEP_GREEN, DEEP_TEAL = 23, 25, 26, 27, 28, 34
NEON = {18: NAVY, 19: SKY, 20: SKY, 21: ICE, 22: PALE}
# 머리카락은 검게, 양복은 한 단계 밝게: 어두운 방에서도 사람이 먼저 보이도록
STAFF_TONE = {2: 1, 3: 1, 4: 1, 5: 2, 6: 7, 7: 8, 8: 9, NAVY: 2, DEEP_GREEN: 1, DEEP_TEAL: 1}
# 괴물은 벽보다 확실히 어둡게
SHADOW_TONE = {2: 1, 3: 1, 4: 2, 5: 3, 6: 3, 7: 4, 8: 5, 9: 6, NAVY: 3, NAVY + 1: 4, DEEP_GREEN: 2, DEEP_TEAL: 2}
WALL = 6


def tone(a, table):
    out = a.copy()
    for old, new in table.items():
        out[a == old] = new
    return out


def tidy(a, rounds=4):
    """넓은 면에 흩어진 한 단계 차이 얼룩을 주변 색으로 정리한다"""
    for _ in range(rounds):
        pad = np.pad(a, 1, mode='edge')
        around = np.stack([pad[1 + dy : pad.shape[0] - 1 + dy, 1 + dx : pad.shape[1] - 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx])
        counts = np.stack([(around == v).sum(0) for v in range(GREYS)])
        best, votes = counts.argmax(0), counts.max(0)
        a = np.where((a >= 0) & (a < GREYS) & (np.abs(a - best) == 1) & (votes >= 5), best, a)
        colour = np.stack([(around == v).sum(0) for v in range(GREYS, len(px.PALETTE))])
        a = np.where((a >= GREYS) & (colour.max(0) >= 5), colour.argmax(0) + GREYS, a)
    return a


def frames(name, pitch, rows, cols, table):
    a = tone(px.indexed(px.snap(px.load(name), pitch)), table)
    return [img for img, _ in px.split(a, rows, cols)]


def cells(name, pitch, rows, cols, table):
    """흩어진 방울과 조각이 많은 효과는 덩어리 대신 칸 그대로 자른다"""
    a = tone(px.indexed(px.snap(px.load(name), pitch)), table)
    h, w = a.shape[0] // rows, a.shape[1] // cols
    ink = (a != px.CLEAR).astype(int)

    def gap(sums, middle, reach):
        near = range(middle - reach, middle + reach)
        return min(near, key=lambda i: (sums[i], abs(i - middle)))

    ys = [0, *[gap(ink.sum(1), h * r, h // 5) for r in range(1, rows)], a.shape[0]]
    out = []
    for y0, y1 in zip(ys, ys[1:]):
        xs = [0, *[gap(ink[y0:y1].sum(0), w * c, w // 5) for c in range(1, cols)], a.shape[1]]
        for x0, x1 in zip(xs, xs[1:]):
            part = a[y0:y1, x0:x1]
            used = np.flatnonzero((part != px.CLEAR).any(1))
            cols_used = np.flatnonzero((part != px.CLEAR).any(0))
            out.append(part[used[0] : used[-1] + 1, cols_used[0] : cols_used[-1] + 1])
    return out


def eyes(img):
    """색 있는 눈동자가 들어 있는 밝은 덩어리만 남긴다. 정전 때 이것만 빛난다 (이빨과 셔츠는 빠진다)"""
    from scipy import ndimage

    label, n = ndimage.label(img >= 11, structure=np.ones((3, 3)))
    lit = [k for k in range(1, n + 1) if (label == k).sum() >= 6 and (img[label == k] >= 18).any()]
    return np.where(np.isin(label, lit), img, px.CLEAR)


def anchor(img):
    """몸무게 중심을 좌우 기준으로 삼아, 팔을 뻗어도 몸이 옆으로 튀지 않게 한다"""
    mass = (img != px.CLEAR).sum(0).astype(float) ** 2
    return int(round((mass * np.arange(len(mass))).sum() / mass.sum()))


def pack(name, images, names, cols, glow=None):
    """모든 칸의 발밑 가운데가 같은 자리에 오도록 한 장에 모은다. glow 는 어둠 위에 다시 그릴 빛나는 부분"""
    at = [anchor(i) for i in images]
    left, right = max(at), max(i.shape[1] - a for i, a in zip(images, at))
    w, h = left + right, max(i.shape[0] for i in images)
    rows = -(-len(images) // cols)
    for suffix, layer in (('', images), ('_glow', glow)):
        if layer is None:
            continue
        sheet = np.full((h * rows, w * cols), px.CLEAR)
        for k, (img, a) in enumerate(zip(layer, at)):
            y, x = (k // cols + 1) * h - img.shape[0], (k % cols) * w + left - a
            sheet[y : y + img.shape[0], x : x + img.shape[1]] = img
        px.to_image(sheet).save(OUT / f'{name}{suffix}.png', optimize=True)
    return {name: {'w': w, 'h': h, 'x': left, 'cols': cols, 'frames': {n: k for k, n in enumerate(names)}, 'heights': [int(i.shape[0]) for i in images]}}


def scene(name, w, h):
    rgb = px.load(name)
    small = np.asarray(Image.fromarray(rgb.astype(np.uint8)).resize((w, h), Image.BOX))
    sharp = px.snap(rgb, rgb.shape[1] / w)
    small = sharp if sharp.shape[:2] == (h, w) else small
    a = px.quantize(small)
    if name.startswith('room_'):
        if name == 'room_meeting':
            a = tone(a, {ICE: SKY, 19: ICE, 20: ICE})  # 큰 화면이 너무 밝지 않게
        a = tone(a, NEON)  # 네온 파랑은 핏자국에만 쓴다
        flat = small[20:150, 60:].reshape(-1, 3) // 6
        values, counts = np.unique(flat, axis=0, return_counts=True)
        wall = values[counts.argmax()] * 6 + 3
        a[np.abs(small.astype(int) - wall).max(2) <= (6 if name in ('room_meeting', 'room_pantry') else 11)] = WALL
    a = tidy(a)
    if name.startswith('room_'):  # 전등은 한 가지 색으로
        lamps = a[11:18]
        coloured = lamps[lamps >= PALE - 2]
        if len(coloured) > 200:
            lamps[lamps >= PALE - 2] = np.bincount(coloured).argmax()
        light = np.where(a >= NAVY, a, px.CLEAR)
        light[:18] = light[166:] = px.CLEAR
        px.to_image(light).save(OUT / f'{name}_glow.png', optimize=True)
    px.to_image(a).save(OUT / f'{name}.png', optimize=True)
    return {name: {'w': w, 'h': h}}


def unify():
    """층이 매끈하게 쌓이도록 계단실, 천장, 바닥은 모든 방이 사무실 것을 함께 쓴다"""
    base = Image.open(OUT / 'room_office.png').convert('RGBA')
    floor = Image.new('RGBA', (540, 14), tuple(int(v) for v in px.COLORS[2]) + (255,))
    floor.paste(tuple(int(v) for v in px.COLORS[7]) + (255,), (0, 0, 540, 1))
    floor.paste(tuple(int(v) for v in px.COLORS[4]) + (255,), (0, 1, 540, 2))
    for room in ROOMS:
        path = OUT / f'room_{room}.png'
        if path.exists():
            im = Image.open(path).convert('RGBA')
            im.paste(base.crop((0, 0, 52, 180)), (0, 0))
            im.paste(base.crop((0, 0, 540, 11)), (0, 0))
            if room == 'meeting':  # 전등 빛이 벽과 너무 비슷해 얼룩지므로 탕비실의 빛 모양을 쓴다. 프로젝터 기둥은 남긴다
                light = Image.open(OUT / 'room_pantry.png').convert('RGBA')
                for x0, x1 in ((55, 163), (175, 540)):
                    im.paste(light.crop((x0, 18, x1, 47)), (x0, 18))
            im.paste(floor, (0, 166))
            im.save(path, optimize=True)


def job(name):
    if name == 'staff':
        a, b = frames('staff_a', 7.8, 2, 6, STAFF_TONE), frames('staff_b', 8.5, 2, 8, STAFF_TONE)
        names = [f'{who}_{pose}' for who in ('man', 'woman') for pose in STAFF_A + STAFF_B]
        images = a[:6] + b[:8] + a[6:] + b[8:]
        dark = [np.full_like(i, px.CLEAR) for i in images]
        for k, n in enumerate(names):
            if n.endswith('transform'):
                dark[k] = np.where((images[k] >= 11) & (images[k] < GREYS), images[k], px.CLEAR)
                dark[k][len(dark[k]) // 2 :] = px.CLEAR
            elif n.endswith('convulse'):
                dark[k] = np.where(images[k] >= ICE, images[k], px.CLEAR)
                dark[k][len(dark[k]) // 3 :] = px.CLEAR
        return pack('staff', images, names, 14, dark)
    if name.startswith('m_'):
        images = frames(name, 6.9, 2, 3, SHADOW_TONE)
        return pack(name, images, MONSTER, 6, [eyes(i) for i in images])
    if name == 'fx_blood':
        return pack(name, cells(name, 6.5, 2, 4, {}), BLOOD, 4)
    if name == 'fx_shadow':
        return pack(name, cells(name, 4.2, 2, 4, SHADOW_TONE), SHADOW, 4)
    return scene(name, *((640, 360) if name == 'city' else (540, 180)))


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    names = sys.argv[1:] or ['staff', *[f'm_{r}' for r in ROOMS], *[f'room_{r}' for r in ROOMS], 'fx_blood', 'fx_shadow', 'city', 'shutter']
    meta_path = OUT / 'sprites.js'
    meta = json.loads(meta_path.read_text('utf8').split('=', 1)[1].rstrip(';\n')) if meta_path.exists() else {}
    with Pool(8) as pool:
        for part in pool.imap_unordered(job, names):
            meta |= part
            print(*part)
    unify()
    meta_path.write_text('window.SPRITES = ' + json.dumps(dict(sorted(meta.items())), ensure_ascii=False, indent=1) + ';\n', 'utf8')
