"""원본 그림(.cache/art)을 게임이 쓰는 도트(public/sprites)와 자리 정보(public/src/sheets.js, hitmasks.js)로 바꾼다.
사용법: python art/build.py [이름...]
규격: 화면 전체가 960x540 도트. 게임 좌표 1칸 = 도트 1.5개. 직원 72, 괴물 약 220, 층 810x270 도트."""
import json
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

import pixelize as px

OUT = px.ROOT / 'public' / 'sprites'
SRC = px.ROOT / 'public' / 'src'
ROOMS = ['office', 'meeting', 'pantry', 'server', 'lounge', 'archive', 'executive']
STAFF = ['idle', 'walk1', 'walk2', 'work1', 'work2', 'talk', 'run1', 'run2', 'freeze', 'grab1', 'grab2', 'sick', 'convulse', 'transform', 'fallen']
SITTING = ['type1', 'type2', 'rest', 'phone', 'sitsick']
SEATED = {'man': 0.775, 'woman': 0.79}  # 앉은 그림은 크게 그려져서 머리 크기가 서 있는 그림과 같아지게 줄인다
HIP = 9  # 앉은 그림에서 엉덩이 왼쪽 끝부터 좌석 한가운데까지
STAFF_DOT = {'man': 9.1, 'woman': 8.95}  # 원본에서 도트 하나의 크기. 남자가 여자보다 조금 크게
W, H, GROUND, TOP, STAIRS = 810, 270, 249, 30, 78  # 층의 크기, 바닥선, 전등 아래쪽, 계단실 폭
LAMPS = [163, 329, 497, 666]  # 그림 속 전등 자리
FIXTURES = ['tube', 'spot', 'dome', 'cage', 'disc', 'cone', 'track', 'broken']
MONSTER_DOT = 6.9 / 1.5  # 승인받은 크기를 유지하면서 도트만 1.5배 촘촘하게
MONSTER = ['move1', 'move2', 'attack', 'charge', 'hurt', 'climb']
# 괴물의 급소(머리): 자세마다 발밑 가운데에서 본 머리 중심(오른쪽, 위)과 반 크기. 단위는 도트
HEADS = {
    'office': ((21, 22), [(62, 150), (68, 152), (64, 154), (27, 170), (2, 202), (24, 136)]),
    'meeting': ((22, 22), [(61, 174), (71, 170), (65, 172), (36, 204), (-70, 195), (10, 192)]),
    'pantry': ((24, 22), [(56, 170), (63, 168), (61, 168), (25, 174), (-36, 174), (7, 168)]),
    'server': ((20, 20), [(46, 162), (41, 164), (65, 164), (38, 140), (39, 181), (22, 127)]),
    'lounge': ((21, 24), [(86, 176), (90, 179), (96, 166), (47, 172), (41, 180), (22, 170)]),
    'archive': ((18, 30), [(66, 180), (79, 176), (110, 176), (42, 196), (33, 213), (22, 168)]),
    'executive': ((17, 21), [(50, 154), (40, 158), (51, 154), (32, 178), (-16, 177), (8, 160)]),
}
BLOOD = [f'{kind}{k}' for kind in ('burst', 'wall', 'pool') for k in (1, 2, 3, 4)]
SHADOW = ['death1', 'death2', 'death3', 'death4', 'blast1', 'blast2', 'blast3', 'blast4']

GREYS = 14  # 팔레트 앞쪽 14색이 검정에서 흰색으로 가는 회색
NAVY, DEEP_GREEN, DEEP_TEAL = 23, 28, 34
# 괴물은 벽보다 확실히 어둡게
SHADOW_TONE = {2: 1, 3: 1, 4: 2, 5: 3, 6: 3, 7: 4, 8: 5, 9: 6, NAVY: 3, NAVY + 1: 4, DEEP_GREEN: 2, DEEP_TEAL: 2}
CITY_TONE = {3: 1, 4: 2, 5: 3, 6: 4, 7: 6}  # 밤하늘은 더 검게, 달은 그대로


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


def digits(v):
    return np.base_repr(int(v) + 200, 36).lower().rjust(2, '0')


def solid(img, at, head, close, grow, step):
    """맞는 범위. 그림의 윤곽에서 좁은 틈(close)을 메우고 조금(grow) 넓힌다. 좌표는 발밑 가운데가 (0, 0), 위가 +
    rows: 아래에서 위로 step 도트마다 한 줄, 한 줄은 [왼쪽, 오른쪽) 구간들을 36진수 두 자리로 이은 글자"""
    from scipy.ndimage import binary_closing, binary_dilation, distance_transform_edt

    def disk(r):
        y, x = np.ogrid[-r : r + 1, -r : r + 1]
        return x * x + y * y <= r * r + r

    pad = close + grow + 1
    mask = binary_dilation(binary_closing(np.pad(img != px.CLEAR, pad), disk(close)), disk(grow))
    left, foot = at + pad, mask.shape[0] - pad  # 발밑 가운데의 자리
    ys, xs = np.nonzero(mask)
    out = {'box': [int(xs.min() - left), 0, int(xs.max() + 1 - left), int(foot - ys.min())]}
    rest = mask.copy()
    if head:
        (hw, hh), (cx, up) = head
        x0, x1, y0, y1 = cx - hw, cx + hw, up - hh, up + hh
        out['head'] = [x0, y0, x1, y1]
        inside = np.zeros_like(mask)
        inside[max(0, foot - y1) : foot - y0, max(0, x0 + left) : x1 + left] = True
        rest &= ~inside
        assert (mask & inside).mean() > 0, '머리 자리가 비었다'
        depth = distance_transform_edt(mask & inside)
        y, x = np.unravel_index(depth.argmax(), depth.shape)
        out['headAt'] = [int(x - left), int(foot - y)]
    depth = distance_transform_edt(rest)
    y, x = np.unravel_index(depth.argmax(), depth.shape)
    out['bodyAt'] = [int(x - left), int(foot - y)]  # 몸에서 가장 두툼한 곳
    rows = []
    for up in range(0, foot, step):
        line = np.diff(np.r_[0, mask[foot - 1 - up].astype(int), 0])
        rows.append(''.join(digits(a - left) + digits(b - left) for a, b in zip(np.flatnonzero(line == 1), np.flatnonzero(line == -1))))
    out['rows'] = '.'.join(rows).rstrip('.')
    return out


def pack(name, images, names, cols, glow=None, heads=None, close=0, grow=0, step=0, at=None):
    """모든 칸의 발밑 가운데가 같은 자리에 오도록 한 장에 모은다. glow 는 어둠 위에 다시 그릴 빛나는 부분"""
    at = at or [anchor(i) for i in images]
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
    layout = {'w': w, 'h': h, 'x': left, 'cols': cols, 'frames': {n: k for k, n in enumerate(names)}, 'heights': [int(i.shape[0]) for i in images]}
    hits = {n: solid(img, a, (heads[0], heads[1][k]) if heads else None, close, grow, step) for k, (n, img, a) in enumerate(zip(names, images, at))} if step else None
    return {name: {**layout, **({'hits': {'step': step, **hits}} if hits else {})}}


def shrink(name, w, h):
    rgb = px.load(name)
    sharp = px.snap(rgb, rgb.shape[1] / w)
    return sharp if sharp.shape[:2] == (h, w) else np.asarray(Image.fromarray(rgb.astype(np.uint8)).resize((w, h), Image.BOX))


def scene(name, w, h, table=None):
    px.to_image(tidy(tone(px.quantize(shrink(name, w, h)), table or {}))).save(OUT / f'{name}.png', optimize=True)
    return {name: {'w': w, 'h': h}}


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


def room(name):
    """방 하나를 재질(빛이 없는 그림), 스스로 빛나는 부분, 그 빛이 주변에 번지는 모양으로 나눈다. 전등 빛은 light.js 가 비춘다."""
    from scipy.ndimage import gaussian_filter

    hue = px.HUE[name.removeprefix('room_')]
    a = tidy(px.quantize(shrink(name, W, H), [*range(GREYS), *hue]))
    # 벽의 얼룩은 벽 한가운데 색으로 고르게
    rgb = shrink(name, W, H).astype(float)
    part = a[TOP:150, STAIRS:]
    wall = np.bincount(part[part < GREYS]).argmax()
    plain = np.median(rgb[TOP:150, STAIRS:][part == wall], 0)
    a[(np.abs(a - wall) <= 1) & (np.abs(rgb - plain).max(2) < 9)] = wall
    # 그림 속 전등은 지운다. 등기구는 light.js 가 방마다 다르게 단다
    between = np.r_[230:262, 396:430, 564:598]
    top = next(r for r in range(8, TOP) if np.median(a[r, between]) == wall)
    for x in LAMPS:
        box = slice(x - 58, x + 58)
        a[top:TOP + 3, box] = a[TOP + 3, box]
        a[:top, box] = np.median(a[:top, between], 1).astype(int)[:, None]
    shining = a >= hue[1]
    shining[:, :STAIRS] = shining[GROUND:] = False

    grey = px.COLORS[np.minimum(a, GREYS - 1)] / 255
    lifted = np.clip((grey - 0.02) / 0.98, 0, 1) ** 0.62  # 빛을 곱할 재질이라 벽을 밝혀 둔다. 검정은 검정 그대로
    base = np.where((a >= hue[0])[..., None], px.COLORS[a] / 255, lifted)
    Image.fromarray((base * 255).astype(np.uint8)).save(OUT / f'{name}.png', optimize=True)
    px.to_image(np.where(shining, a, px.CLEAR)).save(OUT / f'{name}_glow.png', optimize=True)

    source = np.where(shining[..., None], px.COLORS[a] / 255, 0) ** 1.5
    spread = sum(k * np.stack([gaussian_filter(source[..., c], r, mode='constant') for c in range(3)], -1) for r, k in ((4, 0.7), (16, 1.6), (50, 3.2)))
    steps = 10
    level = np.floor(np.clip(spread, 0, 1) * steps + np.tile(BAYER, (H // 4 + 1, W // 4 + 1))[:H, :W, None] * 0.8) / steps
    level[GROUND:] *= 0.5
    Image.fromarray((np.clip(level, 0, 1) * 255).astype(np.uint8)).save(OUT / f'{name}_light.png', optimize=True)
    return {name: {'w': W, 'h': H}}


def roof(name):
    """건물 폭에 맞춘 옥상. 난간 아래쪽 끝이 꼭대기 층 천장에 붙는다"""
    a = tone(px.indexed(px.snap(px.load(name), 4), [*range(GREYS), px.HUE['executive'][2]]), {5: 4, 6: 5, 7: 6})
    ys, xs = np.nonzero(a != px.CLEAR)
    a = a[: ys.max() + 1, xs.min() : xs.max() + 1]
    a = px.resize(a, W, round(a.shape[0] * W / a.shape[1])) if a.shape[1] != W else a
    a = a[np.flatnonzero((a != px.CLEAR).any(1))[0] :]
    px.to_image(tidy(a)).save(OUT / f'{name}.png', optimize=True)
    return {name: {'w': a.shape[1], 'h': a.shape[0]}}


def unify():
    """층이 매끈하게 쌓이도록 계단실, 천장, 바닥은 모든 방이 사무실 것을 함께 쓴다"""
    base = Image.open(OUT / 'room_office.png').convert('RGB')
    for r in ROOMS:
        path = OUT / f'room_{r}.png'
        im = Image.open(path).convert('RGB')
        im.paste(base.crop((0, 0, STAIRS, H)), (0, 0))
        im.paste(base.crop((0, 0, W, 16)), (0, 0))
        im.paste((26, 28, 34), (0, GROUND, W, H))
        im.paste((150, 156, 166), (0, GROUND, W, GROUND + 1))
        im.paste((70, 75, 84), (0, GROUND + 1, W, GROUND + 4))
        im.save(path, optimize=True)


def fit(img, height):
    """머리는 그대로 두고, 몸에서 위아래가 거의 같은 줄부터 빼서 키를 맞춘다"""
    while len(img) > height:
        body = len(img) // 4
        same = (img[body:-6] == img[body + 1 : -5]).mean(1)
        img = np.delete(img, body + int(same.argmax()), 0)
    return img


def chin(a, hair, shade):
    """턱 밑에 그어진 가는 검은 선을 지운다. 바로 위가 피부인 검정은 머리카락이 아니다"""
    out = a.copy()
    skin = np.isin(a, [px.SKIN[0], shade])
    for y, x in np.argwhere(a[1:-1, 1:-1] == hair) + 1:
        if not skin[y - 1, x - 1 : x + 2].any() or a[y - 1, x] == hair:
            continue
        below = [v for v in (a[y + 1, x], a[y, x - 1], a[y, x + 1]) if v != hair]
        if below:
            out[y, x] = px.CLEAR if px.CLEAR in below else shade
    return out


def hip(img):
    """앉은 그림의 기준은 좌석 한가운데. 허벅지 높이에서 가장 왼쪽이 엉덩이다"""
    band = img[-24:-16] != px.CLEAR
    return int(np.nonzero(band.any(0))[0][0]) + HIP


def staff():
    """얼굴 없는 남녀 시트를 한 장에 모은다"""
    from scipy.ndimage import binary_dilation, label

    hair, suit, line, stocking = 1, 3, 5, 6
    skin, shade, white = px.SKIN[0], px.SKIN[1], px.SKIN[5]
    images = []
    for who, dot in STAFF_DOT.items():
        allowed = [hair, suit, 9, 10, skin, shade, white, stocking if who == 'woman' else line]  # 단색에 가깝게, 꼭 필요한 색만
        a = px.indexed(px.snap(px.load(f'staff_{who}_vline'), dot, eyes=True), allowed)
        seated = px.indexed(px.snap(px.load(f'staff_{who}_sit'), 9, eyes=True), allowed)
        poses = [*zip(STAFF, px.split(a, 3, 5)), *zip(SITTING, px.split(seated, 1, 5))]
        tall = 0
        for pose, (img, _) in poses:
            if pose in SITTING:
                img = px.resize(img, *(round(v * SEATED[who]) for v in img.shape[::-1]))
            part, n = label(img == hair, structure=np.ones((3, 3)))  # 머리카락이 아닌 검정은 정장 색으로 모아 얼룩을 없앤다
            upper = 1 if pose == 'fallen' else 0.35  # 머리와 포니테일이 있는 높이
            loose = [k for k in range(1, n + 1) if np.nonzero(part == k)[0].mean() > len(img) * upper]
            img = np.where(np.isin(part, loose), suit, img)
            if pose not in ('sick', 'convulse', 'transform', 'sitsick'):
                img = np.vstack([chin(img[: len(img) // 2], hair, shade), img[len(img) // 2 :]]) if pose != 'fallen' else chin(img, hair, shade)
            if pose == 'talk':
                img = fit(img, tall)
            tall = len(images[-1]) if pose == 'walk1' else tall
            for tone_, small in ((9, 14), (10, 14), (shade, 4), (skin, 3), (white, 3), (line, 5), (stocking, 12), (suit, 4)):  # 옷 위에 튀는 점을 둘레 색으로
                part, n = label(img == tone_)
                for k in range(1, n + 1):
                    spot = part == k
                    if spot.sum() < small:
                        near = img[binary_dilation(spot) & ~spot]
                        cloth = near[np.isin(near, [suit, line, stocking])]
                        if len(cloth) > 2 and (tone_ in (suit, line, stocking) or len(cloth) > 0.7 * len(near)):
                            img[spot] = np.bincount(cloth).argmax()
            if pose in ('sick', 'sitsick'):
                part = len(img) // (3 if pose == 'sick' else 1)
                img[:part] = np.where(img[:part] == shade, 10, img[:part])
            images.append(np.select([img == hair, img == suit, img == line, img == stocking], [0, 2, 4, 5], img))  # 벽보다 확실히 어둡게
    names = [f'{who}_{pose}' for who in ('man', 'woman') for pose in [*STAFF, *SITTING]]
    glow = [np.full_like(i, px.CLEAR) for i in images]
    for k, n in enumerate(names):
        if n.endswith(('convulse', 'transform')):  # 홀린 눈
            top = len(images[k]) // (6 if n.endswith('convulse') else 3)
            glow[k][:top] = np.where(images[k][:top] == white, white, px.CLEAR)
    at = [hip(i) if n.split('_')[1] in SITTING else anchor(i) for i, n in zip(images, names)]
    return pack('staff', images, names, len(STAFF) + len(SITTING), glow, close=1, grow=1, step=1, at=at)


TITLE_EYE = (490, 224)  # 창에 비친 괴물의 눈 자리


def save(name, a):
    px.to_image(a).save(OUT / f'{name}.png', optimize=True)
    return {name: {'w': a.shape[1], 'h': a.shape[0]}}


def title(name):
    """타이틀 일러스트. 모니터와 괴물의 눈은 불이 나가도 빛나도록 따로 뽑는다"""
    from scipy.ndimage import label

    hue = px.HUE['office']
    a = tidy(px.quantize(shrink(name, 960, 540), [*range(GREYS), *hue, *px.SKIN[:3]]))
    x, y = TITLE_EYE
    box = np.zeros(a.shape, bool)
    box[y - 14 : y + 15, x - 14 : x + 15] = True
    part, n = label(box & ((a >= 10) & (a != px.SKIN[1]) & (a != px.SKIN[2])), structure=np.ones((3, 3)))
    eye = part == 1 + int(np.argmax([(part == k).sum() for k in range(1, n + 1)]))
    a = np.where(eye & (a < GREYS), GREYS - 1, a)
    part, n = label(np.isin(a, hue[1:]), structure=np.ones((3, 3)))
    lit = [k for k in range(1, n + 1) if np.isin(a[part == k], hue[1:3]).sum() >= 8]  # 셔츠 깃처럼 밝기만 한 조각은 뺀다
    save(f'{name}_glow', np.where(np.isin(part, lit), a, px.CLEAR))
    save(f'{name}_eye', np.where(eye, a, px.CLEAR))
    return save(name, a)


ENDING = {'end_wiped': 1, 'end_fired': 1}  # 게임에 넣을 엔딩 일러스트의 시안 번호


def paint(name):
    """엔딩 일러스트를 회색, 살색, 피, 붉은 글씨만으로 옮긴다"""
    from scipy.ndimage import binary_dilation, gaussian_filter, label, maximum_filter, median_filter, minimum_filter

    rgb = shrink(name, 960, 540)
    r, g, b = (rgb[..., k].astype(int) for k in range(3))
    a = px.quantize(rgb, range(GREYS))
    for part, colours in [((r - b >= 5) & (r > 95), px.SKIN[:4]), ((g - r > 45) & (b - r > 60), [px.BLOOD]), (r - g > 70, px.HUE['executive'][2:3])]:
        a = np.where(part, px.quantize(rgb, colours), a)
    a = tidy(a, 1)
    # 어두운 하늘과 벽은 두 색 사이에서 얼룩지므로, 경계로 둘러싸인 넓은 면마다 둘레의 평균 색으로 고르게 칠한다
    smooth = np.stack([median_filter(rgb[..., k].astype(float), 5) for k in range(3)], -1)
    light = smooth.sum(2)
    faces, n = label((a <= 3) & (maximum_filter(light, 3) - minimum_filter(light, 3) <= 7))
    for k in np.flatnonzero(np.bincount(faces.ravel())[1:] > 1500) + 1:
        face = (faces == k).astype(float)
        near = gaussian_filter(face, 22) + 1e-6
        even = np.stack([gaussian_filter(smooth[..., c] * face, 22) / near for c in range(3)], -1)
        if np.ptp(np.percentile(even[faces == k].sum(1), [2, 98])) < 9:  # 밝기가 거의 같은 면은 한 가지 색으로
            even[:] = np.median(even[faces == k], 0)
        part = binary_dilation(faces == k, iterations=2) & (a <= 3) & (np.abs(light - even.sum(2)) <= 9)
        a = np.where(part, px.quantize(even, range(GREYS)), a)
    return stamp(a)


FIRED = """
..#...#.#..........
#####.#.#..#######.
......#.#........#.
.###..#.#........#.
#...#.###........#.
#...#.#.#....#...#.
.###..#.#....#.....
......#.#....#.....
......#.#.#########
""".split()


def stamp(a):
    """해고장의 붉은 글씨는 작아서 뭉개지므로, 종이만 남기고 도트로 적은 '해고'를 다시 찍는다"""
    red = px.HUE['executive'][2]
    ys, xs = np.nonzero(a == red)
    if len(ys) < 20:
        return a
    a = a.copy()
    box = a[ys.min() - 2 : ys.max() + 3, xs.min() - 2 : xs.max() + 3]
    white = np.bincount(box[(box >= GREYS - 3) & (box < GREYS)]).argmax()
    box[np.isin(box, [red, *px.SKIN[:4]])] = white
    top, left = (ys.min() + ys.max() + 1 - len(FIRED)) // 2, (xs.min() + xs.max() + 1 - len(FIRED[0])) // 2
    for y, row in enumerate(FIRED):
        for x, dot in enumerate(row):
            if dot == '#':
                a[top + y, left + x] = red
    return a


def draft(name):
    """기획자가 고를 엔딩 시안. 고르는 화면(public/endings.html)에서만 쓴다"""
    folder = px.ROOT / 'public' / 'endings'
    folder.mkdir(exist_ok=True)
    px.to_image(paint(name)).save(folder / f'{name}.png', optimize=True)
    return {}


def hand(name):
    images = [i for i, _ in px.split(px.indexed(px.snap(px.load(name), 8), range(GREYS)), 1, 2)]
    return pack(name, images, ['open', 'grab'], 2)


def bars(name):
    a = px.indexed(px.snap(px.load(name), 4), range(GREYS))[:540, :960]
    return save(name, np.pad(a, ((540 - a.shape[0], 0), (960 - a.shape[1], 0)), mode='edge'))  # 옆으로 이어 붙일 수 있게 꼭 맞춘다


def logo(name):
    a = px.indexed(px.snap(px.load(name), 8))
    ys, xs = np.nonzero(a != px.CLEAR)
    return save(name, a[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1])


# 버튼: 원본, 줄 수, 몇째 줄, 크기 비율
KEYS = {'start': ('start_buttons', 3, 1, 1), 'key': ('ui_keys', 4, 1, 1), 'left': ('ui_keys', 4, 2, 0.6), 'right': ('ui_keys', 4, 3, 0.6)}


def button(name):
    """키보드 키 모양 버튼. 위 칸은 평소, 아래 칸은 마우스를 올렸을 때. key 는 글자가 없어 어떤 말이든 올릴 수 있다"""
    raw, rows, row, scale = KEYS[name]
    a = tidy(px.indexed(px.snap(px.load(raw), 6), [*range(GREYS), *px.HUE['office']]))
    pair = [img for img, _ in px.split(a, rows, 2)][row * 2 : row * 2 + 2]
    if scale != 1:
        pair = [px.resize(p, round(p.shape[1] * scale), round(p.shape[0] * scale)) for p in pair]
    h, w = max(p.shape[0] for p in pair), max(p.shape[1] for p in pair)
    sheet = np.full((h * 2, w), px.CLEAR)
    for i, p in enumerate(pair):
        left = (w - p.shape[1]) // 2
        sheet[(i + 1) * h - p.shape[0] : (i + 1) * h, left : left + p.shape[1]] = p
    save(name, sheet)
    return {name: {'w': w, 'h': h, 'x': w // 2, 'cols': 1, 'frames': {'idle': 0, 'lit': 1}}}


def centred(name, cells, size, names, cols):
    """그림마다 한가운데가 칸의 가운데에 오게 모은다"""
    rows = -(-len(cells) // cols)
    sheet = np.full((size * rows, size * cols), px.CLEAR)
    for k, cell in enumerate(cells):
        ys, xs = np.nonzero(cell != px.CLEAR)
        cell = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        y, x = (k // cols) * size + (size - cell.shape[0]) // 2, (k % cols) * size + (size - cell.shape[1]) // 2
        sheet[y : y + cell.shape[0], x : x + cell.shape[1]] = cell
    save(name, sheet)
    return {name: {'w': size, 'h': size, 'x': size // 2, 'cols': cols, 'frames': {n: k for k, n in enumerate(names)}}}


def quarters(a, rows, cols):
    h, w = a.shape[0] // rows, a.shape[1] // cols
    return [a[r * h : (r + 1) * h, c * w : (c + 1) * w] for r in range(rows) for c in range(cols)]


RED, GOLD = px.HUE['executive'][2], px.HUE['pantry'][2]


def reticle(name):
    """조준점: 평소, 쏠 때, 맞았을 때, 급소에 맞았을 때. cursor.png 는 메뉴에서 쓰는 마우스 커서"""
    a = px.indexed(px.snap(px.load(name), 9.8), [0, GREYS - 1, RED, GOLD])
    cells = quarters(a, 2, 2)
    layout = centred(name, cells, 64, ['rest', 'fire', 'hit', 'crit'], 4)
    Image.open(OUT / f'{name}.png').crop((6, 6, 58, 58)).save(OUT / 'cursor.png', optimize=True)
    return layout


def impact(name):
    """총알이 맞은 자리에서 터지는 고리와 벽에 남는 구멍. 흰색으로 두고 게임에서 상황에 맞는 색을 입힌다"""
    a = px.indexed(px.snap(px.load(name), 8), range(GREYS))
    cells = quarters(a, 3, 4)
    cells[:8] = [px.resize(c, c.shape[1] * 27 // 20, c.shape[0] * 27 // 20) for c in cells[:8]]  # 고리는 과장되게 키운다
    names = [f'{kind}{k}' for kind in ('hit', 'crit', 'hole') for k in (1, 2, 3, 4)]
    return centred(name, cells, 136, names, 4)


def icon(name):
    """작은 아이콘. option 은 타이틀의 톱니바퀴, mark 는 층을 초토화한 괴물 위에 뜨는 해골"""
    a = px.snap(px.load('ui_icons'), 15.4)
    if name == 'option':
        return centred(name, quarters(px.indexed(a, [8, 9, 10, GREYS - 1, *px.HUE['office'][2:4]]), 2, 2)[:2], 30, ['idle', 'lit'], 2)
    return centred(name, quarters(px.indexed(a, [0, GOLD - 1, GOLD]), 2, 2)[2:], 32, ['shut', 'open'], 2)


def mouse(name):
    a = px.indexed(px.snap(px.load(name), 10.4), [4, 7, 9, 12, 13, GOLD, GOLD + 1])
    cells = np.stack([c for c in quarters(a, 1, 4)])
    used = (cells != px.CLEAR).any(0)
    ys, xs = np.flatnonzero(used.any(1)), np.flatnonzero(used.any(0))
    cells = cells[:, ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1]  # 네 칸을 똑같이 잘라 마우스가 제자리에 있게 한다
    save(name, np.hstack(list(cells)))
    _, h, w = cells.shape
    return {name: {'w': w, 'h': h, 'x': w // 2, 'cols': 4, 'frames': {'rest': 0, 'click': 1, 'up': 2, 'down': 3}}}


def bullet(name):
    """버튼에 남는 총알 자국. 네 칸 모두 구멍 한가운데가 칸의 가운데에 오게 한다"""
    a = px.indexed(px.snap(px.load(name), 11.7), [*range(GREYS), *px.HUE['office'][3:]])
    size, half = 96, [n // 2 for n in a.shape]
    sheet = np.full((size, size * 4), px.CLEAR)
    for k in range(4):
        cell = a[(k // 2) * half[0] :][: half[0], (k % 2) * half[1] :][:, : half[1]]
        cell = px.resize(cell, half[1] * 8 // 5, half[0] * 8 // 5)  # 도트 크기는 그대로 두고 자국만 1.6배로
        core = cell == 0 if k else cell != px.CLEAR
        ys, xs = np.nonzero(core)
        cy, cx = (int(round(np.median(v))) for v in (ys, xs))
        for y, x in np.argwhere(cell != px.CLEAR):
            v, u = y - cy + size // 2, x - cx + size // 2
            if 0 <= v < size and 0 <= u < size:
                sheet[v, k * size + u] = cell[y, x]
    hole, smoke = sheet[:, size * 2 : size * 3], sheet[:, size * 3 :]
    pad = np.pad(hole != px.CLEAR, 1)
    near = np.any([pad[1 + dy : size + 1 + dy, 1 + dx : size + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1)], 0)
    smoke[(near & (hole != 0)) | (smoke == hole)] = px.CLEAR  # 금은 버튼 위에만 그려야 하므로 연기만 남긴다
    save(name, sheet)
    return {name: {'w': size, 'h': size, 'x': size // 2, 'cols': 4, 'frames': {'flash': 0, 'burst': 1, 'hole': 2, 'smoke': 3}}}


def job(name):
    if name in (special := {'title': title, 'logo': logo, 'fx_bullet': bullet, 'reticle': reticle, 'fx_hit': impact, 'mouse': mouse, 'end_hand': hand, 'end_bars': bars, 'option': icon, 'mark': icon, **dict.fromkeys(KEYS, button)}):
        return special[name](name)
    if name in ENDING:
        return save(name, paint(f'{name}_{ENDING[name]}'))
    if name[:-2] in ENDING:
        return draft(name)
    if name == 'staff':
        return staff()
    if name == 'lamps':
        images = cells(name, 8, 2, 4, {})
        lit = [np.where(i >= 12, i, px.CLEAR) for i in images]
        return pack(name, [np.where(i >= 12, 5, i) for i in images], FIXTURES, 4, lit)  # 꺼졌을 때는 어두운 유리
    if name.startswith('m_'):
        images = frames(name, MONSTER_DOT, 2, 3, SHADOW_TONE)
        return pack(name, images, MONSTER, 6, [eyes(i) for i in images], HEADS[name.removeprefix('m_')], close=3, grow=2, step=2)
    if name == 'fx_blood':
        return pack(name, [np.where(i == px.CLEAR, px.CLEAR, px.BLOOD) for i in cells(name, 7, 3, 4, {})], BLOOD, 4)
    if name == 'fx_shadow':
        return pack(name, cells(name, 4.2 / 1.5, 2, 4, SHADOW_TONE), SHADOW, 4)
    if name.startswith('room_'):
        return room(name)
    if name == 'roof':
        return roof(name)
    return scene(name, *{'city': (960, 540, CITY_TONE), 'ground': (960, 272, {4: 2, 5: 3, 6: 3, 7: 4, 8: 5, 9: 6, 10: 7, 11: 8})}.get(name, (W, H)))


def read(path):
    """앞서 만들어 둔 자리 정보. 일부만 다시 만들 때 나머지를 그대로 둔다"""
    return json.loads(path.read_text('utf8').split(' = ', 1)[1].rstrip(';\n')) if path.exists() else {}


def write(path, note, name, data):
    lines = ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in sorted(data.items()))
    path.write_text(f'// {note} art/build.py 가 만드는 파일이라 직접 고치지 않는다.\nexport const {name} = {{\n{lines}\n}};\n', 'utf8')


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    names = sys.argv[1:] or ['staff', 'lamps', *[f'm_{r}' for r in ROOMS], *[f'room_{r}' for r in ROOMS], 'fx_blood', 'fx_shadow', 'city', 'roof', 'ground', 'shutter', 'title', 'logo', 'fx_bullet', 'reticle', 'fx_hit', 'mouse', 'option', 'mark', 'end_hand', 'end_bars', *ENDING, *KEYS]
    sheets, hits = read(SRC / 'sheets.js'), read(SRC / 'hitmasks.js')
    with Pool(8) as pool:
        for part in pool.imap_unordered(job, names):
            for name, layout in part.items():
                if 'hits' in layout:
                    hits[name] = layout.pop('hits')
                sheets[name] = layout
                print(name, layout['w'], layout['h'])
    if any(n.startswith('room_') for n in names):
        unify()
    write(SRC / 'sheets.js', '스프라이트 시트의 칸 크기와 자세 이름(단위: 도트).', 'SHEETS', sheets)
    write(SRC / 'hitmasks.js', '그림의 윤곽에서 뽑은 피격 범위(단위: 도트). geometry.js 가 읽는다.', 'HITS', hits)
