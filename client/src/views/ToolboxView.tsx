import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Armchair,
  Award,
  Blocks,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Heart,
  HelpCircle,
  MessageSquare,
  Minus,
  Pencil,
  Play,
  Plus,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import SlidePanel from '../components/SlidePanel';
import ToolSandboxFrame from '../components/tools/ToolSandboxFrame';
import ToolboxCreateGuide from '../components/tools/ToolboxCreateGuide';
import { TOOLBOX_CREATE_GUIDE_STORAGE_KEY } from '../components/tools/toolboxCreateGuideSteps';
import EmptyMiyo from '../components/EmptyMiyo';
import { api, ApiError } from '../lib/api';
import { useLocalStorage } from '../lib/storage';
import { TOOL_AI_PROMPT } from '../lib/toolSandbox';
import { useApp } from '../context/AppContext';
import type {
  CommunityTool,
  CommunityToolComment,
  CommunityToolDetail,
  ToolCategory,
  ToolStatus,
} from '../types';

const CATEGORIES: ('전체' | ToolCategory)[] = ['전체', '수업', '담임', '행정', '생활'];
const SUBMIT_CATEGORIES: ToolCategory[] = ['수업', '담임', '행정', '생활'];

type TabId = 'browse' | 'create' | 'mine' | 'admin';
type SortId = 'installs' | 'likes' | 'newest';

const STATUS_BADGE: Record<ToolStatus, { label: string; cls: string }> = {
  draft: { label: '나만 사용 중', cls: 'bg-slate-100 text-slate-600' },
  pending: { label: '승인 대기', cls: 'bg-amber-50 text-amber-700' },
  approved: { label: '장터 공개됨', cls: 'bg-mint-50 text-mint-700' },
  rejected: { label: '보완 필요', cls: 'bg-rose-50 text-rose-600' },
};

interface Props {
  tools: CommunityTool[];
  isAdmin: boolean;
  pendingCount: number;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToggleInstall: (tool: CommunityTool) => Promise<void>;
  onToggleLike: (tool: CommunityTool) => Promise<void>;
  onOpenTool: (tool: CommunityTool) => void;
}

/** "함께 만드는 도구함" — 선생님들이 AI로 만든 미니도구를 올리고, 골라 담고, 응원하는 공간. */
export default function ToolboxView({
  tools,
  isAdmin,
  pendingCount,
  loading,
  onRefresh,
  onToggleInstall,
  onToggleLike,
  onOpenTool,
}: Props) {
  const { showToast } = useApp();
  const [tab, setTab] = useState<TabId>('browse');
  const [category, setCategory] = useState<'전체' | ToolCategory>('전체');
  const [sort, setSort] = useState<SortId>('installs');
  const [query, setQuery] = useState('');

  // 상세 슬라이드 패널 상태
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CommunityToolDetail | null>(null);
  const [comments, setComments] = useState<CommunityToolComment[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [previewInDetail, setPreviewInDetail] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentAuthor, setCommentAuthor] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [reviewNote, setReviewNote] = useState('');

  // 도구 만들기/수정 폼 상태
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [formCategory, setFormCategory] = useState<ToolCategory>('수업');
  const [htmlCode, setHtmlCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formIssues, setFormIssues] = useState<string[]>([]);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [seenCreateGuide, setSeenCreateGuide] = useLocalStorage(TOOLBOX_CREATE_GUIDE_STORAGE_KEY, '');
  const [manualCreateGuideOpen, setManualCreateGuideOpen] = useState(false);

  const showCreateGuide =
    tab === 'create' && !editingId && (manualCreateGuideOpen || seenCreateGuide !== '1');

  function closeCreateGuide() {
    setSeenCreateGuide('1');
    setManualCreateGuideOpen(false);
  }

  // 상세 조회
  useEffect(() => {
    if (!detailId) {
      setDetail(null);
      setComments([]);
      setShowCode(false);
      setPreviewInDetail(false);
      setReviewNote('');
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    api
      .getTool(detailId)
      .then((res) => {
        if (!cancelled) {
          setDetail(res.tool);
          setComments(res.comments);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          showToast('error', e instanceof ApiError ? e.message : '도구 상세 정보를 불러오지 못했습니다.');
          setDetailId(null);
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detailId, showToast]);

  const browseTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools
      .filter((t) => t.status === 'approved')
      .filter((t) => category === '전체' || t.category === category)
      .filter(
        (t) =>
          !q ||
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.authorName.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        if (sort === 'likes') return b.likeCount - a.likeCount || b.installCount - a.installCount;
        if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
        return Number(b.isOfficial) - Number(a.isOfficial) || b.installCount - a.installCount || b.likeCount - a.likeCount;
      });
  }, [tools, category, sort, query]);

  const myTools = useMemo(() => tools.filter((t) => t.isMine), [tools]);
  const pendingTools = useMemo(() => tools.filter((t) => t.status === 'pending'), [tools]);

  const myImpact = useMemo(
    () => ({
      count: myTools.length,
      installs: myTools.reduce((s, t) => s + t.installCount, 0),
      likes: myTools.reduce((s, t) => s + t.likeCount, 0),
    }),
    [myTools],
  );

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setAuthorName('');
    setFormCategory('수업');
    setHtmlCode('');
    setFormIssues([]);
  }

  async function startEdit(tool: CommunityTool) {
    try {
      const res = await api.getTool(tool.id);
      setEditingId(res.tool.id);
      setTitle(res.tool.title);
      setDescription(res.tool.description);
      setAuthorName(res.tool.authorName);
      setFormCategory(res.tool.category);
      setHtmlCode(res.tool.htmlCode);
      setFormIssues([]);
      setDetailId(null);
      setTab('create');
    } catch (e) {
      showToast('error', e instanceof ApiError ? e.message : '수정할 도구를 불러오지 못했습니다.');
    }
  }

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      showToast('error', '파일 크기는 500KB 이하만 올릴 수 있습니다.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setHtmlCode(reader.result);
        setFormIssues([]);
        if (!title.trim()) {
          setTitle(file.name.replace(/\.html?$/i, '').slice(0, 40));
        }
        showToast('success', `${file.name} 파일을 불러왔습니다.`);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  async function copyAiPrompt() {
    try {
      await navigator.clipboard.writeText(TOOL_AI_PROMPT);
      setCopiedPrompt(true);
      showToast('success', 'AI 주문서를 복사했습니다. 챗GPT·클로드에 바로 붙여넣어 보세요!');
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      showToast('error', '클립보드 복사에 실패했습니다.');
    }
  }

  async function submitTool(submitForReview: boolean) {
    setFormIssues([]);
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        authorName: authorName.trim(),
        category: formCategory,
        htmlCode,
        submitForReview,
      };
      if (editingId) {
        await api.updateTool(editingId, payload);
        showToast(
          'success',
          submitForReview ? '수정본을 저장하고 장터 공개를 요청했습니다.' : '도구를 수정했습니다.',
        );
      } else {
        await api.createTool(payload);
        showToast(
          'success',
          submitForReview
            ? '내 도구함에 바로 장착되었고, 장터 공개 승인도 신청했습니다.'
            : '내 도구함에 바로 장착되었습니다. 왼쪽 메뉴에서 지금 바로 써 보세요!',
        );
      }
      resetForm();
      await onRefresh();
      setTab('mine');
    } catch (e) {
      if (e instanceof ApiError) {
        showToast('error', e.message);
        setFormIssues([e.message]);
      } else {
        showToast('error', '도구 저장에 실패했습니다.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteTool(tool: CommunityTool) {
    if (!window.confirm(`"${tool.title}" 도구를 삭제할까요?\n이 도구의 좋아요·댓글도 함께 지워집니다.`)) return;
    try {
      await api.deleteTool(tool.id);
      if (detailId === tool.id) setDetailId(null);
      await onRefresh();
      showToast('info', '도구를 삭제했습니다.');
    } catch (e) {
      showToast('error', e instanceof ApiError ? e.message : '삭제하지 못했습니다.');
    }
  }

  async function handleReview(toolId: string, status: 'approved' | 'rejected') {
    if (status === 'rejected' && !reviewNote.trim()) {
      showToast('error', '보완이 필요한 이유를 한 줄 적어 주세요.');
      return;
    }
    try {
      await api.reviewTool(toolId, status, status === 'rejected' ? reviewNote.trim() : undefined);
      showToast('success', status === 'approved' ? '장터에 공개 승인했습니다.' : '보완 안내를 보냈습니다.');
      setDetailId(null);
      await onRefresh();
    } catch (e) {
      showToast('error', e instanceof ApiError ? e.message : '승인 처리를 완료하지 못했습니다.');
    }
  }

  async function submitComment(e: FormEvent) {
    e.preventDefault();
    if (!detail || !commentDraft.trim() || postingComment) return;
    setPostingComment(true);
    try {
      const res = await api.createToolComment(detail.id, commentDraft.trim(), commentAuthor.trim() || undefined);
      setComments((prev) => [res.comment, ...prev]);
      setDetail((prev) => (prev ? { ...prev, commentCount: prev.commentCount + 1 } : prev));
      setCommentDraft('');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : '댓글을 등록하지 못했습니다.');
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!detail) return;
    try {
      await api.deleteToolComment(detail.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setDetail((prev) => (prev ? { ...prev, commentCount: Math.max(0, prev.commentCount - 1) } : prev));
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : '댓글을 삭제하지 못했습니다.');
    }
  }

  function renderCard(tool: CommunityTool, showStatus = false) {
    const isSeating = tool.kind === 'builtin-seating';
    const isProcurement = tool.kind === 'builtin-procurement';
    const badge = STATUS_BADGE[tool.status];
    return (
      <div
        key={tool.id}
        className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100 transition hover:ring-mint-200"
      >
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {tool.category}
            </span>
            {tool.isOfficial && (
              <span className="inline-flex items-center gap-1 rounded-full bg-mint-50 px-2.5 py-0.5 text-[11px] font-semibold text-mint-700">
                <Award size={11} /> 공식 도구
              </span>
            )}
            {showStatus && (
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>{badge.label}</span>
            )}
            <span className="ml-auto text-xs font-medium text-slate-400">by {tool.authorName}</span>
          </div>

          <button
            type="button"
            onClick={() => setDetailId(tool.id)}
            className="text-left text-base font-bold text-slate-800 hover:text-mint-600 hover:underline"
          >
            {isSeating && <Armchair size={15} className="mr-1.5 inline -translate-y-0.5 text-mint-500" />}
            {isProcurement && <FileSpreadsheet size={15} className="mr-1.5 inline -translate-y-0.5 text-mint-500" />}
            {tool.title}
          </button>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{tool.description}</p>

          {showStatus && tool.status === 'rejected' && tool.reviewNote && (
            <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">
              보완 안내: {tool.reviewNote}
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <Users size={13} className="text-mint-500" /> {tool.installCount}명 사용
            </span>
            <button
              type="button"
              onClick={() => void onToggleLike(tool)}
              className={`inline-flex items-center gap-1 font-medium transition ${
                tool.liked ? 'text-rose-500' : 'hover:text-rose-400'
              }`}
              aria-label={tool.liked ? '좋아요 취소' : '좋아요'}
            >
              <Heart size={13} fill={tool.liked ? 'currentColor' : 'none'} />
              {tool.likeCount}
            </button>
            <button
              type="button"
              onClick={() => setDetailId(tool.id)}
              className="inline-flex items-center gap-1 hover:text-mint-600"
            >
              <MessageSquare size={13} /> {tool.commentCount}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {tool.installed ? (
              <button
                type="button"
                onClick={() => void onToggleInstall(tool)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              >
                <Minus size={13} /> 내 플래너에서 빼기
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onToggleInstall(tool)}
                className="inline-flex items-center gap-1 rounded-xl border border-mint-300 bg-mint-50 px-3 py-1.5 text-xs font-semibold text-mint-700 transition hover:bg-mint-100"
              >
                <Plus size={13} /> 내 플래너에 추가
              </button>
            )}
            <button
              type="button"
              onClick={() => setDetailId(tool.id)}
              className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50"
            >
              상세
            </button>
          </div>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-mint-400 focus:ring-2 focus:ring-mint-100';

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <Blocks size={19} className="text-mint-500" />
            함께 만드는 도구함
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            선생님들이 AI로 직접 만든 도구를 골라 내 플래너에 꽂아 쓰고, 나만의 도구도 올려 나눠 보세요.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setTab('create');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-mint-600"
        >
          <Sparkles size={15} /> 내 도구 만들기 · 올리기
        </button>
      </div>

      {/* 보안 및 개인정보 안내 */}
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-mint-100 bg-mint-50/50 px-3.5 py-2.5 text-xs text-slate-600">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-mint-600" />
        <p>
          모든 도구는 구글 계정·API 키와 분리된 안전 상자에서 실행돼요. 다만 학생 주민번호·연락처 같은 민감한 개인정보는 도구 안에 입력하지 말아 주세요.
        </p>
      </div>

      {/* 상단 탭 */}
      <div className="mb-5 flex flex-wrap gap-1.5 rounded-2xl bg-slate-100/80 p-1.5">
        {[
          { id: 'browse' as const, label: `둘러보기 (${browseTools.length})` },
          { id: 'create' as const, label: editingId ? '도구 수정하기' : 'AI로 만들기 & 올리기' },
          { id: 'mine' as const, label: `내가 만든 도구 (${myTools.length})` },
          ...(isAdmin ? [{ id: 'admin' as const, label: `승인 대기함 (${pendingCount})` }] : []),
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === t.id ? 'bg-white text-mint-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 탭 1: 둘러보기 */}
      {tab === 'browse' && (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    category === c
                      ? 'bg-mint-500 text-white'
                      : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="도구·제작자 검색"
                  className="w-44 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-mint-400"
                />
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortId)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 outline-none focus:border-mint-400"
              >
                <option value="installs">사용 많은 순</option>
                <option value="likes">좋아요 순</option>
                <option value="newest">최신 순</option>
              </select>
            </div>
          </div>

          {!loading && browseTools.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 shadow-sm ring-1 ring-slate-100">
              <EmptyMiyo message="조건에 맞는 도구가 아직 없습니다. 첫 도구를 올려 보세요!" size={88} src="/nep-miyo.png" />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">{browseTools.map((t) => renderCard(t))}</div>
          )}
        </div>
      )}

      {/* 탭 2: AI로 만들기 & 올리기 */}
      {tab === 'create' && (
        <div className="space-y-5">
          <section id="toolbox-create-prompt" className="rounded-2xl bg-mint-50/70 p-5 ring-1 ring-mint-200/70">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-mint-800">
                  <Sparkles size={16} /> 코딩 없이 AI로 5분 만에 미요플래너 도구 만들기
                </h3>
                <ol className="mt-2 space-y-1 text-xs leading-relaxed text-mint-900/80">
                  <li>1. 아래 <strong>AI 주문서 복사</strong> 버튼을 눌러 챗GPT·클로드·제미나이에 붙여넣으세요.</li>
                  <li>2. 맨 아래에 만들고 싶은 도구(예: 수행평가 체크표, 학급 상담일지)를 적어 HTML 파일 1개를 받으세요.</li>
                  <li>3. 받은 파일을 아래에 올리면 <strong>내 플래너에 바로 장착</strong>되고, 원하면 장터 공개도 신청할 수 있어요!</li>
                </ol>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setManualCreateGuideOpen(true)}
                  className="inline-flex items-center gap-1 rounded-xl border border-mint-300 bg-white px-3 py-2.5 text-xs font-semibold text-mint-700 transition hover:bg-mint-50"
                >
                  <HelpCircle size={14} /> 만드는 법 다시 보기
                </button>
                <button
                  type="button"
                  onClick={() => void copyAiPrompt()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-mint-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-mint-700"
                >
                  {copiedPrompt ? <Check size={14} /> : <Copy size={14} />}
                  {copiedPrompt ? '주문서 복사됨!' : 'AI 주문서 복사'}
                </button>
              </div>
            </div>
          </section>

          <section id="toolbox-create-form" className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800">
                {editingId ? '내가 만든 도구 수정' : '새 도구 올리기'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-medium text-slate-400 hover:text-slate-600"
                >
                  수정 취소
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">도구 이름 (최대 40자)</label>
                <input
                  type="text"
                  maxLength={40}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="예: 반별 수행평가 체크표"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">제작자 이름 또는 닉네임 (최대 30자)</label>
                <input
                  type="text"
                  maxLength={30}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="예: 청북고 물리쌤"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">한 줄 설명 (최대 160자)</label>
                <input
                  type="text"
                  maxLength={160}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="다른 선생님이 어떤 도구인지 한눈에 알 수 있게 적어 주세요."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">분류</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as ToolCategory)}
                  className={inputCls}
                >
                  {SUBMIT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">단일 HTML 파일 올리기 또는 코드 붙여넣기 (500KB 이하)</label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-mint-300 bg-mint-50 px-3 py-1 text-xs font-semibold text-mint-700 hover:bg-mint-100">
                  <Upload size={13} /> HTML 파일 불러오기
                  <input type="file" accept=".html,.htm,text/html" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
              <textarea
                rows={8}
                value={htmlCode}
                onChange={(e) => {
                  setHtmlCode(e.target.value);
                  setFormIssues([]);
                }}
                placeholder="<!doctype html> ... 단일 HTML 코드를 붙여넣거나 위 버튼으로 파일을 불러오세요."
                className={`${inputCls} font-mono text-xs`}
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck size={13} className="text-mint-500" />
                외부 링크나 네트워크 통신 코드는 자동 점검에서 차단되며, 도구는 격리된 안전 창에서만 실행됩니다.
              </p>
            </div>

            {formIssues.length > 0 && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                <p className="flex items-center gap-1.5 font-bold">
                  <ShieldAlert size={14} /> 안전 점검에서 아래 내용을 확인해 주세요
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  {formIssues.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}

            <div id="toolbox-create-actions" className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitTool(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
              >
                나만 먼저 쓰기 (임시저장)
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitTool(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-mint-600 disabled:opacity-40"
              >
                <Send size={14} /> 저장하고 장터 공개 신청
              </button>
            </div>
          </section>

          {showCreateGuide && (
            <ToolboxCreateGuide
              copiedPrompt={copiedPrompt}
              onCopyPrompt={copyAiPrompt}
              onClose={closeCreateGuide}
            />
          )}
        </div>
      )}

      {/* 탭 3: 내가 만든 도구 */}
      {tab === 'mine' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-mint-50 to-sky-50 px-5 py-4 ring-1 ring-mint-100">
            <div>
              <p className="text-xs font-semibold text-mint-700">나의 도구함 기여 현황</p>
              <p className="mt-0.5 text-base font-bold text-slate-800">
                내가 만든 도구 {myImpact.count}개 · 총 <span className="text-mint-600">{myImpact.installs}명</span>이 사용 중 · 좋아요 {myImpact.likes}개
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setTab('create');
              }}
              className="rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-mint-700 shadow-sm ring-1 ring-mint-200 hover:bg-mint-50"
            >
              + 새 도구 올리기
            </button>
          </div>

          {myTools.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 shadow-sm ring-1 ring-slate-100">
              <EmptyMiyo message="아직 직접 올린 도구가 없어요. AI 주문서로 첫 도구를 만들어 보세요!" size={88} src="/nep-miyo.png" />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {myTools.map((tool) => (
                <div key={tool.id} className="space-y-1.5">
                  {renderCard(tool, true)}
                  {tool.kind === 'html' && (
                    <div className="flex justify-end gap-2 px-1">
                      <button
                        type="button"
                        onClick={() => void startEdit(tool)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-mint-600"
                      >
                        <Pencil size={12} /> 수정·업데이트
                      </button>
                      {!tool.isOfficial && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteTool(tool)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 size={12} /> 삭제
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 탭 4: 관리자 승인 대기함 */}
      {tab === 'admin' && isAdmin && (
        <div>
          {pendingTools.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
              승인 대기 중인 도구가 없습니다.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {pendingTools.map((tool) => (
                <div
                  key={tool.id}
                  className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-amber-200"
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-700">
                      승인 대기 · {tool.category}
                    </span>
                    <span className="text-slate-400">by {tool.authorName}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-800">{tool.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">{tool.description}</p>
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setDetailId(tool.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2 text-xs font-semibold text-white hover:bg-mint-600"
                    >
                      <Eye size={14} /> 안전 창에서 열어 보고 승인하기
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 도구 상세 · 미리보기 · 댓글 슬라이드 패널 */}
      {detailId && (
        <SlidePanel title={detail?.title ?? '도구 상세'} onClose={() => setDetailId(null)}>
          {() =>
            detailLoading || !detail ? (
              <p className="py-8 text-center text-sm text-slate-400">불러오는 중입니다…</p>
            ) : (
              <div className="space-y-5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      {detail.category}
                    </span>
                    {detail.isOfficial && (
                      <span className="rounded-full bg-mint-50 px-2.5 py-0.5 text-xs font-semibold text-mint-700">
                        공식 도구
                      </span>
                    )}
                    <span className="text-xs text-slate-400">
                      by <strong className="text-slate-600">{detail.authorName}</strong> · v{detail.version}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{detail.description}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {detail.installed ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const target = detail;
                            setDetailId(null);
                            onOpenTool(target);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2 text-xs font-semibold text-white hover:bg-mint-600"
                        >
                          {detail.kind === 'builtin-seating' ? <ExternalLink size={13} /> : <Play size={13} />}
                          바로 열기
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onToggleInstall(detail);
                            setDetail((p) =>
                              p ? { ...p, installed: false, installCount: Math.max(0, p.installCount - 1) } : p,
                            );
                          }}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-500 hover:border-rose-200 hover:text-rose-500"
                        >
                          내 플래너에서 빼기
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await onToggleInstall(detail);
                          setDetail((p) => (p ? { ...p, installed: true, installCount: p.installCount + 1 } : p));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-mint-500 px-4 py-2 text-xs font-semibold text-white hover:bg-mint-600"
                      >
                        <Plus size={14} /> 내 플래너에 추가
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        const next = !detail.liked;
                        setDetail((p) =>
                          p ? { ...p, liked: next, likeCount: Math.max(0, p.likeCount + (next ? 1 : -1)) } : p,
                        );
                        await onToggleLike(detail);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                        detail.liked
                          ? 'border-rose-200 bg-rose-50 text-rose-500'
                          : 'border-slate-200 text-slate-500 hover:text-rose-500'
                      }`}
                    >
                      <Heart size={13} fill={detail.liked ? 'currentColor' : 'none'} />
                      좋아요 {detail.likeCount}
                    </button>

                    <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                      <Users size={13} className="text-mint-500" /> {detail.installCount}명 사용 중
                    </span>
                  </div>
                </div>

                {/* HTML 도구 미리보기 & 코드 참고 */}
                {detail.kind === 'html' && (
                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewInDetail((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <Eye size={13} /> {previewInDetail ? '미리보기 닫기' : '안전 창에서 시험 실행'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCode((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <Code2 size={13} /> {showCode ? '코드 접기' : '예시 코드 보기'}
                      </button>
                    </div>

                    {previewInDetail && (
                      <ToolSandboxFrame
                        toolId={detail.id}
                        htmlCode={detail.htmlCode}
                        title={`${detail.title} 미리보기`}
                        previewOnly
                        className="h-96"
                      />
                    )}

                    {showCode && (
                      <pre className="max-h-72 overflow-auto rounded-xl bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">
                        <code>{detail.htmlCode}</code>
                      </pre>
                    )}
                  </div>
                )}

                {/* 관리자 승인 영역 */}
                {isAdmin && detail.status === 'pending' && (
                  <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-xs font-bold text-amber-800">관리자 승인 검토</p>
                    <input
                      type="text"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="보완이 필요할 때 안내할 한 줄 (승인 시 비워 두세요)"
                      className={inputCls}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReview(detail.id, 'approved')}
                        className="flex-1 rounded-xl bg-mint-600 py-2 text-xs font-semibold text-white hover:bg-mint-700"
                      >
                        장터에 공개 승인
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReview(detail.id, 'rejected')}
                        className="flex-1 rounded-xl border border-rose-300 bg-white py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        보완 안내(반려)
                      </button>
                    </div>
                  </div>
                )}

                {/* 응원 · 후기 댓글 */}
                <div className="border-t border-slate-100 pt-4">
                  <h4 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-700">
                    <MessageSquare size={15} className="text-mint-500" />
                    응원 · 후기 댓글 ({comments.length})
                  </h4>

                  <form onSubmit={(e) => void submitComment(e)} className="mb-4 space-y-2">
                    <input
                      type="text"
                      maxLength={24}
                      value={commentAuthor}
                      onChange={(e) => setCommentAuthor(e.target.value)}
                      placeholder="표시할 이름(선택, 비우면 구글 계정 이름 사용)"
                      className={`${inputCls} text-xs`}
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={300}
                        value={commentDraft}
                        onChange={(e) => setCommentDraft(e.target.value)}
                        placeholder="응원 메시지나 사용 후기, 개선 아이디어를 남겨 주세요"
                        className={`${inputCls} text-xs`}
                      />
                      <button
                        type="submit"
                        disabled={!commentDraft.trim() || postingComment}
                        className="shrink-0 rounded-xl bg-mint-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-mint-600 disabled:opacity-40"
                      >
                        등록
                      </button>
                    </div>
                  </form>

                  {comments.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 py-5 text-center text-xs text-slate-400">
                      아직 댓글이 없어요. 제작자 선생님께 첫 응원을 남겨 보세요!
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {comments.map((c) => (
                        <li key={c.id} className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-700">{c.authorName}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-slate-400">{c.createdAt.slice(0, 10)}</span>
                              {(c.isMine || isAdmin) && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteComment(c.id)}
                                  className="text-slate-300 hover:text-rose-500"
                                  aria-label="댓글 삭제"
                                >
                                  <X size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">{c.text}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )
          }
        </SlidePanel>
      )}
    </div>
  );
}
