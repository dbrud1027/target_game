"""원본 그림(.cache/art)을 게임 규격 스프라이트(art/sprites)로 바꾼다.  사용법: python art/build.py [이름...]
규격: 화면 전체가 960x540 도트. 게임 좌표 1칸 = 도트 1.5개. 직원 72, 괴물 약 220, 층 810x270 도트."""
import json
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

import pixelize as px

OUT = px.ROOT / 'art' / 'sprites'
ROOMS = ['office', 'meeting', 'pantry', 'server', 'lounge', 'archive', 'executive']
STAFF = ['idle', 'walk1', 'walk2', 'work1', 'work2', 'talk', 'run1', 'run2', 'freeze', 'grab1', 'grab2', 'sick', 'convulse', 'transform', 'fallen']
STAFF_DOT = {'man': 9.1, 'woman': 8.95}  # 원본에서 도트 하나의 크기. 남자가 여자보다 조금 크게
W, H, GROUND, TOP, STAIRS = 810, 270, 249, 30, 78  # 층의 크기, 바닥선, 전등 아래쪽, 계단실 폭
LAMPS = [163, 329, 497, 666]  # 그림 속 전등 자리
FIXTURES = ['tube', 'spot', 'dome', 'cage', 'disc', 'cone', 'track', 'broken']
MONSTER_DOT = 6.9 / 1.5  # 승인받은 크기를 유지하면서 도트만 1.5배 촘촘하게
MONSTER = ['move1', 'move2', 'attack', 'charge', 'hurt', 'climb']
BLOOD = [f'{kind}{k}' for kind in ('burst', 'wall', 'pool') for k in (1, 2, 3, 4)]
NEON_BLOOD = 20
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


def features(rgb):
    """얼굴 있는 원본에서 피부 한가운데 놓인 작은 점(눈과 입)을 찾는다. (위, 아래, 왼쪽, 오른쪽, 눈인가)"""
    from scipy.ndimage import find_objects, label

    skin = (rgb.min(2) > 175) & (rgb[..., 0] > 205)
    dark = rgb.max(2) < 100
    lips = (rgb[..., 0] > 125) & (rgb[..., 0] < 205) & (rgb[..., 1] < 160) & (rgb[..., 1] > 80) & (rgb[..., 2] < 160)
    found = []
    for mask, eye in ((dark, True), (lips, False)):
        part, _ = label(mask)
        for k, (ys, xs) in enumerate(find_objects(part)):
            y0, y1, x0, x1 = ys.start, ys.stop, xs.start, xs.stop
            if not (40 < (part[ys, xs] == k + 1).sum() < 700 and y1 - y0 < 45 and x1 - x0 < 45):
                continue
            around = slice(max(0, y0 - 6), y1 + 6), slice(max(0, x0 - 6), x1 + 6)
            if skin[around][part[around] != k + 1].mean() > 0.72:
                found.append((y0, y1, x0, x1, eye))
    return found


def staff(kind):
    """남녀 시트를 한 장에 모은다. kind: blank(얼굴 없음) | face(얼굴 있음)"""
    from scipy.ndimage import binary_dilation, label

    hair, suit, line, stocking = 1, 3, 5, 6
    skin, shade, white = px.SKIN[0], px.SKIN[1], px.SKIN[5]
    images = []
    for who, dot in STAFF_DOT.items():
        allowed = [hair, suit, line, 9, 10, skin, shade, white, *([stocking] if who == 'woman' else [])]  # 단색에 가깝게, 꼭 필요한 색만
        body = px.load(f'staff_{who}_blank')  # 두 안은 얼굴만 다르고 몸은 똑같다
        a = px.indexed(px.snap(body, dot, eyes=True), allowed)
        if kind == 'face':
            lines = px.grid(body, dot)
            for y0, y1, x0, x1, eye in features(px.load(f'staff_{who}_face')):
                if (y0 // 720, x0 // 576) in ((2, 1), (2, 2), (2, 3)):  # 증상이 온 얼굴은 두 안이 같다
                    continue
                row, col = (np.searchsorted(line, (lo + hi) / 2, 'right') - 1 for line, lo, hi in zip(lines, (y0, x0), (y1, x1)))
                if eye:
                    a[row - (y1 - y0 > 1.3 * (x1 - x0)) : row + 1, col] = hair
                else:
                    a[row, col] = px.SKIN[2]
        tall = 0
        for pose, (img, _) in zip(STAFF, px.split(a, 3, 5)):
            part, n = label(img == hair, structure=np.ones((3, 3)))  # 머리카락이 아닌 검정은 정장 색으로 모아 얼룩을 없앤다
            upper = 1 if pose == 'fallen' else 0.35  # 머리와 포니테일이 있는 높이
            loose = [k for k in range(1, n + 1) if np.nonzero(part == k)[0].mean() > len(img) * upper]
            img = np.where(np.isin(part, loose), suit, img)
            if pose == 'talk':
                img = fit(img, tall)
                if kind == 'face' and who == 'woman':  # 모델이 이 동작의 얼굴을 빠뜨려 같은 머리인 대기 자세에서 가져온다
                    idle = images[-5]
                    edge = [np.flatnonzero((i[:6] <= hair).any(0) & (i[:6] >= 0).any(0)).max() for i in (idle, img)]  # 머리카락 오른쪽 끝을 맞춘다
                    ys, xs = np.nonzero(np.isin(idle[:15, 1:-1], [0, px.SKIN[2]]) & (idle[:15, :-2] == skin) & np.isin(idle[:15, 2:], [skin, px.CLEAR]))
                    img[ys, xs + 1 + edge[1] - edge[0]] = idle[ys, xs + 1]
            tall = len(images[-1]) if pose == 'walk1' else tall
            for tone_, small in ((line, 5), (stocking, 12), (suit, 4)):  # 옷 위에 튀는 점을 둘레 색으로
                part, n = label(img == tone_)
                for k in range(1, n + 1):
                    spot = part == k
                    if spot.sum() < small:
                        near = img[binary_dilation(spot) & ~spot]
                        near = near[np.isin(near, [suit, line, stocking])]
                        if len(near) > 2:
                            img[spot] = np.bincount(near).argmax()
            if pose == 'sick':
                img[: len(img) // 3] = np.where(img[: len(img) // 3] == shade, 10, img[: len(img) // 3])
            images.append(np.select([img == hair, img == suit, img == line, img == stocking], [0, 2, 4, 5], img))  # 벽보다 확실히 어둡게
    names = [f'{who}_{pose}' for who in ('man', 'woman') for pose in STAFF]
    glow = [np.full_like(i, px.CLEAR) for i in images]
    for k, n in enumerate(names):
        if n.endswith(('convulse', 'transform')):  # 홀린 눈
            top = len(images[k]) // (6 if n.endswith('convulse') else 3)
            glow[k][:top] = np.where(images[k][:top] == white, white, px.CLEAR)
    return pack(f'staff_{kind}', images, names, len(STAFF), glow)


def job(name):
    if name.startswith('staff_'):
        return staff(name.removeprefix('staff_'))
    if name == 'lamps':
        images = cells(name, 8, 2, 4, {})
        lit = [np.where(i >= 12, i, px.CLEAR) for i in images]
        return pack(name, [np.where(i >= 12, 5, i) for i in images], FIXTURES, 4, lit)  # 꺼졌을 때는 어두운 유리
    if name.startswith('m_'):
        images = frames(name, MONSTER_DOT, 2, 3, SHADOW_TONE)
        return pack(name, images, MONSTER, 6, [eyes(i) for i in images])
    if name == 'fx_blood':
        return pack(name, [np.where(i == px.CLEAR, px.CLEAR, NEON_BLOOD) for i in cells(name, 7, 3, 4, {})], BLOOD, 4)
    if name == 'fx_shadow':
        return pack(name, cells(name, 4.2 / 1.5, 2, 4, SHADOW_TONE), SHADOW, 4)
    if name.startswith('room_'):
        return room(name)
    return scene(name, 960, 540, CITY_TONE) if name == 'city' else scene(name, W, H)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    names = sys.argv[1:] or ['staff_blank', 'staff_face', 'lamps', *[f'm_{r}' for r in ROOMS], *[f'room_{r}' for r in ROOMS], 'fx_blood', 'fx_shadow', 'city', 'shutter']
    meta_path = OUT / 'sprites.js'
    meta = json.loads(meta_path.read_text('utf8').split('=', 1)[1].rstrip(';\n')) if meta_path.exists() else {}
    meta.pop('staff', None)
    with Pool(8) as pool:
        for part in pool.imap_unordered(job, names):
            meta |= part
            print(*part)
    unify()
    meta_path.write_text('window.SPRITES = ' + json.dumps(dict(sorted(meta.items())), ensure_ascii=False, indent=1) + ';\n', 'utf8')
