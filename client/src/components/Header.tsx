import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { LogIn, Maximize, Minimize, Plus, Snowflake } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useData } from '../context/DataContext';
import { useSeasonal } from '../context/SeasonalContext';
import { getDayPhase } from '../lib/schedule';
import { ddayDiff, ddayLabel } from '../lib/dday';
import { getChristmasBadgeText } from '../lib/seasonalTheme';
import DdayModal from './DdayModal';
import ChristmasGarland from './seasonal/ChristmasGarland';
import type { PeriodTime, Timetable } from '../types';

function phaseLabel(now: Date, periodTimes: PeriodTime[], count: number, timetable: Timetable) {
  const phase = getDayPhase(now, periodTimes, count);
  switch (phase.kind) {
    case 'weekend':
      return '주말';
    case 'before':
      return '일과 전';
    case 'period': {
      // 현재 교시의 과목·교실을 함께 표시. 둘 다 비어 있으면 '공강'.
      const slot = timetable[now.getDay()]?.[phase.index];
      const parts = [slot?.subject, slot?.room].filter((s): s is string => Boolean(s && s.trim()));
      return `${phase.index + 1}교시 · ${parts.length ? parts.join(' · ') : '공강'}`;
    }
    case 'break':
      return '쉬는 시간';
    case 'after':
      return '일과 후';
  }
}

/** 브라우저 전체화면 상태를 추적한다. Esc로 빠져나와도 fullscreenchange로 상태가 맞춰진다. */
function useFullscreen() {
  // 아이폰 사파리처럼 일반 화면의 전체화면을 지원하지 않으면 버튼을 숨긴다.
  const supported = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggle = () => {
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    // 사용자 제스처가 아니거나 브라우저가 거부해도 앱이 멈추지 않게 조용히 무시한다.
    request.catch(() => {});
  };

  return { supported, isFullscreen, toggle };
}

export default function Header() {
  const { status, connectGoogle, settings } = useApp();
  const { data } = useData();
  const { event, enabled, toggleMuted } = useSeasonal();
  const [now, setNow] = useState(() => new Date());
  const [ddayOpen, setDdayOpen] = useState(false);
  const fullscreen = useFullscreen();

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const sortedDdays = [...data.ddays].sort((a, b) => ddayDiff(a.date, now) - ddayDiff(b.date, now));

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200/70 bg-white/80 px-6 py-3.5 backdrop-blur lg:px-8">
      {enabled && <ChristmasGarland className="absolute inset-x-0 top-0 lg:hidden" />}
      <div className="flex min-w-0 flex-1 items-baseline gap-3">
        <span className="shrink-0 text-base font-semibold text-slate-700">
          {format(now, 'M월 d일 (EEE)', { locale: ko })}
        </span>
        <span className="shrink-0 text-xl font-bold tabular-nums text-mint-600">
          {format(now, 'HH:mm:ss')}
        </span>
        <span className="hidden shrink-0 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-600 sm:inline-block">
          {phaseLabel(now, settings.periodTimes, settings.periodCount, data.timetable)}
        </span>
        {enabled && (
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-600 ring-1 ring-rose-100 md:inline-flex">
            <span aria-hidden="true">🎄</span>
            {getChristmasBadgeText(now)}
          </span>
        )}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
          {sortedDdays.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDdayOpen(true)}
              className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-500 transition hover:border-amber-300 hover:text-amber-600"
            >
              <span className="text-amber-600">{ddayLabel(ddayDiff(d.date, now))}</span>
              <span className="hidden font-normal text-slate-400 sm:inline">{d.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setDdayOpen(true)}
            className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-400 transition hover:border-amber-300 hover:text-amber-600"
          >
            <Plus size={12} />
            {sortedDdays.length === 0 && 'D-day'}
          </button>
        </div>
      </div>

      {ddayOpen && <DdayModal onClose={() => setDdayOpen(false)} />}

      <div className="flex shrink-0 items-center gap-2">
        {event === 'christmas' && (
          <button
            type="button"
            onClick={toggleMuted}
            aria-pressed={enabled}
            aria-label={enabled ? '크리스마스 효과 끄기' : '크리스마스 효과 켜기'}
            title={enabled ? '크리스마스 효과 끄기' : '크리스마스 효과 켜기'}
            className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
              enabled
                ? 'border-rose-200 bg-rose-50/80 text-rose-500 hover:bg-rose-100'
                : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-slate-600'
            }`}
          >
            <Snowflake size={15} />
          </button>
        )}

        {fullscreen.supported && (
          <button
            type="button"
            onClick={fullscreen.toggle}
            aria-pressed={fullscreen.isFullscreen}
            aria-label={fullscreen.isFullscreen ? '전체화면 끝내기' : '전체화면'}
            title={fullscreen.isFullscreen ? '전체화면 끝내기' : '전체화면'}
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-mint-300 hover:text-mint-700 md:flex"
          >
            {fullscreen.isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
          </button>
        )}

        {status?.connected ? (
          <span className="flex items-center gap-2 rounded-full border border-mint-200 bg-mint-50 px-3 py-1.5 text-xs font-medium text-mint-700 sm:px-3.5">
            <span className="h-2 w-2 shrink-0 rounded-full bg-mint-500" />
            <span className="hidden sm:inline">{status.email ?? '구글 계정 연동됨'}</span>
          </span>
        ) : (
          <button
            onClick={() => void connectGoogle()}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 shadow-sm transition hover:border-mint-300 hover:text-mint-700 sm:px-4"
          >
            <LogIn size={15} />
            <span className="hidden sm:inline">구글 계정 연동</span>
          </button>
        )}
      </div>
    </header>
  );
}
