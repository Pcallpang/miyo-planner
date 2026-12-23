import { describe, expect, test } from 'vitest';
import { TOOLBOX_CREATE_GUIDE_STORAGE_KEY, TOOLBOX_CREATE_STEPS } from './toolboxCreateGuideSteps';

describe('TOOLBOX_CREATE_STEPS', () => {
  test('4단계 안내 순서와 타깃 요소 ID가 모두 정의되어 있다', () => {
    expect(TOOLBOX_CREATE_STEPS).toHaveLength(4);
    expect(TOOLBOX_CREATE_STEPS.map((s) => s.id)).toEqual(['prompt', 'ask-ai', 'upload', 'publish']);
    for (const step of TOOLBOX_CREATE_STEPS) {
      expect(step.target.startsWith('toolbox-create-')).toBe(true);
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.summary.length).toBeGreaterThan(0);
    }
  });

  test('최초 1회 노출 기록용 저장 키가 비어 있지 않다', () => {
    expect(TOOLBOX_CREATE_GUIDE_STORAGE_KEY).toBe('haru.toolboxCreateGuide.seen');
  });
});
