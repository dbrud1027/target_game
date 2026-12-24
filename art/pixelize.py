"""Astra 가 그린 큰 그림에서 도트 격자를 찾아, 도트 하나가 정확히 1픽셀인 스프라이트로 옮긴다."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / '.cache' / 'art'


def load(name):
    return np.asarray(Image.open(RAW / f'{name}.png').convert('RGB')).astype(np.int16)


def edge_profile(rgb, axis):
    d = np.abs(np.diff(rgb, axis=axis)).sum(2)
    d = np.where(d > 24, np.minimum(d, 200), 0)
    return d.sum(1 - axis).astype(float)


def pitch(rgb, lo=3.0, hi=14.0):
    """도트 한 칸의 크기(px). 색이 바뀌는 자리가 가장 고르게 겹치는 간격을 찾는다."""
    best = (0, 0)
    profiles = [edge_profile(rgb, a) for a in (0, 1)]
    for p in np.arange(lo, hi, 0.02):
        score = 0
        for prof in profiles:
            at = np.arange(len(prof)) + 1
            score += abs((prof * np.exp(2j * np.pi * at / p)).sum()) / (prof.sum() + 1e-9)
        # 배수 간격도 높게 나오므로 큰 간격을 살짝 우대한다
        score *= 1 + 0.01 * p
        if score > best[0]:
            best = (score, p)
    return best[1], best[0] / 2


def cuts(prof, p, length):
    """평균 간격 p 를 지키면서 색이 바뀌는 자리에 달라붙는 격자선 (동적 계획법)"""
    lo, hi = max(1, int(np.floor(p * 0.7))), int(np.ceil(p * 1.35))
    gain = np.zeros(length + 1)
    gain[1:length] = prof[: length - 1]
    gain = gain / (np.percentile(gain[gain > 0], 90) + 1e-9) if (gain > 0).any() else gain
    gain = np.minimum(gain, 1.5)
    score = np.full(length + 1, -1e9)
    prev = np.zeros(length + 1, int)
    score[: hi + 1] = gain[: hi + 1]
    for i in range(lo, length + 1):
        for s in range(lo, hi + 1):
            if i - s < 0:
                break
            v = score[i - s] + gain[i] - 0.35 * ((s - p) / p * 4) ** 2
            if v > score[i]:
                score[i], prev[i] = v, i - s
    end = max(range(length - hi, length + 1), key=lambda i: score[i])
    line = [end]
    while line[-1] > hi:
        line.append(prev[line[-1]])
    return line[::-1]


def grid(rgb, p):
    """원본에서 도트가 나뉘는 가로줄과 세로줄"""
    return cuts(edge_profile(rgb, 0), p, rgb.shape[0]), cuts(edge_profile(rgb, 1), p, rgb.shape[1])


def snap(rgb, p, eyes=False):
    """도트마다 가운데 부분의 중앙값을 뽑는다. eyes 는 흰자 속 작은 동공이 사라지지 않게 지킨다"""
    ys, xs = grid(rgb, p)
    out = np.zeros((len(ys) - 1, len(xs) - 1, 3), np.uint8)
    for j, (y0, y1) in enumerate(zip(ys, ys[1:])):
        my = max(0, (y1 - y0) // 4)
        for i, (x0, x1) in enumerate(zip(xs, xs[1:])):
            mx = max(0, (x1 - x0) // 4)
            out[j, i] = np.median(rgb[y0 + my : y1 - my, x0 + mx : x1 - mx].reshape(-1, 3), axis=0)
    if eyes:
        from scipy import ndimage

        low, high = rgb.min(2), rgb.max(2)
        label, n = ndimage.label(high < 110)
        for k, box in enumerate(ndimage.find_objects(label)):
            size = (label[box] == k + 1).sum()
            if not 12 <= size <= 160:
                continue
            around = tuple(slice(max(0, s.start - 4), s.stop + 4) for s in box)
            if np.median(low[around][label[around] != k + 1]) > 225:
                y, x = ndimage.center_of_mass(label[box] == k + 1)
                out[np.searchsorted(ys, box[0].start + y, 'right') - 1, np.searchsorted(xs, box[1].start + x, 'right') - 1] = 8
    return out



# ── 색 ──────────────────────────────────────────────────────────
PALETTE = """
050609 0b0d12 12151c 1a1e27 242934 2f3541 3b4250 4a5160 5d6472 767d8a 949aa4 b5b9be d8d8d5 f2efe8
f6dccf dcbbae b18f88 a8a6a3
0a1f8f 0046ff 00a8ff 7fe9ff e0fcff
22384f 2f5580 4a86c4 7fbcf5 c4e4ff
12291f 1d4a35 2f8052 5cc06a a6e86a dcf7a8
12303a 1d5a62 35a09c 86e0d2
""".split()
FIRST = range(len(PALETTE))  # 괴물과 효과는 승인받은 이 색만 쓴다
PALETTE += 'ecdcd6 cdb7b8 a08d96 74646f a8646e ffffff 675d5c 4f4849'.split()  # 창백한 피부 4단계, 입술, 흰자와 셔츠, 스타킹 2단계
SKIN = range(len(FIRST), len(PALETTE))
HUES = {  # 방마다 하나씩: 어두운 색에서 달아오른 흰빛까지
    'office': '14263f 28588f 4f9df0 a9d3ff e8f6ff',
    'meeting': '24124d 5428ad 8a4dff b994ff e6d6ff',
    'pantry': '4a3608 a87a14 ffd84a ffe98f fff6c8',
    'server': '063a1e 0f8a44 2dff7a 94ffb9 d8ffe4',
    'lounge': '4a0c30 a81e68 ff3fa0 ff8cc8 ffd9ec',
    'archive': '4a2208 a8540f ff9430 ffbd78 ffe6c0',
    'executive': '47060f a00f22 ff2438 ff7a78 ffd0cc',
}
HUE = {}
for room, tones in HUES.items():
    HUE[room] = range(len(PALETTE), len(PALETTE) + 5)
    PALETTE += tones.split()
BLOOD = len(PALETTE)  # 피에만 쓰는 색. 다른 그림에는 쓰이지 않게 맨 뒤에 둔다
PALETTE.append('00e5ff')
COLORS = np.array([[int(c[i : i + 2], 16) for i in (0, 2, 4)] for c in PALETTE], np.float32)


def lab(rgb):
    c = np.asarray(rgb, np.float32) / 255
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ np.array([[0.4124, 0.2126, 0.0193], [0.3576, 0.7152, 0.1192], [0.1805, 0.0722, 0.9505]], np.float32)
    f = np.cbrt(xyz / np.array([0.9505, 1, 1.089], np.float32))
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


COLORS_LAB = lab(COLORS)


def quantize(rgb, allowed=FIRST):
    """허용한 색 중 가장 가까운 팔레트 번호"""
    allowed = np.array(list(allowed))
    flat = lab(rgb).reshape(-1, 1, 3)
    out = np.concatenate([((part - COLORS_LAB[allowed]) ** 2).sum(2).argmin(1) for part in np.array_split(flat, max(1, len(flat) // 50000))])
    return allowed[out].reshape(rgb.shape[:2])


CLEAR = -1


def indexed(rgb, allowed=FIRST):
    """분홍 배경을 투명으로 빼고 팔레트 번호로 바꾼다"""
    c = rgb.astype(int)
    pink = np.minimum(c[..., 0], c[..., 2]) - c[..., 1]
    clean = c.copy()
    spill = (pink > 12) & (pink <= 70)
    clean[..., 0] -= np.where(spill, pink, 0)
    clean[..., 2] -= np.where(spill, pink, 0) * 3 // 4
    return np.where(pink > 70, CLEAR, quantize(np.clip(clean, 0, 255), allowed))


# ── 크기 ────────────────────────────────────────────────────────
def true_pitch(rgb, lo=5, hi=17):
    """되돌려 봤을 때 원본이 유지되는 가장 큰 격자"""
    h, w = rgb.shape[:2]
    ink = np.abs(rgb - np.median(rgb.reshape(-1, 3)[::97], axis=0)).sum(2) > 60
    ys, xs = np.flatnonzero(ink.any(1)), np.flatnonzero(ink.any(0))
    cy, cx = ys[len(ys) // 4], xs[len(xs) // 6]
    crop = rgb[max(0, cy - 350) : cy + 350, max(0, cx - 350) : cx + 350]
    errors = {}
    for p in np.arange(lo, hi, 0.5):
        yy, xx = cuts(edge_profile(crop, 0), p, crop.shape[0]), cuts(edge_profile(crop, 1), p, crop.shape[1])
        small = snap(crop, p)
        big = np.repeat(np.repeat(small, np.diff(yy), 0), np.diff(xx), 1)
        errors[p] = np.abs(big - crop[yy[0] : yy[-1], xx[0] : xx[-1]]).sum(2).mean()
    floor = min(errors.values())
    return max((p for p, e in errors.items() if e <= floor * 1.25 + 1), default=lo), errors


def epx(a):
    """Scale2x: 색을 새로 만들지 않고 계단만 다듬어 두 배로"""
    pad = np.pad(a, 1, mode='edge')
    up, down, left, right = pad[:-2, 1:-1], pad[2:, 1:-1], pad[1:-1, :-2], pad[1:-1, 2:]
    out = np.repeat(np.repeat(a, 2, 0), 2, 1)
    ok = (up != down) & (left != right)
    out[0::2, 0::2] = np.where(ok & (left == up), left, a)
    out[0::2, 1::2] = np.where(ok & (up == right), right, a)
    out[1::2, 0::2] = np.where(ok & (left == down), left, a)
    out[1::2, 1::2] = np.where(ok & (down == right), right, a)
    return out


def resize(a, w, h):
    """팔레트 번호 그림의 크기를 바꾼다. 도트마다 가장 많이 덮은 색을 고른다."""
    while a.shape[0] < h * 2.5:
        a = epx(a)
    ys, xs = np.linspace(0, a.shape[0], h + 1), np.linspace(0, a.shape[1], w + 1)
    out = np.empty((h, w), int)
    for j in range(h):
        band = a[int(ys[j]) : max(int(ys[j]) + 1, int(np.ceil(ys[j + 1])))]
        for i in range(w):
            cell = band[:, int(xs[i]) : max(int(xs[i]) + 1, int(np.ceil(xs[i + 1])))].ravel() + 1
            out[j, i] = np.bincount(cell).argmax() - 1
    return out


# ── 자르기 ──────────────────────────────────────────────────────
def split(a, rows, cols):
    """떨어져 있는 덩어리를 가장 가까운 큰 덩어리에 붙여 자세별로 나눈다. (그림, 왼쪽 위 좌표) 를 읽는 순서로"""
    from scipy import ndimage

    label, n = ndimage.label(a != CLEAR, structure=np.ones((3, 3)))
    area = ndimage.sum(a != CLEAR, label, range(1, n + 1))
    centre = np.array(ndimage.center_of_mass(a != CLEAR, label, range(1, n + 1)))
    big = np.argsort(area)[::-1][: rows * cols]
    by_row = big[np.argsort(centre[big, 0])].reshape(rows, cols)
    order = np.concatenate([r[np.argsort(centre[r, 1])] for r in by_row])
    far = ndimage.distance_transform_edt
    dist = np.stack([far(label != k + 1) for k in order])
    owner = dist.argmin(0)
    near = dist.min(0) < max(a.shape) * 0.06
    out = []
    for i in range(len(order)):
        m = (owner == i) & near & (a != CLEAR)
        ys, xs = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0))
        out.append((np.where(m, a, CLEAR)[ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1], (xs[0], ys[0])))
    return out


def to_image(a):
    rgba = np.zeros((*a.shape, 4), np.uint8)
    rgba[..., :3] = COLORS[np.maximum(a, 0)]
    rgba[..., 3] = np.where(a == CLEAR, 0, 255)
    return Image.fromarray(rgba)
