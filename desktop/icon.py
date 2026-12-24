"""exe 와 창의 아이콘: 타이틀 그림 속 괴물의 눈을 조준점이 겨눈다. 게임 그림을 그대로 잘라 쓴다.
사용법: python desktop/icon.py  → desktop/icon.ico, public/icon.png"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'public/sprites'
EYE = (491, 224)  # title.png 에서 눈의 한가운데

title = Image.open(ART / 'title.png').convert('RGBA')


def around_eye(size):
    x, y = EYE[0] - size // 2, EYE[1] - size // 2
    return title.crop((x, y, x + size, y + size))


# 큰 아이콘: 조준점 전체
large = around_eye(64)
large.alpha_composite(Image.open(ART / 'reticle.png').convert('RGBA').crop((0, 0, 64, 64)))
# 작은 아이콘: 얇은 원은 뭉개지므로 눈을 크게 두고 네 방향의 눈금만 남긴다
small = around_eye(32)
draw = ImageDraw.Draw(small)
for a, b in [((15, 0), (16, 4)), ((15, 27), (16, 31)), ((0, 15), (4, 16)), ((27, 15), (31, 16))]:
    draw.rectangle((a, b), fill='#f2efe8')

images = [small.resize((16, 16), Image.BOX), small.resize((24, 24), Image.LANCZOS), small, large.resize((48, 48), Image.LANCZOS), large, *(large.resize((n, n), Image.NEAREST) for n in (128, 256))]
images[-1].save(ROOT / 'desktop/icon.ico', append_images=images[:-1], sizes=[i.size for i in images])
images[-1].save(ROOT / 'public/icon.png')
