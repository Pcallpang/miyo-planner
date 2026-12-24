import { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  Blocks,
  ClipboardPaste,
  ExternalLink,
  FileSpreadsheet,
  GripVertical,
  History,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  NotebookPen,
  Puzzle,
  School,
  Settings,
  Sparkles,
  Table,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { useSeasonal } from '../context/SeasonalContext';
import { resolveSidebarOrder, type SidebarItemId } from '../lib/sidebarOrder';
import { useDevLogUnread } from '../lib/devLogSeen';
import { CHRISTMAS_QUOTES } from '../lib/seasonalTheme';
import ChristmasGarland from './seasonal/ChristmasGarland';
import NewBadge from './NewBadge';
import type { CommunityTool, ViewId } from '../types';

/** 항목 정의(라벨·아이콘). 실제 렌더 순서는 settings.sidebarOrder로 정해진다. */
const ITEM_DEFS: Record<SidebarItemId, { label: string; icon: typeof LayoutDashboard }> = {
  dashboard: { label: '대시보드', icon: LayoutDashboard },
  matrix: { label: '우선순위 매트릭스', icon: LayoutGrid },
  memo: { label: '간단 메모', icon: NotebookPen },
  school: { label: '급식 · 학사일정', icon: School },
  timetable: { label: '오늘의 시간표', icon: Table },
};

interface Props {
  view: ViewId;
  activeToolId: string | null;
  onNavigate: (v: ViewId) => void;
  onOpenTool: (tool: CommunityTool) => void;
  installedTools: CommunityTool[];
  pendingToolCount: number;
  onOpenNote: () => void;
}

export default function Sidebar({
  view,
  activeToolId,
  onNavigate,
  onOpenTool,
  installedTools,
  pendingToolCount,
  onOpenNote,
}: Props) {
  const { status, refreshStatus, settings, setSettings } = useApp();
  const { enabled: christmasOn, resolveMiyo } = useSeasonal();
  const [draggingId, setDraggingId] = useState<SidebarItemId | null>(null);
  const [quoteIdx, setQuoteIdx] = useState<number | null>(null);
  const quoteTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!christmasOn) setQuoteIdx(null);
  }, [christmasOn]);

  useEffect(() => {
    return () => {
      if (quoteTimerRef.current !== null) window.clearTimeout(quoteTimerRef.current);
    };
  }, []);

  function handleSantaClick() {
    if (!christmasOn) return;
    setQuoteIdx((prev) =>
      prev === null ? Math.floor(Math.random() * CHRISTMAS_QUOTES.length) : (prev + 1) % CHRISTMAS_QUOTES.length,
    );
    if (quoteTimerRef.current !== null) window.clearTimeout(quoteTimerRef.current);
    quoteTimerRef.current = window.setTimeout(() => setQuoteIdx(null), 5500);
  }

  const devLogUnread = useDevLogUnread();

  const order = resolveSidebarOrder(settings.sidebarOrder);

  /**
   * 드래그로 지나가는 자리의 항목을 그 즉시 밀어낸다(드롭 전 미리보기).
   * setSettings는 800ms 디바운스로 저장되므로 드래그 중 자주 불러도 네트워크 요청은
   * 손을 뗀 뒤 한 번만 나간다.
   */
  function handleDragOver(e: React.DragEvent, overId: SidebarItemId) {
    e.preventDefault();
    if (!draggingId || draggingId === overId) return;
    const from = order.indexOf(draggingId);
    const to = order.indexOf(overId);
    if (from === -1 || to === -1) return;
    const next = [...order];
    next.splice(from, 1);
    next.splice(to, 0, draggingId);
    setSettings((prev) => ({ ...prev, sidebarOrder: next }));
  }

  function resetOrder() {
    setSettings((prev) => ({ ...prev, sidebarOrder: [] }));
  }

  async function logout() {
    await api.logout();
    await refreshStatus();
  }

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200/70 bg-white/80 backdrop-blur lg:flex">
      {christmasOn && <ChristmasGarland className="absolute inset-x-0 top-0" />}
      <div className="relative px-6 pt-6 pb-4">
        {christmasOn ? (
          <button
            type="button"
            onClick={handleSantaClick}
            title="산타 미요를 눌러보세요"
            className="group flex items-center gap-2.5 text-left"
          >
            <img
              src={resolveMiyo('/miyo.png', 'logo')}
              alt="산타 미요"
              width={40}
              height={40}
              className="h-10 w-auto shrink-0 object-contain transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6"
              draggable={false}
            />
            <div>
              <span className="block text-lg leading-tight font-bold tracking-tight text-mint-700">
                미요 플래너
              </span>
              <span className="block text-[10px] font-medium text-rose-400">
                산타 미요 눌러보기 🎄
              </span>
            </div>
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <img src="/miyo.png" alt="미요" width={36} height={36} className="shrink-0" draggable={false} />
            <span className="text-lg font-bold tracking-tight text-mint-700">미요 플래너</span>
          </div>
        )}

        {christmasOn && quoteIdx !== null && (
          <button
            type="button"
            onClick={() => setQuoteIdx(null)}
            className="mt-2.5 w-full rounded-xl border border-rose-200/80 bg-rose-50/90 px-3 py-2 text-left text-xs leading-relaxed font-medium text-rose-700 shadow-sm transition hover:bg-rose-50"
          >
            {CHRISTMAS_QUOTES[quoteIdx]}
          </button>
        )}
      </div>

      <div className="px-4">
        <button
          onClick={onOpenNote}
          className="mb-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-mint-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-mint-600"
        >
          <ClipboardPaste size={16} />
          쪽지 붙여넣기
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-4 pb-6">
        <div className="mt-4">
          <p className="px-2 pb-1.5 text-xs font-medium text-slate-400">나의 하루</p>
          <ul className="space-y-1">
            {order.map((id) => {
              const { label, icon: Icon } = ITEM_DEFS[id];
              const active = view === id;
              return (
                <li
                  key={id}
                  draggable
                  onDragStart={() => setDraggingId(id)}
                  onDragOver={(e) => handleDragOver(e, id)}
                  onDrop={(e) => e.preventDefault()}
                  onDragEnd={() => setDraggingId(null)}
                  className={draggingId === id ? 'opacity-40' : ''}
                >
                  <button
                    onClick={() => onNavigate(id)}
                    className={`group flex w-full cursor-grab items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition active:cursor-grabbing ${
                      active ? 'bg-mint-50 text-mint-700 ring-1 ring-mint-200' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {/* 폭이 고정된 칸이라 손잡이가 나타나도 아이콘 위치가 밀리지 않는다 */}
                    <span className="grid w-4 shrink-0 place-items-center text-slate-300 opacity-0 transition group-hover:opacity-100">
                      <GripVertical size={14} />
                    </span>
                    <Icon size={17} className={`shrink-0 ${active ? 'text-mint-500' : 'text-slate-400'}`} />
                    <span className="truncate">{label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {settings.sidebarOrder.length > 0 && (
            <button
              onClick={resetOrder}
              className="mt-1 w-full px-3 py-1 text-left text-[11px] text-slate-400 transition hover:text-slate-600"
            >
              기본 순서로
            </button>
          )}
        </div>

        <div className="mt-4">
          <p className="px-2 pb-1.5 text-xs font-medium text-slate-400">도구함</p>
          <ul className="space-y-1">
            <li>
              <button
                onClick={() => onNavigate('toolbox')}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  view === 'toolbox'
                    ? 'bg-mint-50 text-mint-700 ring-1 ring-mint-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="w-4 shrink-0" />
                <Blocks size={17} className={`shrink-0 ${view === 'toolbox' ? 'text-mint-500' : 'text-slate-400'}`} />
                <span className="whitespace-nowrap">함께 만드는 도구함</span>
                {pendingToolCount > 0 && (
                  <span className="ml-auto rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {pendingToolCount}
                  </span>
                )}
              </button>
            </li>
            {installedTools.map((tool) => {
              const isSeating = tool.kind === 'builtin-seating';
              const isProcurement = tool.kind === 'builtin-procurement';
              const active = isProcurement ? view === 'procurement' : view === 'tool' && activeToolId === tool.id;
              return (
                <li key={tool.id}>
                  <button
                    onClick={() => onOpenTool(tool)}
                    className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-mint-50 text-mint-700 ring-1 ring-mint-200'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="w-4 shrink-0" />
                    {isSeating ? (
                      <Armchair size={16} className="shrink-0 text-slate-400" />
                    ) : isProcurement ? (
                      <FileSpreadsheet size={16} className={`shrink-0 ${active ? 'text-mint-500' : 'text-slate-400'}`} />
                    ) : (
                      <Puzzle size={16} className={`shrink-0 ${active ? 'text-mint-500' : 'text-slate-400'}`} />
                    )}
                    <span className="min-w-0 flex-1 truncate text-left">{tool.title}</span>
                    {isSeating && <ExternalLink size={12} className="shrink-0 text-slate-300" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-4">
          <p className="px-2 pb-1.5 text-xs font-medium text-slate-400">설정</p>
          <ul className="space-y-1">
            <li>
              <button
                onClick={() => onNavigate('settings')}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  view === 'settings'
                    ? 'bg-mint-50 text-mint-700 ring-1 ring-mint-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {/* '나의 하루' 목록의 손잡이 칸과 같은 폭을 비워 아이콘 줄을 맞춘다 */}
                <span className="w-4 shrink-0" />
                <Settings size={17} className={`shrink-0 ${view === 'settings' ? 'text-mint-500' : 'text-slate-400'}`} />
                <span className="whitespace-nowrap">환경 설정</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('board')}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  view === 'board'
                    ? 'bg-mint-50 text-mint-700 ring-1 ring-mint-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="w-4 shrink-0" />
                <Sparkles size={17} className={`shrink-0 ${view === 'board' ? 'text-mint-500' : 'text-slate-400'}`} />
                <span className="whitespace-nowrap">미요쌤과 함께 개발해요!</span>
              </button>
            </li>
            <li>
              <button
                onClick={() => onNavigate('devlog')}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  view === 'devlog'
                    ? 'bg-mint-50 text-mint-700 ring-1 ring-mint-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="w-4 shrink-0" />
                <History size={17} className={`shrink-0 ${view === 'devlog' ? 'text-mint-500' : 'text-slate-400'}`} />
                <span className="whitespace-nowrap">미요쌤의 개발 노트</span>
                {devLogUnread && <NewBadge />}
              </button>
            </li>
          </ul>
        </div>

        {/* 미요 실험실 바로가기 */}
        <a
          href="https://미요랩.kr"
          target="_blank"
          rel="noreferrer"
          className="mt-6 flex flex-col items-center gap-1.5 rounded-2xl bg-mint-50 p-3 text-center transition hover:bg-mint-100"
        >
          <img src="/miyo-lab.png" alt="미요 Lab" width={48} height={48} draggable={false} />
          <span className="text-xs font-semibold text-mint-700">미요 실험실 바로가기 →</span>
        </a>
      </nav>

      {status?.authenticated && (
        <div className="border-t border-slate-100 px-4 py-3">
          {status.email && (
            <p className="truncate px-2 pb-1.5 text-xs text-slate-400" title={status.email}>
              {status.email}
            </p>
          )}
          <button
            onClick={() => void logout()}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <LogOut size={16} className="text-slate-400" />
            로그아웃
          </button>
        </div>
      )}
    </aside>
  );
}
