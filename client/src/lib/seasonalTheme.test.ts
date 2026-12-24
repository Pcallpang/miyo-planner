import { describe, expect, test } from 'vitest';
import {
  CHRISTMAS_MIYO,
  getActiveSeasonalEvent,
  getChristmasBadgeText,
  getSeasonalMuteKey,
  resolveSeasonalMiyo,
} from './seasonalTheme';

describe('seasonalTheme', () => {
  test('12월 20일~26일에만 크리스마스 이벤트가 활성화된다', () => {
    expect(getActiveSeasonalEvent(new Date(2026, 11, 19), '')).toBeNull();
    expect(getActiveSeasonalEvent(new Date(2026, 11, 20), '')).toBe('christmas');
    expect(getActiveSeasonalEvent(new Date(2026, 11, 24), '')).toBe('christmas');
    expect(getActiveSeasonalEvent(new Date(2026, 11, 25), '')).toBe('christmas');
    expect(getActiveSeasonalEvent(new Date(2026, 11, 26), '')).toBe('christmas');
    expect(getActiveSeasonalEvent(new Date(2026, 11, 27), '')).toBeNull();
    expect(getActiveSeasonalEvent(new Date(2026, 4, 5), '')).toBeNull();
  });

  test('URL 쿼리 season 파라미터로 기간과 무관하게 강제 켜기/끄기가 가능하다', () => {
    expect(getActiveSeasonalEvent(new Date(2026, 5, 1), '?season=christmas')).toBe('christmas');
    expect(getActiveSeasonalEvent(new Date(2026, 11, 25), '?season=off')).toBeNull();
  });

  test('크리스마스 활성 시 역할 및 기본 이미지에 맞는 겨울 미요를 반환한다', () => {
    expect(resolveSeasonalMiyo('/miyo.png', null)).toBe('/miyo.png');
    expect(resolveSeasonalMiyo('/miyo.png', 'christmas', 'logo')).toBe(CHRISTMAS_MIYO.santa);
    expect(resolveSeasonalMiyo('/ppak-miyo.png', 'christmas', 'inClass')).toBe(CHRISTMAS_MIYO.rudolph);
    expect(resolveSeasonalMiyo('/mudduk-miyo.png', 'christmas', 'afterWork')).toBe(CHRISTMAS_MIYO.solk);
    expect(resolveSeasonalMiyo('/mudduk-miyo.png', 'christmas', 'resting')).toBe(CHRISTMAS_MIYO.snowman);
    expect(resolveSeasonalMiyo('/gatmiyo.png', 'christmas')).toBe(CHRISTMAS_MIYO.tree);
    expect(resolveSeasonalMiyo('/sachungi-miyo.png', 'christmas')).toBe(CHRISTMAS_MIYO.solk);
  });

  test('날짜별 배지 문구와 연도별 숨김 키를 생성한다', () => {
    expect(getChristmasBadgeText(new Date(2026, 11, 22))).toBe('미리 크리스마스');
    expect(getChristmasBadgeText(new Date(2026, 11, 24))).toBe('크리스마스 이브');
    expect(getChristmasBadgeText(new Date(2026, 11, 25))).toBe('메리 크리스마스');
    expect(getChristmasBadgeText(new Date(2026, 11, 26))).toBe('따뜻한 연말');
    expect(getSeasonalMuteKey('christmas', new Date(2026, 11, 24))).toBe(
      'haru.seasonal.2026-christmas.muted',
    );
  });
});
