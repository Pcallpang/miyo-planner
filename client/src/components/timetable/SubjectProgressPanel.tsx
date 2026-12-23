import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { useData } from '../../context/DataContext';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';
import {
  addDay,
  buildNoClassDates,
  countEndedLessonsToday,
  countLessonsUntil,
  findEventRange,
  lessonAdjustmentByDate,
  milestoneProgress,
  termScheduleRange,
  weeklyOccurrences,
} from '../../lib/subjectProgress';
import { buildSubjectColors } from '../../lib/subjectColors';
import { isNonClassSubject } from '../../lib/nonClassSubjects';
import LessonDetailPanel from './LessonDetailPanel';
import type { SchoolScheduleItem } from '../../types';

// 학기 단위 범위(1학기 3~7월 / 2학기 8월~다음 해 2월) 안에서만 검색하므로
// 같은 이름의 "개학식"이나 "1차 지필"이 다른 학기와 섞이지 않는다.
const TERM_START_KEYWORDS = ['1학기 개학', '1학기개학', '2학기 개학', '2학기개학', '개학식', '개학', '시업식', '입학식'];
const EXAM1_KEYWORDS = ['중간고사', '1차 지필', '1차지필', '1회고사', '1회 고사'];
const EXAM2_KEYWORDS = ['기말고사', '2차 지필', '2차지필', '2회고사', '2회 고사'];
const TERM1_END_KEYWORDS = ['방학식', '여름방학', '하계방학', '종업식'];
const TERM2_END_KEYWORDS = ['종업식', '졸업식'];
const TERM2_END_FALLBACK_KEYWORDS = ['겨울방학식', '방학식', '겨울방학'];

interface SubjectClass {
  subject: string;
  className: string; // 빈 문자열이면 반 미지정
}

function classKey({ subject, className }: SubjectClass): string {
  return `${subject}::${className}`;
}

/**
 * 왼쪽 주간 시간표에 등장하는 (과목, 반) 조합마다 "현재 차시 / 총 차시"를 관리한다.
 * 같은 과목이라도 반이 다르면 진도가 다를 수 있어 따로 추적한다.
 */
export default function SubjectProgressPanel() {
  const { data, update } = useData();
  const { settings } = useApp();
  const { timetable, subjectProgress, canceledLessons, swapOverrides, subjectLessonNotes, subjectColors } = data;
  const [schoolSchedule, setSchoolSchedule] = useState<SchoolScheduleItem[]>([]);
  const [openDetailFor, setOpenDetailFor] = useState<string | null>(null);

  // 시간표에 등장하는 (과목, 반) 조합(중복 제거), 과목 다음 반 순으로 정렬
  const classes: SubjectClass[] = [];
  const seen = new Set<string>();
  for (const day of [1, 2, 3, 4, 5]) {
    for (const slot of timetable[day] ?? []) {
      const subject = slot.subject.trim();
      if (!subject || isNonClassSubject(subject)) continue;
      const entry = { subject, className: slot.room.trim() };
      const key = classKey(entry);
      if (!seen.has(key)) {
        seen.add(key);
        classes.push(entry);
      }
    }
  }
  classes.sort(
    (a, b) =>
      a.subject.localeCompare(b.subject, 'ko') ||
      a.className.localeCompare(b.className, 'ko', { numeric: true }),
  );
  const classesKey = classes.map(classKey).join('|');

  // 새로 등장한 (과목, 반) 조합에는 진도 항목을 자동으로 만든다(처음엔 0/1차시).
  // missing 계산을 update()의 최신 prev 안에서 다시 하므로, 같은 렌더에서 두 번
  // 불려도(React 18 StrictMode) 중복으로 추가되지 않는다.
  useEffect(() => {
    if (classes.length === 0) return;
    update((prev) => {
      const existing = new Set(prev.subjectProgress.map(classKey));
      const missing = classes.filter((c) => !existing.has(classKey(c)));
      if (missing.length === 0) return {};
      return {
        subjectProgress: [
          ...prev.subjectProgress,
          ...missing.map((c) => ({ ...c, currentLesson: 0, totalLessons: 1 })),
        ],
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classesKey]);

  // 현재 학기 전체(1학기: 3~7월, 2학기: 8월~다음 해 2월 말) 학사일정을 받아온다.
  // 12월 말에도 2학기 개학·1차 지필이 잘리지 않고, 내년 1학기 일정이 섞이지 않는다.
  const termRange = termScheduleRange(new Date());
  useEffect(() => {
    let cancelled = false;
    if (!settings.school) {
      setSchoolSchedule([]);
      return;
    }
    api
      .schoolSchedule(settings.school, termRange.from, termRange.to)
      .then((r) => {
        if (!cancelled) setSchoolSchedule(r.schedule);
      })
      .catch(() => {
        if (!cancelled) setSchoolSchedule([]);
      });
    return () => {
      cancelled = true;
    };
  }, [settings.school, termRange.from, termRange.to]);

  // 공휴일·휴업일뿐 아니라 지필평가 기간도 수업 없는 날로 제외한다(왼쪽 시간표와 동일 기준).
  const noClassDates = buildNoClassDates(schoolSchedule);
  const termStart = findEventRange(schoolSchedule, TERM_START_KEYWORDS, null);
  const exam1 = findEventRange(schoolSchedule, EXAM1_KEYWORDS, null);
  const exam2 = findEventRange(schoolSchedule, EXAM2_KEYWORDS, exam1?.end ?? null);
  const termEnd =
    termRange.term === 1
      ? findEventRange(schoolSchedule, TERM1_END_KEYWORDS, exam2?.end ?? null)
      : findEventRange(schoolSchedule, TERM2_END_KEYWORDS, exam2?.end ?? null) ??
        findEventRange(schoolSchedule, TERM2_END_FALLBACK_KEYWORDS, exam2?.end ?? null);
  const termLabel = termRange.termLabel;

  // 날짜·교시가 지나가면 버튼을 누르지 않아도 지난 차시(오늘 종료 교시 포함)만큼 현재 차시를
  // 자동으로 따라잡는다. 이미 직접 고쳐서 계산값보다 앞서 있으면 절대 건드리지 않는다.
  useEffect(() => {
    if (classes.length === 0 || schoolSchedule.length === 0) return;
    const now = new Date();
    const today = format(now, 'yyyy-MM-dd');
    update((prev) => {
      let changed = false;
      const nextProgress = prev.subjectProgress.map((p) => {
        if (!classes.some((c) => classKey(c) === classKey(p))) return p;
        // 저장된 시작일이 현재 학기 안일 때만 그대로 쓰고, 지난 학기 값이면 이번 학기 개학일로 대체한다.
        const effectiveFrom =
          p.countFrom && p.countFrom >= termRange.from && p.countFrom <= termRange.to
            ? p.countFrom
            : termStart?.start;
        if (!effectiveFrom) return p;
        const occurrences = weeklyOccurrences(timetable, p.subject, p.className);
        const adjustmentByDate = lessonAdjustmentByDate(timetable, canceledLessons, swapOverrides, p.subject, p.className);
        const elapsedBeforeToday = countLessonsUntil(occurrences, effectiveFrom, today, noClassDates, adjustmentByDate);
        const endedToday =
          today >= effectiveFrom
            ? countEndedLessonsToday(
                timetable,
                canceledLessons,
                swapOverrides,
                settings.periodTimes,
                p.subject,
                p.className,
                today,
                now,
                noClassDates,
              )
            : 0;
        const caughtUp = Math.min(elapsedBeforeToday + endedToday, p.totalLessons);
        if (caughtUp <= p.currentLesson) return p;
        changed = true;
        return { ...p, currentLesson: caughtUp };
      });
      return changed ? { subjectProgress: nextProgress } : {};
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classesKey, termStart?.start, schoolSchedule.length, canceledLessons, swapOverrides, settings.periodTimes]);

  // 구간마다 시작일부터 오늘(종료된 교시 포함)까지 지난 차시를 현재 차시로 센다.
  const milestones: { label: string; from: string | null; to: string | null }[] = [
    { label: '1차 지필', from: termStart?.start ?? null, to: exam1?.start ?? null },
    { label: '1-2차 지필', from: exam1 ? addDay(exam1.end) : null, to: exam2?.start ?? null },
    { label: '학기끝', from: termStart?.start ?? null, to: termEnd?.start ?? null },
  ];

  /** resetNotes: 1-2차 지필처럼 차시를 처음부터 다시 쓰는 구간 — 지금 구간의 차시별 메모를 비운다. */
  function applyMilestone(from: string, to: string, resetNotes: boolean) {
    const now = new Date();
    const today = format(now, 'yyyy-MM-dd');
    update((prev) => {
      const next: Partial<typeof prev> = {
        subjectProgress: prev.subjectProgress.map((p) => {
          if (!classes.some((c) => classKey(c) === classKey(p))) return p;
          const occurrences = weeklyOccurrences(timetable, p.subject, p.className);
          const adjustmentByDate = lessonAdjustmentByDate(timetable, canceledLessons, swapOverrides, p.subject, p.className);
          const endedToday = countEndedLessonsToday(
            timetable,
            canceledLessons,
            swapOverrides,
            settings.periodTimes,
            p.subject,
            p.className,
            today,
            now,
            noClassDates,
          );
          return {
            ...p,
            ...milestoneProgress(occurrences, from, to, today, noClassDates, adjustmentByDate, endedToday),
            countFrom: from,
          };
        }),
      };
      if (resetNotes) {
        const notes = { ...prev.subjectLessonNotes };
        for (const c of classes) delete notes[c.subject];
        next.subjectLessonNotes = notes;
      }
      return next;
    });
  }

  function onMilestoneClick(label: string, from: string, to: string) {
    // 1-2차 지필은 1차 때 적은 차시 메모를 지우고 새로 시작한다. 이미 이 구간이면(다시 눌러도)
    // 지금 적어 둔 메모를 지우지 않는다.
    const isRestartInterval = label === '1-2차 지필';
    const alreadyInInterval =
      classes.length > 0 && classes.every((c) => subjectProgress.find((p) => classKey(p) === classKey(c))?.countFrom === from);
    const resetNotes = isRestartInterval && !alreadyInInterval;
    // 지울 메모가 실제로 있을 때만 경고한다(이미 비어 있으면 바로 진행).
    const hasNotes = classes.some((c) => (subjectLessonNotes[c.subject] ?? []).some((n) => n.trim() !== ''));
    if (resetNotes && hasNotes && !window.confirm('1-2차 지필 차시를 새로 시작합니다.\n과목별 차시 계획 메모가 모두 지워집니다. 계속할까요?')) return;
    applyMilestone(from, to, resetNotes);
  }

  function setProgress(entry: SubjectClass, field: 'currentLesson' | 'totalLessons', value: number) {
    const min = field === 'totalLessons' ? 1 : 0;
    const key = classKey(entry);
    update((prev) => ({
      subjectProgress: prev.subjectProgress.map((p) =>
        classKey(p) === key ? { ...p, [field]: Math.max(min, value) } : p,
      ),
    }));
  }

  /** 차시별 메모는 반과 무관하게 과목 하나에 한 벌만 있다 — 반이 달라도 같은 과목이면 공유한다. */
  function setLessonNote(subject: string, index: number, value: string) {
    update((prev) => {
      const notes = [...(prev.subjectLessonNotes[subject] ?? [])];
      while (notes.length <= index) notes.push('');
      notes[index] = value;
      return { subjectLessonNotes: { ...prev.subjectLessonNotes, [subject]: notes } };
    });
  }

  // 시간표 칸과 같은 색 배정 로직을 그대로 써서, 여기 표시되는 점도 시간표와 똑같은 색을
  // 보여준다. 색을 바꾸는 건 시간표 칸 편집창(미배정 클릭)에서 한다.
  const colorByClass = buildSubjectColors(timetable, subjectColors);

  const openEntry = openDetailFor ? classes.find((c) => classKey(c) === openDetailFor) : null;
  const openProgress = openDetailFor ? subjectProgress.find((p) => classKey(p) === openDetailFor) : null;

  return (
    <section className="w-full shrink-0 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100 lg:w-96">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-700">차시 계획표</h3>
        {settings.school && classes.length > 0 && (
          <div className="flex items-center gap-1">
            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-400">{termLabel}</span>
            {milestones.map((m) => (
              <button
                key={m.label}
                type="button"
                disabled={!m.from || !m.to}
                onClick={() => m.from && m.to && onMilestoneClick(m.label, m.from, m.to)}
                title={
                  m.from && m.to
                    ? '학사일정 기준으로 전체 반별 과목의 총 차시를 계산합니다'
                    : '학사일정에서 날짜를 찾을 수 없습니다'
                }
                className="shrink-0 whitespace-nowrap rounded-full border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:border-mint-300 hover:text-mint-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:text-slate-500"
              >
                {m.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {classes.length === 0 ? (
        <p className="py-3 text-sm text-slate-400">
          왼쪽 시간표에 과목을 입력하면 여기서 차시를 관리할 수 있습니다.
        </p>
      ) : (
        <ul className="space-y-2">
          {classes.map((entry) => {
            const key = classKey(entry);
            const progress = subjectProgress.find((p) => classKey(p) === key);
            const current = progress?.currentLesson ?? 0;
            const total = progress?.totalLessons ?? 1;
            const percent = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
            const nextLesson = current < total ? current + 1 : null;
            const color = colorByClass.get(key);
            return (
              <li key={key} className="rounded-xl bg-slate-50 px-3 py-2.5">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`h-3 w-3 shrink-0 rounded-full ${color?.dot ?? 'bg-slate-300'}`}
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => setOpenDetailFor(key)}
                      className="truncate font-medium text-slate-700 hover:text-mint-600 hover:underline"
                    >
                      {entry.subject}
                      {entry.className && (
                        <span className="ml-1 font-normal text-slate-400">{entry.className}</span>
                      )}
                    </button>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {nextLesson && (
                      <span className="rounded bg-mint-100 px-1.5 py-0.5 text-[10px] font-semibold text-mint-700">
                        이번 {nextLesson}차시
                      </span>
                    )}
                    <span className="text-xs text-slate-400">{percent}%</span>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-mint-400" style={{ width: `${percent}%` }} />
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={current}
                    onChange={(e) => setProgress(entry, 'currentLesson', Number(e.target.value) || 0)}
                    className="w-12 shrink-0 rounded-lg border border-slate-200 px-1 py-1 text-right text-xs outline-none focus:border-mint-400"
                  />
                  <span className="shrink-0 text-xs text-slate-400">/</span>
                  <input
                    type="number"
                    min={1}
                    value={total}
                    onChange={(e) => setProgress(entry, 'totalLessons', Number(e.target.value) || 1)}
                    className="w-12 shrink-0 rounded-lg border border-slate-200 px-1 py-1 text-right text-xs outline-none focus:border-mint-400"
                  />
                  <span className="shrink-0 text-xs text-slate-400">차시</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {openEntry && openProgress && (
        <LessonDetailPanel
          subject={openEntry.subject}
          className={openEntry.className}
          total={openProgress.totalLessons}
          current={openProgress.currentLesson}
          notes={subjectLessonNotes[openEntry.subject] ?? []}
          onClose={() => setOpenDetailFor(null)}
          onSaveNote={(index, value) => setLessonNote(openEntry.subject, index, value)}
        />
      )}
    </section>
  );
}
