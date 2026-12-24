// art/prompts.mjs 의 그림을 GPT-6.3 Astra 로 만든다. 결과 원본은 .cache/art 에 쌓이고, 도트로 옮기는 일은 pixelize.py 가 한다.
// 사용법: node --env-file=.env art/generate.mjs 이름 [이름...]   (키는 .env 의 OPENAI_API_KEY 만 쓰고 출력하지 않는다)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROMPTS } from './prompts.mjs';

const MODEL = 'gpt-6.3-astra';
const IMAGE_MODEL = process.env.IMAGE_MODEL ?? 'gpt-image-2.6-sunburst'; // Astra 가 부르는 그림 도구
const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}.cache/art/`;
const key = process.env.OPENAI_API_KEY?.trim();
if (!key) throw new Error('.env 의 OPENAI_API_KEY 가 비어 있습니다.');
mkdirSync(out, { recursive: true });

// 참고 그림: 폴더 이름이면 그 안의 전부, 'raw:이름' 이면 앞서 만든 그림
const files = (ref) =>
  ref.startsWith('raw:') ? [`${out}${ref.slice(4)}.png`]
  : extname(ref) ? [root + ref]
  : readdirSync(root + ref).filter((f) => /\.(jpe?g|png)$/i.test(f)).map((f) => `${root}${ref}/${f}`);
const dataUrl = (path) => `data:image/${/png$/i.test(path) ? 'png' : 'jpeg'};base64,${readFileSync(path).toString('base64')}`;

async function draw(name) {
  const { prompt, refs = [], size, quality = 'high', background = 'opaque' } = PROMPTS[name];
  const started = Date.now();
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(420_000),
    body: JSON.stringify({
      model: MODEL,
      input: [{ role: 'user', content: [
        { type: 'input_text', text: prompt },
        ...refs.flatMap(files).map((path) => ({ type: 'input_image', image_url: dataUrl(path) })),
      ] }],
      tools: [{ type: 'image_generation', model: IMAGE_MODEL, size, quality, background, output_format: 'png' }],
      tool_choice: { type: 'image_generation' },
    }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${response.status} ${body.error?.code ?? ''} ${(body.error?.message ?? '').replace(/sk-\S+/g, '[키]')}`);
  const image = body.output.find((item) => item.type === 'image_generation_call')?.result;
  if (!image) throw new Error('그림이 돌아오지 않았습니다.');
  let version = 1;
  while (existsSync(`${out}${name}.v${version}.png`)) version++;
  for (const file of [`${name}.v${version}.png`, `${name}.png`]) writeFileSync(out + file, Buffer.from(image, 'base64'));
  const usage = { model: body.model, ...body.usage, tool: body.tool_usage };
  writeFileSync(`${out}${name}.v${version}.json`, JSON.stringify(usage));
  return `${name} v${version} ${Math.round((Date.now() - started) / 1000)}초 ${body.model} 입력 ${body.usage?.input_tokens} 출력 ${body.usage?.output_tokens} 도구 ${JSON.stringify(body.tool_usage?.image_gen ?? {})}`;
}

const names = process.argv.slice(2);
const queue = [...names];
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let name = queue.shift(); name; name = queue.shift()) {
    await draw(name).then((line) => console.log(`완료 ${line}`), (error) => { console.log(`실패 ${name}: ${error.message}`); process.exitCode = 1; });
  }
}));
