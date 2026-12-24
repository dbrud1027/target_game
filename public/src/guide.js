// 게임 방법. 한 장씩 넘겨 보는 설명과, 실제 게임 장면을 담은 GIF(art/guide.mjs, 첫 장은 art/story.py 가 만든다). 문장이 끝나면 줄을 바꾼다.
const PAGES = [
  {
    image: 'guide/story.gif',
    title: '당신의 임무',
    alt: '비 내리는 밤, 건너편 옥상에서 한 저격수가 층마다 불이 켜진 회사 건물을 조준하는 장면',
    lines: [
      ['당신은 <b>컴퍼니</b>가 고용한 <b>전속 스나이퍼</b>입니다.'],
      ['이 회사에서는 알 수 없는 사고가 일어납니다.'],
      ['건너편 옥상에서 지켜보다가 <b>사고를 막으세요</b>.', '그것이 당신이 받은 임무입니다.'],
    ],
  },
  {
    image: 'guide/floors.gif',
    title: '층 이동',
    alt: '마우스 휠을 굴릴 때마다 화면이 한 층씩 위아래로 움직이는 장면',
    lines: [
      ['<b>마우스 휠</b>을 한 칸 굴리면 한 층씩 움직입니다.', '빠르게 굴리면 여러 층을 지나갑니다.'],
      ['화면 위나 아래가 <b>붉게 번지면</b>', '그쪽 층에서 사고가 난 것입니다.'],
      ['제한 시간을 버티면 위에 새 층이 쌓입니다.'],
    ],
  },
  {
    image: 'guide/transform.gif',
    title: '직원의 변이',
    alt: '머리를 감싸 쥔 직원의 눈이 하얗게 빛나더니, 천장까지 닿는 괴물로 변해 동료를 붙잡는 장면',
    lines: [
      ['<b>머리를 감싸 쥐고 떠는 직원</b>은 곧 괴물로 변합니다.', '변하기 전에 쏴도 <b>괴물 처치</b>로 칩니다.'],
      ['괴물은 직원을 하나씩 붙잡아 죽입니다.', '직원이 모두 죽으면 게임 오버입니다.'],
    ],
  },
  {
    image: 'guide/shoot.gif',
    title: '발사',
    alt: '좌클릭으로 괴물의 몸과 머리를 쏴서 쓰러뜨리고, 붙잡힌 직원을 구하는 장면',
    lines: [
      ['<b>좌클릭</b>하면 바로 나갑니다.', '재장전이 없으니 누르는 만큼 쏩니다.'],
      ['<b>머리는 급소</b>라 3배 아픕니다.', '괴물을 잡으면 붙잡힌 직원이 풀려납니다.'],
      ['<em>멀쩡한 직원을 <b>3번</b> 쏘면 해고되니 주의하세요.</em>'],
    ],
  },
];

const $ = (id) => document.getElementById(id);

export class Guide {
  constructor() {
    this.page = 0;
    this.sources = PAGES.map((p) => p.image);
    $('guide-dots').replaceChildren(
      ...PAGES.map(({ title }, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', `${i + 1}쪽 ${title}`);
        dot.addEventListener('click', () => this.show(i));
        return dot;
      }),
    );
    $('guide-prev').addEventListener('click', () => this.turn(-1));
    $('guide-next').addEventListener('click', () => this.turn(1));
  }

  // 넘길 때 기다리지 않도록 미리 받아 둔다. 실패하면 화면에 나올 때 다시 받는다
  async preload() {
    await Promise.all(
      PAGES.map(async ({ image }, i) => {
        const response = await fetch(image).catch(() => null);
        if (response?.ok) this.sources[i] = URL.createObjectURL(await response.blob());
      }),
    );
  }

  turn(step) {
    this.show(Math.min(PAGES.length - 1, Math.max(0, this.page + step)));
  }

  show(page) {
    this.page = page;
    const { title, alt, lines } = PAGES[page];
    const image = $('guide-image');
    image.removeAttribute('src'); // 첫 장면부터 다시 틀기
    image.src = this.sources[page];
    image.alt = alt;
    $('guide-count').textContent = `${page + 1} / ${PAGES.length}`;
    $('guide-title').textContent = title;
    $('guide-lines').innerHTML = lines.map((sentences) => `<li>${sentences.join('<br>')}</li>`).join('');
    $('guide-prev').disabled = page === 0;
    $('guide-next').disabled = page === PAGES.length - 1;
    [...$('guide-dots').children].forEach((dot, i) => dot.setAttribute('aria-current', i === page));
  }
}
