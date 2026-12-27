import { useEffect, useMemo, useRef } from 'react';
import { format } from 'date-fns';
import { api } from '../../lib/api';
import { COLOR_THEMES } from '../../lib/colorTheme';
import { buildSandboxedToolHtml } from '../../lib/toolSandbox';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import type { Todo, TodoCategory } from '../../types';

interface Props {
  toolId: string;
  htmlCode: string;
  title: string;
  /** 관리자 미리보기 등 저장을 실제로 쓰지 않는 임시 시험 모드 */
  previewOnly?: boolean;
  className?: string;
}

const VALID_TODO_CATS: TodoCategory[] = ['업무', '교과', '개인'];

/**
 * 단일 HTML 도구를 "투명한 유리방(allow-same-origin 없는 sandbox iframe)"에서 실행하고,
 * window.miyo 메시지(저장·불러오기·컨텍스트 읽기·알림·할 일 추가)를 안전하게 중계한다.
 */
export default function ToolSandboxFrame({ toolId, htmlCode, title, previewOnly = false, className = '' }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { settings, showToast } = useApp();
  const { data, update } = useData();

  const accentColor = COLOR_THEMES[settings.colorTheme]?.['500'] ?? COLOR_THEMES.mint['500'];
  const srcDoc = useMemo(() => buildSandboxedToolHtml(htmlCode, accentColor), [htmlCode, accentColor]);

  // 최신 settings/timetable을 핸들러에서 참조하되, 리스너를 매번 재등록하지 않게 ref에 보관한다.
  const latestRef = useRef({ settings, timetable: data.timetable, previewOnly, toolId, title });
  latestRef.current = { settings, timetable: data.timetable, previewOnly, toolId, title };

  useEffect(() => {
    const onMessage = async (ev: MessageEvent) => {
      const win = iframeRef.current?.contentWindow;
      if (!win || ev.source !== win) return;
      const msg = ev.data;
      if (!msg || !msg.__miyoTool || typeof msg.reqId !== 'string') return;

      const reply = (result?: unknown, error?: string) => {
        try {
          win.postMessage({ __miyoReply: true, reqId: msg.reqId, result, error }, '*');
        } catch {
          /* iframe이 이미 닫힌 경우 무시 */
        }
      };

      const cur = latestRef.current;
      try {
        switch (msg.method) {
          case 'load': {
            if (cur.previewOnly) {
              reply({});
              return;
            }
            const res = await api.getToolData(cur.toolId);
            reply(res.data ?? {});
            return;
          }
          case 'save': {
            if (cur.previewOnly) {
              reply({ ok: true });
              return;
            }
            const payload = msg.payload;
            if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
              reply(undefined, '저장할 데이터는 객체 형태여야 합니다.');
              return;
            }
            await api.saveToolData(cur.toolId, payload as Record<string, unknown>);
            reply({ ok: true });
            return;
          }
          case 'getContext': {
            reply({
              today: format(new Date(), 'yyyy-MM-dd'),
              theme: cur.settings.colorTheme,
              accentColor: COLOR_THEMES[cur.settings.colorTheme]?.['500'] ?? COLOR_THEMES.mint['500'],
              school: cur.settings.school ? { name: cur.settings.school.name, region: cur.settings.school.region } : null,
              periodCount: cur.settings.periodCount,
              periodTimes: cur.settings.periodTimes,
              timetable: cur.timetable,
            });
            return;
          }
          case 'toast': {
            const t = msg.payload?.type;
            const kind = t === 'success' || t === 'error' || t === 'info' ? t : 'info';
            const text = String(msg.payload?.message ?? '').trim().slice(0, 120);
            if (text) showToast(kind, text);
            reply(true);
            return;
          }
          case 'addTodo': {
            const rawText = String(msg.payload?.text ?? '').trim().slice(0, 120);
            if (!rawText) {
              reply(undefined, '할 일 내용이 비어 있습니다.');
              return;
            }
            const rawCat = msg.payload?.category;
            const category: TodoCategory = VALID_TODO_CATS.includes(rawCat) ? rawCat : '업무';
            const rawDue = typeof msg.payload?.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(msg.payload.dueDate)
              ? msg.payload.dueDate
              : undefined;
            if (cur.previewOnly) {
              showToast('info', `[미리보기] 할 일 추가 요청: "${rawText}"`);
              reply(false);
              return;
            }
            const ok = window.confirm(
              `"${cur.title}" 도구가 데일리 To-Do에 할 일을 추가하려고 합니다.\n\n• [${category}] ${rawText}${rawDue ? ` (마감: ${rawDue})` : ''}\n\n추가할까요?`,
            );
            if (!ok) {
              reply(false);
              return;
            }
            const nextTodo: Todo = {
              id: crypto.randomUUID(),
              text: rawText,
              category,
              done: false,
              dueDate: rawDue,
              createdAt: new Date().toISOString(),
            };
            update((prev) => ({ todos: [nextTodo, ...prev.todos] }));
            reply(true);
            return;
          }
          default:
            reply(undefined, '지원하지 않는 기능입니다.');
        }
      } catch (e) {
        reply(undefined, e instanceof Error ? e.message : '요청 처리 중 오류가 발생했습니다.');
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [showToast, update]);

  return (
    <iframe
      ref={iframeRef}
      title={title}
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-forms allow-downloads allow-modals"
      className={`w-full rounded-2xl border border-slate-200 bg-white ${className}`}
    />
  );
}
