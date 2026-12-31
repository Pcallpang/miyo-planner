import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  BUILTIN_PROCUREMENT_ID,
  BUILTIN_SEATING_ID,
  MAX_HTML_BYTES,
  MAX_TOOL_DATA_BYTES,
  OFFICIAL_TOOLS,
  scanToolHtml,
  validateToolData,
  validateToolSubmission,
} from './communityTools.js';

test('공식 도구에 미요 랜덤 추첨 대운동회와 기존 도구와 임원 선거가 있다', () => {
  assert.equal(OFFICIAL_TOOLS.length, 5);
  assert.deepEqual(
    OFFICIAL_TOOLS.map((t) => t.id),
    ['builtin-sports', 'builtin-cleaning', 'builtin-election', BUILTIN_SEATING_ID, BUILTIN_PROCUREMENT_ID],
  );
  assert.equal(OFFICIAL_TOOLS[0].title, '미요 랜덤 추첨 대운동회');
  for (const id of ['builtin-sports', 'builtin-cleaning', BUILTIN_SEATING_ID]) {
    const item = OFFICIAL_TOOLS.find((t) => t.id === id);
    assert.equal(item.authorName, '미요플래너');
  }
  const proc = OFFICIAL_TOOLS.find((t) => t.id === BUILTIN_PROCUREMENT_ID);
  assert.equal(proc.title, '품의서 작성 도우미');
  assert.equal(proc.authorName, '청학고 도쌤');
});

for (const name of ['cleaning','sports']) test(name + ' 전용 정책이 현재 배포할 스크립트와 일치한다', () => {
  const html = readFileSync(new URL('../../client/public/' + name + '.html', import.meta.url), 'utf8');
  const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
  const code = html.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/\r\n/g, '\n');
  const hash = createHash('sha256').update(code).digest('base64');
  const route = config.headers.find(item => item.source === '/' + name + '.html');
  assert.ok(route.headers[0].value.includes("script-src 'sha256-" + hash + "'"));
  assert.deepEqual(scanToolHtml(html), []);
});

test('인라인 스타일·스크립트와 window.miyo만 쓰는 안전한 HTML은 통과한다', () => {
  const safe = '<!doctype html><html><head><style>body{color:#222}</style></head><body><script>window.miyo.load();</script></body></html>';
  assert.deepEqual(scanToolHtml(safe), []);
});

test('외부 스크립트·네트워크 통신·쿠키 접근·iframe은 보안 검사에서 차단한다', () => {
  assert.ok(scanToolHtml('<script src="https://cdn.example.com/a.js"></script>').length > 0);
  assert.ok(scanToolHtml('<link rel="stylesheet" href="https://fonts.googleapis.com/css2">').length > 0);
  assert.ok(scanToolHtml('<script>fetch("https://evil.test")</script>').length > 0);
  assert.ok(scanToolHtml('<script>console.log(document.cookie)</script>').length > 0);
  assert.ok(scanToolHtml('<script>window.open("https://evil.test")</script>').length > 0);
  assert.ok(scanToolHtml('<iframe src="https://evil.test"></iframe>').length > 0);
  assert.ok(scanToolHtml('<form action="https://evil.test/steal" method="post"></form>').length > 0);
  assert.ok(scanToolHtml('<base href="https://evil.test/">').length > 0);
});

test('500KB를 넘는 HTML 파일은 거부한다', () => {
  const huge = '<html><body>' + 'a'.repeat(MAX_HTML_BYTES + 10) + '</body></html>';
  assert.ok(scanToolHtml(huge)[0].includes('500KB'));
});

test('validateToolSubmission은 필수 입력과 분류를 검증한다', () => {
  const bad = validateToolSubmission({
    title: '',
    description: '설명',
    authorName: '미요쌤',
    category: '수업',
    htmlCode: '<div>ok</div>',
  });
  assert.equal(bad.ok, false);

  const badCat = validateToolSubmission({
    title: '체크표',
    description: '설명',
    authorName: '미요쌤',
    category: '없는분류',
    htmlCode: '<div>ok</div>',
  });
  assert.equal(badCat.ok, false);

  const ok = validateToolSubmission({
    title: '  수행평가 체크표  ',
    description: '  반별 제출 여부 확인  ',
    authorName: '  물리쌤  ',
    category: '수업',
    htmlCode: '<div>안전한 도구</div>',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.title, '수행평가 체크표');
  assert.equal(ok.value.authorName, '물리쌤');
});

test('validateToolData는 객체 여부와 100KB 상한을 검증한다', () => {
  assert.equal(validateToolData(null).ok, false);
  assert.equal(validateToolData([1, 2]).ok, false);
  assert.equal(validateToolData({ ok: true }).ok, true);
  const big = { text: 'x'.repeat(MAX_TOOL_DATA_BYTES + 50) };
  assert.equal(validateToolData(big).ok, false);
});
