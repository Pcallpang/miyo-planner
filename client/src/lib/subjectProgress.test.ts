import { describe, expect, test } from 'vitest';
import {
  adjustCanceledProgress,
  buildNoClassDates,
  canceledCountByDate,
  countEndedLessonsToday,
  countLessonsUntil,
  findEventRange,
  milestoneProgress,
  termScheduleRange,
  weeklyOccurrences,
} from './subjectProgress';
import type { CanceledLesson, SchoolScheduleItem, Timetable } from '../types';

describe('휴강 변경 시 현재 차시 반영', () => {
  const progress = { subject: '수학', className: '1-3', currentLesson: 8, totalLessons: 30 };
  const time = { start: '09:00', end: '09:50' };
  const now = new Date('2026-09-04T10:00:00');

  test('지난 날짜의 휴강은 현재와 총 차시를 줄이고 해제하면 복원한다', () => {
    const canceled = adjustCanceledProgress(progress, -1, '2026-09-03', time, now);
    expect(canceled).toEqual({ ...progress, currentLesson: 7, totalLessons: 29 });
    expect(adjustCanceledProgress(canceled, 1, '2026-09-03', time, now)).toEqual(progress);
  });

  test('오늘 수업도 종료 시각부터 현재 차시에 반영한다', () => {
    expect(adjustCanceledProgress(progress, -1, '2026-09-04', time,
      new Date('2026-09-04T09:50:00')).currentLesson).toBe(7);
  });

  test('진행 중이거나 미래의 수업은 총 차시만 바꾼다', () => {
    for (const [date, at] of [
      ['2026-09-04', new Date('2026-09-04T09:49:00')],
      ['2026-09-07', now],
    ] as const) {
      expect(adjustCanceledProgress(progress, -1, date, time, at))
        .toEqual({ ...progress, totalLessons: 29 });
    }
  });

  test('현재 차시는 0 아래로 내려가지 않는다', () => {
    expect(adjustCanceledProgress({ ...progress, currentLesson: 0 }, -1,
      '2026-09-03', undefined, now).currentLesson).toBe(0);
  });
});

describe('weeklyOccurrences', () => {
  test('과목+반 조합이 배정된 요일마다 교시 수를 센다', () => {
    const timetable: Timetable = {
      1: [{ subject: '수학', room: '1-3' }, { subject: '영어', room: '1-3' }],
      2: [{ subject: '수학', room: '1-3' }],
      3: [],
      4: [{ subject: '수학', room: '1-3' }, { subject: '수학', room: '1-3' }],
      5: [{ subject: '영어', room: '1-3' }],
    };
    expect(weeklyOccurrences(timetable, '수학', '1-3')).toEqual({ 1: 1, 2: 1, 4: 2 });
  });

  test('같은 과목이어도 반이 다르면 세지 않는다', () => {
    const timetable: Timetable = {
      1: [{ subject: '수학', room: '1-3' }],
      2: [{ subject: '수학', room: '1-4' }],
      3: [],
      4: [],
      5: [],
    };
    expect(weeklyOccurrences(timetable, '수학', '1-3')).toEqual({ 1: 1 });
  });

  test('시간표에 없는 과목+반 조합은 빈 객체를 준다', () => {
    const timetable: Timetable = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    expect(weeklyOccurrences(timetable, '과학', '1-1')).toEqual({});
  });
});

describe('countLessonsUntil', () => {
  // 2026-08-24는 월요일
  const occurrences = { 1: 2, 3: 1 }; // 월요일 2교시, 수요일 1교시

  test('월~수 한 주를 세면 월(2)+수(1)=3', () => {
    // 8/24(월) 포함 ~ 8/27(목) 제외 => 8/24,25,26 카운트
    expect(countLessonsUntil(occurrences, '2026-08-24', '2026-08-27', new Set())).toBe(3);
  });

  test('휴업일은 그 요일이어도 세지 않는다', () => {
    expect(
      countLessonsUntil(occurrences, '2026-08-24', '2026-08-27', new Set(['2026-08-24'])),
    ).toBe(1); // 월요일(8/24) 제외되어 수요일(8/26) 1차시만 남음
  });

  test('주말은 요일 배정이 없어도 자동으로 건너뛴다', () => {
    // 8/28(금) ~ 8/31(월, 제외): 토(29)/일(30) 지나 8/31은 제외되므로 이 구간엔 월/수가 없다
    expect(countLessonsUntil(occurrences, '2026-08-28', '2026-08-31', new Set())).toBe(0);
  });

  test('fromInclusive와 toExclusive가 같으면 0', () => {
    expect(countLessonsUntil(occurrences, '2026-08-24', '2026-08-24', new Set())).toBe(0);
  });

  test('두 주에 걸친 기간도 누적해서 센다', () => {
    // 8/24(월) ~ 9/3(목, 제외): 1주차 월,수 + 2주차 월(8/31),수(9/2)
    expect(countLessonsUntil(occurrences, '2026-08-24', '2026-09-03', new Set())).toBe(6);
  });

  test('canceledByDate에 있는 날짜는 그만큼 빼고 센다', () => {
    // 8/24(월) 2교시 중 1교시가 휴강 -> 그날은 1만 인정
    expect(
      countLessonsUntil(occurrences, '2026-08-24', '2026-08-27', new Set(), { '2026-08-24': 1 }),
    ).toBe(2); // 월(2-1=1) + 수(1) = 2
  });

  test('휴강 수가 배정 수보다 많아도 음수로 내려가지 않는다', () => {
    expect(
      countLessonsUntil(occurrences, '2026-08-24', '2026-08-25', new Set(), { '2026-08-24': 5 }),
    ).toBe(0);
  });
});

describe('milestoneProgress', () => {
  // 2026-08-24는 월요일. 월 2교시 + 수 1교시 = 주 3차시
  const occurrences = { 1: 2, 3: 1 };

  test('1-2차 구간은 시작일(1차 지필 끝난 다음날)부터 1차시로 다시 센다', () => {
    // 구간 8/31(월)~9/14(월, 제외): 2주 = 6차시. 오늘 9/2(수) → 월(8/31) 2차시만 지남
    expect(
      milestoneProgress(occurrences, '2026-08-31', '2026-09-14', '2026-09-02', new Set()),
    ).toEqual({ totalLessons: 6, currentLesson: 2 });
  });

  test('구간이 아직 시작 전이면 현재 차시는 0', () => {
    expect(
      milestoneProgress(occurrences, '2026-08-31', '2026-09-14', '2026-08-26', new Set()),
    ).toEqual({ totalLessons: 6, currentLesson: 0 });
  });

  test('구간이 끝났으면 현재 차시는 총 차시를 넘지 않는다', () => {
    expect(
      milestoneProgress(occurrences, '2026-08-31', '2026-09-14', '2026-10-01', new Set()),
    ).toEqual({ totalLessons: 6, currentLesson: 6 });
  });

  test('수업이 하나도 없는 구간도 총 차시는 최소 1', () => {
    expect(
      milestoneProgress(occurrences, '2026-08-28', '2026-08-31', '2026-08-30', new Set()),
    ).toEqual({ totalLessons: 1, currentLesson: 0 });
  });
});

describe('canceledCountByDate', () => {
  const timetable: Timetable = {
    1: [{ subject: '수학', room: '1-3' }, { subject: '영어', room: '1-3' }],
    2: [{ subject: '수학', room: '1-4' }],
  };

  test('그 (과목, 반)에 실제로 해당하는 휴강만 날짜별로 센다', () => {
    // 2026-08-24는 월요일, 2026-08-25는 화요일
    const canceled: CanceledLesson[] = [
      { date: '2026-08-24', period: 0 }, // 월 1교시 = 수학/1-3
      { date: '2026-08-24', period: 1 }, // 월 2교시 = 영어/1-3 (다른 과목)
      { date: '2026-08-25', period: 0 }, // 화 1교시 = 수학/1-4 (다른 반)
    ];
    expect(canceledCountByDate(timetable, canceled, '수학', '1-3')).toEqual({ '2026-08-24': 1 });
  });

  test('같은 날짜에 같은 (과목, 반) 교시가 두 번 취소되면 합산한다', () => {
    const doubleTimetable: Timetable = {
      1: [{ subject: '수학', room: '1-3' }, { subject: '수학', room: '1-3' }],
    };
    const canceled: CanceledLesson[] = [
      { date: '2026-08-24', period: 0 },
      { date: '2026-08-24', period: 1 },
    ];
    expect(canceledCountByDate(doubleTimetable, canceled, '수학', '1-3')).toEqual({ '2026-08-24': 2 });
  });

  test('일치하는 게 없으면 빈 객체를 준다', () => {
    expect(canceledCountByDate(timetable, [], '수학', '1-3')).toEqual({});
  });
});

describe('termScheduleRange', () => {
  test('12월 말(2026-12-23)은 2026년 2학기(8월~내년 2월 말) 범위를 돌려준다', () => {
    expect(termScheduleRange(new Date('2026-12-23T10:00:00'))).toEqual({
      term: 2,
      termLabel: '2학기',
      from: '2026-08-01',
      to: '2027-02-28',
    });
  });

  test('1~2월은 전년도 2학기 범위를 유지하고 윤년도 정확히 처리한다', () => {
    expect(termScheduleRange(new Date('2027-01-15T10:00:00'))).toEqual({
      term: 2,
      termLabel: '2학기',
      from: '2026-08-01',
      to: '2027-02-28',
    });
    expect(termScheduleRange(new Date('2028-02-05T10:00:00'))).toEqual({
      term: 2,
      termLabel: '2학기',
      from: '2027-08-01',
      to: '2028-02-29',
    });
  });

  test('3~7월은 해당 연도 1학기(3월~7월 말) 범위를 돌려준다', () => {
    expect(termScheduleRange(new Date('2027-03-02T10:00:00'))).toEqual({
      term: 1,
      termLabel: '1학기',
      from: '2027-03-01',
      to: '2027-07-31',
    });
  });
});

describe('findEventRange', () => {
  const item = (date: string, name: string, noClass = false): SchoolScheduleItem => ({
    date,
    name,
    content: '',
    noClass,
  });

  test('주말을 끼고 며칠 이어지는 한 시험 기간은 하나로 묶고, 몇 달 뒤 다른 시험은 합치지 않는다', () => {
    const schedule = [
      item('2026-12-10', '2차 지필평가'),
      item('2026-12-11', '2차 지필평가'),
      item('2026-12-14', '2차 지필평가'),
      item('2027-07-02', '2차 지필평가'),
    ];
    expect(findEventRange(schedule, ['2차 지필'], null)).toEqual({
      start: '2026-12-10',
      end: '2026-12-14',
    });
  });
});

describe('buildNoClassDates', () => {
  const item = (date: string, name: string, noClass = false): SchoolScheduleItem => ({
    date,
    name,
    content: '',
    noClass,
  });

  test('공휴일·휴업일뿐 아니라 중간/기말/지필평가 날짜도 수업 없는 날에 포함한다', () => {
    const schedule = [
      item('2026-10-03', '개천절', true),
      item('2026-10-12', '1차지필평가', false),
      item('2026-12-10', '2회고사', false),
      item('2026-10-20', '학부모 공개수업', false),
    ];
    expect([...buildNoClassDates(schedule)].sort()).toEqual([
      '2026-10-03',
      '2026-10-12',
      '2026-12-10',
    ]);
  });
});

describe('오늘 종료 교시 및 구간 밖 휴강 처리', () => {
  const timetable: Timetable = {
    3: [
      { subject: '물리', room: '1-1' },
      { subject: '물리', room: '1-1' },
      { subject: '물리', room: '1-1' },
    ],
  };
  const periodTimes = [
    { start: '09:00', end: '09:50' },
    { start: '10:00', end: '10:50' },
    { start: '11:00', end: '11:50' },
  ];

  test('오늘 이미 종료된 교시만 세고, 휴강된 교시와 진행 중 교시는 제외한다', () => {
    // 2026-12-23은 수요일(3). 10:15 기준 1교시(09:50 종료)만 종료, 2교시는 진행 중
    expect(
      countEndedLessonsToday(
        timetable,
        [],
        [],
        periodTimes,
        '물리',
        '1-1',
        '2026-12-23',
        new Date('2026-12-23T10:15:00'),
        new Set(),
      ),
    ).toBe(1);

    // 1교시를 휴강하면 0
    expect(
      countEndedLessonsToday(
        timetable,
        [{ date: '2026-12-23', period: 0 }],
        [],
        periodTimes,
        '물리',
        '1-1',
        '2026-12-23',
        new Date('2026-12-23T10:15:00'),
        new Set(),
      ),
    ).toBe(0);

    // 수업 없는 날(지필·공휴일)이면 0
    expect(
      countEndedLessonsToday(
        timetable,
        [],
        [],
        periodTimes,
        '물리',
        '1-1',
        '2026-12-23',
        new Date('2026-12-23T16:00:00'),
        new Set(['2026-12-23']),
      ),
    ).toBe(0);
  });

  test('countFrom보다 이전 날짜를 휴강해도 현재 구간의 차시는 바뀌지 않는다', () => {
    const progress = {
      subject: '수학',
      className: '1-3',
      currentLesson: 5,
      totalLessons: 20,
      countFrom: '2026-10-16',
    };
    expect(
      adjustCanceledProgress(progress, -1, '2026-09-10', periodTimes[0], new Date('2026-12-23T10:00:00')),
    ).toEqual(progress);
  });

  test('milestoneProgress는 구간 진행 중 오늘 종료된 교시를 현재 차시에 반영한다', () => {
    // 월 2교시 + 수 1교시. 구간 8/31~9/14, 오늘 9/2(수) 1교시 종료(+1) → 월(2) + 오늘(1) = 3
    expect(
      milestoneProgress({ 1: 2, 3: 1 }, '2026-08-31', '2026-09-14', '2026-09-02', new Set(), {}, 1),
    ).toEqual({ totalLessons: 6, currentLesson: 3 });
  });
});
