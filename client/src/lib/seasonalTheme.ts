export type SeasonalEventId = 'christmas';

export type MiyoRole = 'logo' | 'login' | 'inClass' | 'afterWork' | 'resting' | 'empty';

export const CHRISTMAS_MIYO = {
  santa: '/seasonal/christmas/santa-miyo.png',
  snowman: '/seasonal/christmas/snowman-miyo.png',
  tree: '/seasonal/christmas/tree-miyo.png',
  rudolph: '/seasonal/christmas/rudolph-miyo.png',
  solk: '/seasonal/christmas/solk-miyo.png',
} as const;

export const CHRISTMAS_QUOTES: readonly string[] = [
  '올해도 수업하느라 정말 고생 많으셨어요 🎄',
  '방학이 코앞이에요! 조금만 더 힘내요 ⛄',
  '따뜻한 커피 한 잔 하고 쉬어가세요 ☕',
  '선생님, 메리 크리스마스! 🎅',
  '전기장판 위에서 귤 까먹을 날이 멀지 않았어요 🍊',
  '오늘 할 일 끝내면 산타가 선물을… 줄지도? 🎁',
  '추운 날에도 교실은 선생님 덕분에 따뜻해요 ✨',
  '연말 업무도 미요랑 차근차근 끝내봐요 🦌',
];

/**
 * 현재 시점에 적용할 시즌 이벤트를 판별한다.
 * - URL 쿼리 `?season=christmas` / `?season=off`로 개발·미리보기 강제 전환 가능
 * - 기본 크리스마스 이벤트 기간: 매년 12월 20일 ~ 12월 26일 (27일 자동 종료)
 */
export function getActiveSeasonalEvent(
  now: Date = new Date(),
  search: string = typeof window !== 'undefined' ? window.location.search : '',
): SeasonalEventId | null {
  if (search) {
    const params = new URLSearchParams(search);
    const forced = params.get('season');
    if (forced === 'christmas') return 'christmas';
    if (forced === 'off' || forced === 'none') return null;
  }

  const month = now.getMonth(); // 0-indexed (11 = December)
  const day = now.getDate();
  if (month === 11 && day >= 20 && day <= 26) {
    return 'christmas';
  }
  return null;
}

/** 해마다 새로 적용되도록 연도별 localStorage 키를 사용한다. */
export function getSeasonalMuteKey(event: SeasonalEventId, now: Date = new Date()): string {
  return `haru.seasonal.${now.getFullYear()}-${event}.muted`;
}

/** 헤더에 표시할 짧은 크리스마스 배지 문구. */
export function getChristmasBadgeText(now: Date = new Date()): string {
  const month = now.getMonth();
  const day = now.getDate();
  if (month === 11 && day === 24) return '크리스마스 이브';
  if (month === 11 && day === 25) return '메리 크리스마스';
  if (month === 11 && day === 26) return '따뜻한 연말';
  if (month === 11 && day >= 20 && day <= 23) return '미리 크리스마스';
  return '메리 크리스마스';
}

const CHRISTMAS_SRC_MAP: Record<string, string> = {
  '/miyo.png': CHRISTMAS_MIYO.santa,
  '/ppak-miyo.png': CHRISTMAS_MIYO.rudolph,
  '/mudduk-miyo.png': CHRISTMAS_MIYO.snowman,
  '/gatmiyo.png': CHRISTMAS_MIYO.tree,
  '/hunsu-miyo.png': CHRISTMAS_MIYO.tree,
  '/sachungi-miyo.png': CHRISTMAS_MIYO.solk,
  '/nep-miyo.png': CHRISTMAS_MIYO.snowman,
  '/waeyo-miyo.png': CHRISTMAS_MIYO.snowman,
};

/** 시즌 이벤트가 켜져 있을 때 기본 미요 이미지를 해당 시즌 캐릭터로 치환한다. */
export function resolveSeasonalMiyo(
  defaultSrc: string,
  event: SeasonalEventId | null,
  role?: MiyoRole,
): string {
  if (event !== 'christmas') return defaultSrc;
  if (role === 'logo' || role === 'login') return CHRISTMAS_MIYO.santa;
  if (role === 'inClass') return CHRISTMAS_MIYO.rudolph;
  if (role === 'afterWork') return CHRISTMAS_MIYO.solk;
  if (role === 'resting') return CHRISTMAS_MIYO.snowman;
  return CHRISTMAS_SRC_MAP[defaultSrc] ?? defaultSrc;
}
