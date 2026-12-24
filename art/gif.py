"""찍어 둔 화면(PNG)들을 GIF 로 묶는다. art/guide.mjs 가 부른다.
사용법: python art/gif.py 폴더 결과.gif 한장길이(ms)"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

STILL = 4  # 앞 장과 이만큼도 차이 나지 않는 화소는 그대로 둬서 용량을 줄인다
VIVID = 72  # 쨍한 색(피, 불빛, 조준 효과)에 따로 떼어 주는 색 수

folder, out, delay = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3])
frames = [Image.open(p).convert('RGB') for p in sorted(folder.glob('*.png'))]


def colours(pixels, count):
    """많이 쓰인 색을 대표하는 count 가지 색"""
    side = int(len(pixels) ** 0.5)
    strip = Image.fromarray(pixels[: side * side].reshape(side, side, 3))
    return strip.quantize(count, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE, kmeans=2).getpalette()[: count * 3]


# 모든 장면이 함께 쓰는 255색. 색이 장마다 달라지면 화면이 어른거린다
pixels = np.concatenate([np.asarray(f)[::2, ::2].reshape(-1, 3) for f in frames[::4]])
vivid = pixels[pixels.max(1).astype(int) - pixels.min(1) > 90]
extra = colours(vivid, VIVID) if len(vivid) > 400 else []
palette = Image.new('P', (1, 1))
palette.putpalette(colours(pixels, 255 - len(extra) // 3) + extra)

# 앞 장과 달라진 화소만 담고 나머지는 투명하게 비운다
CLEAR = 255
first, rest, shown, before = None, [], None, None
for f in frames:
    now = np.asarray(f).astype(np.int16)
    shown = now if shown is None else np.where(np.abs(now - shown).max(2, keepdims=True) <= STILL, shown, now)
    index = np.asarray(Image.fromarray(shown.astype(np.uint8)).quantize(palette=palette, dither=Image.Dither.NONE))
    image = Image.fromarray(index if before is None else np.where(index == before, CLEAR, index).astype(np.uint8), 'P')
    image.putpalette(palette.getpalette())
    before = index
    if first is None:
        first = image
    else:
        rest.append(image)
first.save(out, save_all=True, append_images=rest, duration=delay, loop=0, optimize=False, disposal=1, transparency=CLEAR)
print(f'{len(frames)} frames {frames[0].size} {out.stat().st_size / 1e6:.1f}MB')
