import type {
  CanceledLesson,
  PeriodSlot,
  PeriodTime,
  SchoolScheduleItem,
  SubjectProgress,
  SwapOverride,
  Timetable,
} from '../types';

/** 지필평가 기간은 등교는 하지만 정상 수업이 없다 — 나이스는 이런 날을 noClass로
 *  표시하지 않으므로 이름으로 따로 찾아야 한다. 공휴일·재량휴업일 등은 noClass로 잡힌다. */
export const AUTO_CANCEL_EXAM_KEYWORDS = [
  '중간고사',
  '기말고사',
  '지필',
  '1회고사',
  '1회 고사',
  '2회고사',
  '2회 고사',
];

/**
 * 학사일정에서 정상 수업이 없는 날짜(공휴일·휴업일 + 지필평가 기간) 집합을 만든다.
 * 왼쪽 주간 시간표의 자동 휴강 표시와 오른쪽 차시 계획표의 차시 제외가 같은 기준을 쓴다.
 */
export function buildNoClassDates(schedule: SchoolScheduleItem[]): Set<string> {
  const dates = new Set<string>();
  for (const item of schedule) {
    if (item.noClass || AUTO_CANCEL_EXAM_KEYWORDS.some((k) => item.name.includes(k))) {
      dates.add(item.date);
    }
  }
  return dates;
}

/**
 * 오늘 날짜가 속한 학기의 학사일정 조회 범위(from~to)와 학기 라벨을 돌려준다.
 * - 3~7월: 해당 연도 1학기 (03-01 ~ 07-31)
 * - 8~12월: 해당 연도 2학기 (08-01 ~ 다음 해 2월 말일)
 * - 1~2월: 전년도 2학기 (전년도 08-01 ~ 올해 2월 말일)
 * 이렇게 학기 단위로 자르면 12월 말에도 2학기 개학·1차 지필이 잘리지 않고,
 * 내년 1학기 일정이 섞여 들어오지 않는다.
 */
export function termScheduleRange(today: Date): {
  term: 1 | 2;
  termLabel: '1학기' | '2학기';
  from: string;
  to: string;
} {
  const y = today.getFullYear();
  const m = today.getMonth(); // 0=1월 ~ 11=12월
  if (m >= 2 && m <= 6) {
    return { term: 1, termLabel: '1학기', from: `${y}-03-01`, to: `${y}-07-31` };
  }
  const schoolYear = m >= 7 ? y : y - 1;
  const febEndYear = schoolYear + 1;
  const lastFebDay = new Date(febEndYear, 2, 0).getDate();
  return {
    term: 2,
    termLabel: '2학기',
    from: `${schoolYear}-08-01`,
    to: `${febEndYear}-02-${String(lastFebDay).padStart(2, '0')}`,
  };
}

/**
 * keywords에 걸리는 학사일정 중 after보다 뒤(after 자체는 제외)에서 가장 먼저 나오는
 * 하나의 행사 구간(시작일~종료일)만 돌려준다. 지필평가가 주말·공휴일을 끼고 며칠 이어지는
 * 경우를 묶되, maxGapDays(기본 10일) 넘게 떨어진 다음 행사(예: 다른 시험·다음 학기)는
 * 합치지 않는다.
 */
export function findEventRange(
  schedule: SchoolScheduleItem[],
  keywords: string[],
  after: string | null,
  maxGapDays = 10,
): { start: string; end: string } | null {
  const dates = Array.from(
    new Set(
      schedule
        .filter((item) => keywords.some((k) => item.name.includes(k)))
        .filter((item) => !after || item.date > after)
        .map((item) => item.date),
    ),
  ).sort();
  if (dates.length === 0) return null;

  const start = dates[0];
  let end = dates[0];
  for (let i = 1; i < dates.length; i++) {
    const prevMs = new Date(`${end}T00:00:00`).getTime();
    const curMs = new Date(`${dates[i]}T00:00:00`).getTime();
    const gapDays = Math.round((curMs - prevMs) / (24 * 60 * 60 * 1000));
    if (gapDays > maxGapDays) break;
    end = dates[i];
  }
  return { start, end };
}

/**
 * 오늘(today) 날짜에서 지금 시각(now) 기준으로 이미 종료된 (과목, 반) 교시 수.
 * 교환(swapOverrides)·수동 휴강(canceledLessons)·수업 없는 날(noClassDates)을 모두 반영한다.
 */
export function countEndedLessonsToday(
  timetable: Timetable,
  canceled: CanceledLesson[],
  swapOverrides: SwapOverride[],
  periodTimes: PeriodTime[],
  subject: string,
  className: string,
  today: string,
  now: Date,
  noClassDates: Set<string>,
): number {
  if (noClassDates.has(today)) return 0;
  const weekday = toWeekday(today);
  if (weekday === null) return 0;
  const canceledPeriods = new Set(canceled.filter((c) => c.date === today).map((c) => c.period));
  const overrideMax = swapOverrides
    .filter((o) => o.date === today)
    .reduce((m, o) => Math.max(m, o.period + 1), 0);
  const maxPeriods = Math.max(periodTimes.length, (timetable[weekday] ?? []).length, overrideMax);
  let count = 0;
  for (let period = 0; period < maxPeriods; period++) {
    if (canceledPeriods.has(period)) continue;
    const slot = effectiveSlot(timetable, swapOverrides, today, period);
    if (slot.subject.trim() !== subject || slot.room.trim() !== className) continue;
    const pt = periodTimes[period];
    if (pt && now.getTime() >= new Date(`${today}T${pt.end}:00`).getTime()) {
      count += 1;
    }
  }
  return count;
}

/** 휴강 변경은 총 차시와, 이미 종료된 수업의 현재 차시에 함께 반영한다.
 *  현재 추적 구간(countFrom)보다 이전 날짜는 이 구간의 차시에 포함되지 않으므로 건드리지 않는다. */
export function adjustCanceledProgress(
  progress: SubjectProgress,
  delta: number,
  date: string,
  periodTime: PeriodTime | undefined,
  now: Date,
): SubjectProgress {
  if (progress.countFrom && date < progress.countFrom) return progress;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const ended = date < today || (date === today && !!periodTime &&
    now.getTime() >= new Date(`${date}T${periodTime.end}:00`).getTime());
  return {
    ...progress,
    totalLessons: Math.max(0, progress.totalLessons + delta),
    currentLesson: ended ? Math.max(0, progress.currentLesson + delta) : progress.currentLesson,
  };
}

/** 시간표에서 그 (과목, 반) 조합이 배정된 요일(1~5)별 교시 수. 같은 요일에 두 번 있으면 2. */
export function weeklyOccurrences(
  timetable: Timetable,
  subject: string,
  className: string,
): Record<number, number> {
  const result: Record<number, number> = {};
  for (const day of [1, 2, 3, 4, 5]) {
    const count = (timetable[day] ?? []).filter(
      (s) => s.subject.trim() === subject && s.room.trim() === className,
    ).length;
    if (count > 0) result[day] = count;
  }
  return result;
}

/** YYYY-MM-DD 날짜 문자열에 하루를 더한다 */
export function addDay(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Date.getDay()(0=일~6=토)를 이 앱의 요일 표기(1=월~5=금)로. 주말이면 null. */
export function toWeekday(ymd: string): number | null {
  const dow = new Date(`${ymd}T00:00:00`).getDay();
  return dow >= 1 && dow <= 5 ? dow : null;
}

/** timetable(반복 패턴)과 swapOverrides(그 날짜만의 예외)를 합쳐, 특정 날짜·교시에
 *  실제로 보여줄 과목/반을 계산한다. override가 있으면 그것을, 없으면 반복 시간표의
 *  해당 요일·교시를 쓴다. */
export function effectiveSlot(
  timetable: Timetable,
  swapOverrides: SwapOverride[],
  date: string,
  period: number,
): PeriodSlot {
  const override = swapOverrides.find((o) => o.date === date && o.period === period);
  if (override) return { subject: override.subject, room: override.room };
  const weekday = toWeekday(date);
  if (weekday === null) return { subject: '', room: '' };
  return (timetable[weekday] ?? [])[period] ?? { subject: '', room: '' };
}

/**
 * (과목, 반) 하나에 대해, 그 날짜의 "반복 시간표 기준 배정 차시 수"를 얼마나 빼거나
 * 더할지 날짜별로 계산한다. 양수 = 그만큼 빼서 센다(휴강, 또는 교환으로 이 수업이
 * 그 날짜에서 빠짐), 음수 = 그만큼 더해서 센다(교환으로 이 수업이 그 날짜에 새로
 * 들어옴). countLessonsUntil의 마지막 인자에 그대로 넘긴다.
 *
 * 휴강 판정은 교환이 반영된 실제 화면 내용(effectiveSlot) 기준이다 — 그래야 "교환으로
 * 들어온 수업을 그 날짜만 휴강 처리"한 경우에도 정확히 그 수업의 차시만 깎인다.
 */
export function lessonAdjustmentByDate(
  timetable: Timetable,
  canceled: CanceledLesson[],
  swapOverrides: SwapOverride[],
  subject: string,
  className: string,
): Record<string, number> {
  const result: Record<string, number> = {};
  const add = (date: string, delta: number) => {
    result[date] = (result[date] ?? 0) + delta;
  };

  for (const c of canceled) {
    const slot = effectiveSlot(timetable, swapOverrides, c.date, c.period);
    if (slot.subject.trim() === subject && slot.room.trim() === className) add(c.date, 1);
  }

  for (const o of swapOverrides) {
    const weekday = toWeekday(o.date);
    if (weekday === null) continue;
    const original = (timetable[weekday] ?? [])[o.period];
    const originalIsOurs = original?.subject.trim() === subject && original?.room.trim() === className;
    const overrideIsOurs = o.subject.trim() === subject && o.room.trim() === className;
    if (originalIsOurs && !overrideIsOurs) add(o.date, 1); // 이 자리에서 교환으로 빠짐
    else if (!originalIsOurs && overrideIsOurs) add(o.date, -1); // 이 자리에 교환으로 새로 들어옴
  }

  return result;
}

/**
 * 휴강 처리된 항목 중 이 (과목, 반)에 해당하는 것만 걸러, 날짜별 휴강 교시 수를 센다.
 * 휴강은 특정 날짜 하나의 특정 교시만 가리키므로, 그 교시가 실제 이 (과목, 반)인지
 * 시간표에서 확인해야 한다(반복 시간표가 바뀌면 예전 휴강 기록은 자연히 무시된다).
 */
export function canceledCountByDate(
  timetable: Timetable,
  canceled: CanceledLesson[],
  subject: string,
  className: string,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const c of canceled) {
    const weekday = toWeekday(c.date);
    if (weekday === null) continue;
    const slot = (timetable[weekday] ?? [])[c.period];
    if (slot && slot.subject.trim() === subject && slot.room.trim() === className) {
      result[c.date] = (result[c.date] ?? 0) + 1;
    }
  }
  return result;
}

/**
 * 구간 버튼(from~to)을 눌렀을 때의 총 차시와 현재 차시. 현재 차시는 구간 시작일부터
 * 오늘 전날까지 지난 수업 수라서, 구간이 아직 시작 전이면 0, 구간이 끝났으면 총 차시다.
 * 1-2차 지필처럼 앞 구간이 끝난 다음날부터 시작하는 구간은 1차시부터 다시 센다.
 */
export function milestoneProgress(
  occurrences: Record<number, number>,
  from: string,
  to: string,
  today: string,
  noClassDates: Set<string>,
  adjustmentByDate: Record<string, number> = {},
  endedToday = 0,
): { totalLessons: number; currentLesson: number } {
  const totalLessons = Math.max(1, countLessonsUntil(occurrences, from, to, noClassDates, adjustmentByDate));
  const elapsedBeforeToday = countLessonsUntil(occurrences, from, today, noClassDates, adjustmentByDate);
  const todayBonus = today >= from && today < to ? endedToday : 0;
  return { totalLessons, currentLesson: Math.max(0, Math.min(elapsedBeforeToday + todayBonus, totalLessons)) };
}

/**
 * fromInclusive부터 toExclusive 전날까지, noClassDates에 없는 평일만 세어 그날 요일에
 * 배정된 교시 수(occurrences)만큼 더한다. "오늘부터 시험 전날까지" 총 차시 계산에 쓴다 —
 * fromInclusive는 포함, toExclusive(시험일 등 기준일)는 제외된다. adjustmentByDate에 그
 * 날짜가 있으면 그 값만큼 빼서 더한다(휴강처럼 양수면 빼고, 교환으로 그 날짜에 수업이
 * 새로 생긴 경우처럼 음수면 오히려 더한다) — lessonAdjustmentByDate가 만드는 값을 그대로
 * 넘기면 휴강과 교환을 함께 반영한 총 차시가 나온다.
 */
export function countLessonsUntil(
  occurrences: Record<number, number>,
  fromInclusive: string,
  toExclusive: string,
  noClassDates: Set<string>,
  adjustmentByDate: Record<string, number> = {},
): number {
  let total = 0;
  let cursor = fromInclusive;
  while (cursor < toExclusive) {
    if (!noClassDates.has(cursor)) {
      const weekday = toWeekday(cursor);
      if (weekday !== null) {
        const occurred = occurrences[weekday] ?? 0;
        const adjustment = adjustmentByDate[cursor] ?? 0;
        total += Math.max(0, occurred - adjustment);
      }
    }
    cursor = addDay(cursor);
  }
  return total;
}
