/**
 * "함께 만드는 도구함" 검증·보안 1차 검사기 및 공식 기본 도구 정의.
 *
 * 선생님들이 바이브 코딩으로 만든 단일 HTML 도구를 제출할 때,
 * 바깥 사이트로의 통신이나 위험한 태그가 섞여 있지 않은지 먼저 걸러낸다.
 */

export const TOOL_CATEGORIES = ['수업', '담임', '행정', '생활'];
export const MAX_HTML_BYTES = 500 * 1024;       // 도구 파일 1개 최대 500KB
export const MAX_TOOL_DATA_BYTES = 100 * 1024;  // 사용자별·도구별 저장 데이터 최대 100KB
export const MAX_TOOLS_PER_USER = 20;           // 1인당 최대 등록 도구 수
export const MAX_COMMENT_LEN = 300;
export const BUILTIN_SEATING_ID = 'builtin-seating';
export const BUILTIN_PROCUREMENT_ID = 'builtin-procurement';
export const DEFAULT_INSTALLED_TOOL_IDS = [BUILTIN_SEATING_ID, BUILTIN_PROCUREMENT_ID];

const SECURITY_RULES = [
  {
    pattern: /<script\b[^>]*\bsrc\s*=\s*['"]?\s*(?:https?:|\/\/)/i,
    reason: '외부 스크립트 주소(<script src="https://...">)가 들어 있습니다. AI에게 "외부 링크 없이 한 파일 안에 인라인으로 넣어 줘"라고 요청해 주세요.',
  },
  {
    pattern: /<link\b[^>]*\bhref\s*=\s*['"]?\s*(?:https?:|\/\/)/i,
    reason: '외부 스타일·폰트 링크(<link href="https://...">)가 들어 있습니다. 외부 링크를 빼고 기본 글꼴과 인라인 스타일만 사용해 주세요.',
  },
  {
    pattern: /@import\s+(?:url\s*\(\s*)?['"]?\s*(?:https?:|\/\/)/i,
    reason: '외부 CSS 불러오기(@import)가 들어 있습니다. 인라인 CSS로 바꿔 주세요.',
  },
  {
    pattern: /\b(?:fetch\s*\(|XMLHttpRequest\b|sendBeacon\s*\(|new\s+WebSocket\s*\(|new\s+EventSource\s*\()/i,
    reason: '외부 네트워크 통신 코드(fetch·XMLHttpRequest 등)가 들어 있습니다. 데이터 저장은 window.miyo.save() / load()를 사용해 주세요.',
  },
  {
    pattern: /\b(?:document\.cookie|window\.top\b|top\.location|parent\.document|window\.open\s*\()/i,
    reason: '부모 화면이나 쿠키·새 창에 접근하는 코드가 들어 있습니다. 보안상 허용되지 않습니다.',
  },
  {
    pattern: /<\s*(?:iframe|object|embed)\b/i,
    reason: '중첩 프레임(iframe·object·embed) 태그는 보안상 사용할 수 없습니다.',
  },
  {
    pattern: /<meta\b[^>]*http-equiv\s*=\s*['"]?\s*refresh/i,
    reason: '자동 페이지 이동(meta refresh) 태그는 사용할 수 없습니다.',
  },
  {
    pattern: /<form\b[^>]*\baction\s*=\s*['"]?\s*(?:https?:|\/\/)/i,
    reason: '외부 주소로 데이터를 전송하는 폼(<form action="https://...">)은 보안상 사용할 수 없습니다.',
  },
  {
    pattern: /<\s*base\b[^>]*\bhref\s*=/i,
    reason: '기준 주소를 바꾸는 태그(<base href>)는 보안상 사용할 수 없습니다.',
  },
];

/** 단일 HTML 소스를 검사해 위반 사유 배열을 돌려준다(빈 배열이면 통과). */
export function scanToolHtml(htmlCode) {
  if (typeof htmlCode !== 'string' || !htmlCode.trim()) {
    return ['HTML 코드가 비어 있습니다.'];
  }
  const bytes = Buffer.byteLength(htmlCode, 'utf-8');
  if (bytes > MAX_HTML_BYTES) {
    return [`파일 크기가 너무 큽니다 (${Math.round(bytes / 1024)}KB). 최대 500KB 이하로 줄여 주세요.`];
  }
  const issues = [];
  for (const rule of SECURITY_RULES) {
    if (rule.pattern.test(htmlCode)) issues.push(rule.reason);
  }
  return issues;
}

/** 도구 등록·수정 입력값 검증. 통과하면 { ok: true, value }, 실패하면 { ok: false, error, issues }. */
export function validateToolSubmission(input) {
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  const description = typeof input?.description === 'string' ? input.description.trim() : '';
  const authorName = typeof input?.authorName === 'string' ? input.authorName.trim() : '';
  const category = typeof input?.category === 'string' ? input.category.trim() : '';
  const htmlCode = typeof input?.htmlCode === 'string' ? input.htmlCode : '';

  if (!title || title.length > 40) {
    return { ok: false, error: '도구 이름은 1~40자 이내로 입력해 주세요.' };
  }
  if (!description || description.length > 160) {
    return { ok: false, error: '한 줄 설명은 1~160자 이내로 입력해 주세요.' };
  }
  if (!authorName || authorName.length > 30) {
    return { ok: false, error: '제작자 이름(또는 닉네임)은 1~30자 이내로 입력해 주세요.' };
  }
  if (!TOOL_CATEGORIES.includes(category)) {
    return { ok: false, error: `분류는 ${TOOL_CATEGORIES.join('·')} 중에서 골라 주세요.` };
  }

  const issues = scanToolHtml(htmlCode);
  if (issues.length > 0) {
    return { ok: false, error: issues[0], issues };
  }

  return { ok: true, value: { title, description, authorName, category, htmlCode } };
}

/** 도구 저장 데이터 크기(JSON 직렬화 기준 100KB 이하) 검사. */
export function validateToolData(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: '저장 데이터는 객체(JSON) 형태여야 합니다.' };
  }
  let serialized;
  try {
    serialized = JSON.stringify(data);
  } catch {
    return { ok: false, error: '저장할 수 없는 데이터 형식입니다.' };
  }
  const bytes = Buffer.byteLength(serialized, 'utf-8');
  if (bytes > MAX_TOOL_DATA_BYTES) {
    return { ok: false, error: `저장 용량 한도(100KB)를 넘었습니다 (현재 ${Math.round(bytes / 1024)}KB).` };
  }
  return { ok: true, bytes };
}

/** 서버 DB 마이그레이션 시 함께 준비되는 공식 기본 도구(스마트 자리배치, 품의서 작성) */
export const OFFICIAL_TOOLS = [
  {
    id: 'builtin-sports',
    authorName: '미요플래너',
    title: '미요 랜덤 추첨 대운동회',
    description: '장애물 대탈출과 미요 핀볼에서 내 이름을 따라가며 2~100명이 함께 추첨해요.',
    category: '수업',
    kind: 'builtin-sports',
    htmlCode: '',
    status: 'approved',
    isOfficial: true,
  },
  {
    id: 'builtin-cleaning',
    authorName: '미요플래너',
    title: '청소구역 자동배정기',
    description: '당번과 구역을 공평하게 배정하고 미요 청소구역표를 인쇄해요. 이 기기에만 저장됩니다.',
    category: '담임',
    kind: 'builtin-cleaning',
    htmlCode: '',
    status: 'approved',
    isOfficial: true,
  },
  {
    id: 'builtin-election',
    authorName: '미요플래너',
    title: '학급 투표소',
    description: '임원 선거부터 학급 회의, 선호도 조사와 익명 의견까지 한곳에서 진행해요.',
    category: '담임',
    kind: 'builtin-election',
    htmlCode: '',
    status: 'approved',
    isOfficial: true,
  },
  {
    id: BUILTIN_SEATING_ID,
    authorName: '미요플래너',
    title: '스마트 자리배치',
    description: '학생 관계망을 바탕으로 우리 반 자리를 똑똑하게 배치해 주는 공식 연동 도구예요.',
    category: '담임',
    kind: 'builtin-seating',
    htmlCode: '',
    status: 'approved',
    isOfficial: true,
  },
  {
    id: BUILTIN_PROCUREMENT_ID,
    authorName: '청학고 도쌤',
    title: '품의서 작성 도우미',
    description: '장바구니·견적서로 물품 품목표를 자동 정리하고 기안문·엑셀까지 한 번에 만들어 주는 공식 도구예요.',
    category: '행정',
    kind: 'builtin-procurement',
    htmlCode: '',
    status: 'approved',
    isOfficial: true,
  },
];
