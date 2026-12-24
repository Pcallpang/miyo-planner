import { useRef, useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import {
  CalendarClock,
  ChevronDown,
  Eye,
  EyeOff,
  Link as LinkIcon,
  ListChecks,
  Pencil,
  Plus,
  Star,
  StickyNote,
  Trash2,
} from 'lucide-react';
import EmptyMiyo from '../EmptyMiyo';
import ChristmasBurst from '../seasonal/ChristmasBurst';
import TodayEvents from './TodayEvents';
import { useSeasonal } from '../../context/SeasonalContext';
import { toggleTodoDone } from '../../lib/todoDone';
import { sortTodosByDueDate } from '../../lib/todoSort';
import type { Todo, TodoCategory } from '../../types';

const CATEGORIES: TodoCategory[] = ['업무', '교과', '개인'];

const CATEGORY_COLORS: Record<TodoCategory, string> = {
  업무: 'text-mint-600 border-mint-400',
  교과: 'text-emerald-600 border-emerald-400',
  개인: 'text-amber-600 border-amber-400',
};

interface Props {
  todos: Todo[];
  setTodos: Dispatch<SetStateAction<Todo[]>>;
  /** "추가" 버튼 클릭 시 현재 탭 분류로 모달을 연다 */
  onAdd: (category: TodoCategory) => void;
  onEdit: (todo: Todo) => void;
}

export default function TodoCard({ todos, setTodos, onAdd, onEdit }: Props) {
  const { enabled: christmasOn } = useSeasonal();
  const [tab, setTab] = useState<TodoCategory>('업무');
  const [showDone, setShowDone] = useState(false);
  /** 메모를 펼쳐 놓은 할 일 id */
  const [openMemoId, setOpenMemoId] = useState<string | null>(null);
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const burstSeqRef = useRef(0);

  function handleToggleTodo(todo: Todo, e: ChangeEvent<HTMLInputElement>) {
    if (christmasOn && !todo.done && sectionRef.current) {
      const box = e.currentTarget.getBoundingClientRect();
      const root = sectionRef.current.getBoundingClientRect();
      const id = ++burstSeqRef.current;
      setBursts((prev) => [
        ...prev,
        { id, x: box.left - root.left + box.width / 2, y: box.top - root.top + box.height / 2 },
      ]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 700);
    }
    setTodos((prev) => prev.map((t) => (t.id === todo.id ? toggleTodoDone(t) : t)));
  }

  const byTab = todos.filter((t) => t.category === tab);
  const visible = sortTodosByDueDate(showDone ? byTab : byTab.filter((t) => !t.done));
  const countOf = (c: TodoCategory) => todos.filter((t) => t.category === c && !t.done).length;

  return (
    <section ref={sectionRef} className="relative rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
      {bursts.map((b) => (
        <span
          key={b.id}
          style={{ left: b.x, top: b.y }}
          className="pointer-events-none absolute z-20"
        >
          <ChristmasBurst />
        </span>
      ))}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-700">
          <ListChecks size={17} className="text-mint-500" />
          데일리 To-Do
        </h2>
        <button
          onClick={() => setShowDone((v) => !v)}
          className="flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:border-mint-300 hover:text-mint-600"
        >
          {showDone ? <EyeOff size={12} /> : <Eye size={12} />}
          완료 항목 {showDone ? '숨기기' : '보기'}
        </button>
      </div>

      <TodayEvents />

      <div className="mb-3 flex gap-1 rounded-xl bg-slate-100 p-1">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setTab(c)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-medium transition ${
              tab === c ? 'bg-white text-mint-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {c} ({countOf(c)})
          </button>
        ))}
      </div>

      <ul className="mb-3 max-h-64 space-y-1.5 overflow-y-auto">
        {visible.length === 0 && (
          <li>
            <EmptyMiyo message="항목이 없습니다." size={52} src="/sachungi-miyo.png" />
          </li>
        )}
        {visible.map((todo) => {
          const hasMemo = Boolean(todo.memo?.trim());
          const memoOpen = hasMemo && openMemoId === todo.id;
          return (
            <li key={todo.id} className="group rounded-xl transition hover:bg-slate-50">
              <div className="flex items-center gap-2.5 px-2 py-1.5">
                <input
                  type="checkbox"
                  checked={todo.done}
                  onChange={(e) => handleToggleTodo(todo, e)}
                  className={`h-4 w-4 shrink-0 rounded border-2 accent-mint-500 ${CATEGORY_COLORS[todo.category]}`}
                />
                <div
                  onClick={() => onEdit(todo)}
                  className="relative flex min-w-0 flex-1 cursor-pointer items-center gap-1 text-left"
                >
                  {todo.important && (
                    <Star size={11} className="shrink-0 text-amber-400" fill="currentColor" />
                  )}
                  <span
                    className={`line-clamp-2 min-w-0 text-sm break-words transition-colors duration-300 ${
                      todo.done ? 'text-slate-300' : 'text-slate-700'
                    }`}
                  >
                    {todo.text}
                  </span>
                  {hasMemo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMemoId(memoOpen ? null : todo.id);
                      }}
                      aria-expanded={memoOpen}
                      aria-label="메모 보기"
                      className="flex shrink-0 items-center gap-0.5 p-0.5"
                    >
                      <StickyNote size={11} className="text-mint-400" />
                      <ChevronDown
                        size={12}
                        className={`text-slate-300 transition-transform duration-200 ${
                          memoOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  )}
                  <span
                    className={`pointer-events-none absolute top-1/2 left-0 h-px w-full origin-left bg-slate-400 transition-transform duration-300 ease-out ${
                      todo.done ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </div>
                {todo.link && (
                  <a
                    href={todo.link}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="shrink-0 text-slate-300 transition hover:text-mint-500"
                    aria-label="관련 링크 열기"
                  >
                    <LinkIcon size={13} />
                  </a>
                )}
                {todo.dueDate && (
                  <span className="flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                    <CalendarClock size={11} />
                    {todo.dueDate.slice(5).replace('-', '/')}
                  </span>
                )}
                <button
                  onClick={() => onEdit(todo)}
                  className="shrink-0 rounded p-1 text-slate-300 transition hover:text-mint-500"
                  aria-label="수정"
                >
                  <Pencil size={13} />
                </button>
                <button
                  onClick={() => setTodos((prev) => prev.filter((t) => t.id !== todo.id))}
                  className="shrink-0 rounded p-1 text-slate-300 transition hover:text-rose-400"
                  aria-label="삭제"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {memoOpen && (
                <p className="mr-2 mb-1.5 ml-9 rounded-lg bg-slate-50 px-3 py-2 text-xs whitespace-pre-wrap text-slate-500">
                  {todo.memo}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <button
        onClick={() => onAdd(tab)}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-mint-300 py-2.5 text-sm font-medium text-mint-600 transition hover:bg-mint-50"
      >
        <Plus size={16} /> 추가
      </button>
    </section>
  );
}
