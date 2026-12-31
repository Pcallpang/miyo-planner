import { describe, expect, it } from 'vitest';
import { decide, shuffle, type Plan } from './model';

function makePlan(overrides: Partial<Plan> = {}): Plan {
  return {
    names: ['김민수', '이서연', '박지호'],
    roles: ['회장', '부회장'],
    majority: false,
    single: false,
    next: [],
    nextNames: [],
    mode: '통합',
    winners: [],
    history: [],
    paper: true,
    manual: false,
    ...overrides,
  };
}

describe('decide', () => {
  it('통합 선거에서 득표순으로 회장과 부회장을 결정한다', () => {
    const res = decide(makePlan(), [12, 8, 5]);
    expect(res.kind).toBe('ok');
    expect(res.reason).toBe('');
    expect(res.winners).toEqual([
      { role: '회장', name: '김민수' },
      { role: '부회장', name: '이서연' },
    ]);
  });

  it('유효표가 0표이면 재투표(empty)를 반환한다', () => {
    const res = decide(makePlan(), [0, 0, 0]);
    expect(res.kind).toBe('empty');
    expect(res.winners).toEqual([]);
  });

  it('단독 출마 찬반투표에서 찬성이 과반이면 당선, 동률·미달이면 부결한다', () => {
    const singlePlan = makePlan({ names: ['김민수'], roles: ['회장'], single: true });
    expect(decide(singlePlan, [13, 12])).toMatchObject({
      kind: 'ok',
      winners: [{ role: '회장', name: '김민수' }],
    });
    expect(decide(singlePlan, [12, 12])).toMatchObject({
      kind: 'single',
      winners: [],
    });
  });

  it('통합 선거에서 회장·부회장 경계 동점이면 tie와 동점 후보를 반환한다', () => {
    const res = decide(makePlan(), [10, 10, 5]);
    expect(res.kind).toBe('tie');
    expect(res.winners).toEqual([]);
    expect(res.tied).toEqual(['김민수', '이서연']);
  });

  it('부회장 당선 경계 동점이면 회장은 확정하고 부회장 동점 후보만 반환한다', () => {
    const res = decide(makePlan(), [12, 7, 7]);
    expect(res.kind).toBe('tie');
    expect(res.winners).toEqual([{ role: '회장', name: '김민수' }]);
    expect(res.tied).toEqual(['이서연', '박지호']);
  });

  it('같은 직책(부회장 2명) 안에서 동점이면 모두 당선 처리한다', () => {
    const res = decide(makePlan({ roles: ['회장', '부회장', '부회장'] }), [12, 6, 6]);
    expect(res.kind).toBe('ok');
    expect(res.winners).toEqual([
      { role: '회장', name: '김민수' },
      { role: '부회장', name: '이서연' },
      { role: '부회장', name: '박지호' },
    ]);
  });

  it('과반수 조건에서 미달이면 tie가 아닌 majority로 구분하고 상위 2순위+동점을 결선 후보로 반환한다', () => {
    const res = decide(
      makePlan({ names: ['A', 'B', 'C', 'D'], roles: ['회장'], majority: true }),
      [6, 4, 4, 1],
    );
    expect(res.kind).toBe('majority');
    expect(res.tied).toEqual(['A', 'B', 'C']);

    const met = decide(
      makePlan({ names: ['A', 'B', 'C'], roles: ['회장'], majority: true }),
      [8, 4, 3],
    );
    expect(met.kind).toBe('ok');
    expect(met.winners).toEqual([{ role: '회장', name: 'A' }]);
  });

  it('득표한 후보가 자리 수보다 부족하면 shortage를 반환한다', () => {
    const res = decide(makePlan(), [10, 0, 0]);
    expect(res.kind).toBe('shortage');
    expect(res.winners).toEqual([{ role: '회장', name: '김민수' }]);
  });
});

describe('shuffle', () => {
  it('후보별 득표와 기권(-1)의 정확한 표 수를 유지한 채 섞는다', () => {
    const deck = shuffle({ '0': 7, '1': 5, '-1': 3 });
    expect(deck).toHaveLength(15);
    expect(deck.filter((x) => x === 0)).toHaveLength(7);
    expect(deck.filter((x) => x === 1)).toHaveLength(5);
    expect(deck.filter((x) => x === -1)).toHaveLength(3);
  });
});
