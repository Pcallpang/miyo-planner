import crypto from 'node:crypto';
import { Router } from 'express';
import { isAdminEmail } from '../lib/admin.js';
import {
  MAX_COMMENT_LEN,
  OFFICIAL_TOOLS,
  MAX_TOOLS_PER_USER,
  validateToolData,
  validateToolSubmission,
} from '../lib/communityTools.js';
import {
  countUserCommunityTools,
  pool,
  createCommunityTool,
  createCommunityToolComment,
  deleteCommunityTool,
  deleteCommunityToolComment,
  deleteCommunityToolCommentAsAdmin,
  getCommunityToolById,
  getCommunityToolData,
  getUserById,
  likeCommunityTool,
  listCommunityToolComments,
  listCommunityTools,
  reviewCommunityTool,
  saveCommunityToolData,
  setCommunityToolInstalled,
  unlikeCommunityTool,
  updateCommunityTool,
} from '../lib/db.js';

const router = Router();

// 운영 서버는 initDb를 실행하지 않는다. 기존 행과 사용자별 설치 상태는 보존한다.
let cleaningReady;
function ensureCleaningTool() {
  const t = OFFICIAL_TOOLS.find(tool => tool.id === 'builtin-cleaning');
  cleaningReady ??= pool.query(
    `INSERT INTO community_tools
      (id, author_user_id, author_name, title, description, category, kind, html_code, status, is_official)
     VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, $8, true)
     ON CONFLICT (id) DO NOTHING`,
    [t.id, t.authorName, t.title, t.description, t.category, t.kind, t.htmlCode, t.status],
  ).catch(error => {
    cleaningReady = undefined;
    throw error;
  });
  return cleaningReady;
}

async function checkAdmin(req) {
  const user = await getUserById(req.userId);
  return { user, isAdmin: isAdminEmail(user?.email) };
}

/** 공개 장터 + 내 도구 + (관리자면 승인 대기) 목록. 무거운 htmlCode는 제외한다. */
router.get('/', async (req, res) => {
  try {
    const { isAdmin } = await checkAdmin(req);
    await ensureCleaningTool();
    const tools = await listCommunityTools(req.userId, isAdmin);
    res.json({ tools, isAdmin });
  } catch (e) {
    console.error('[tools] 목록 조회 실패:', e.message);
    res.status(503).json({ error: '도구함을 불러오지 못했습니다.' });
  }
});

/** 단일 도구 상세 (실행용 htmlCode + 댓글 목록 포함). */
router.get('/:id', async (req, res) => {
  try {
    const { isAdmin } = await checkAdmin(req);
    const tool = await getCommunityToolById(req.params.id, req.userId);
    if (!tool) return res.status(404).json({ error: '도구를 찾을 수 없습니다.' });
    if (tool.status !== 'approved' && !tool.isMine && !isAdmin) {
      return res.status(403).json({ error: '아직 공개되지 않은 도구입니다.' });
    }
    const comments = await listCommunityToolComments(tool.id, req.userId);
    res.json({ tool, comments, isAdmin });
  } catch (e) {
    console.error('[tools] 상세 조회 실패:', e.message);
    res.status(503).json({ error: '도구 정보를 불러오지 못했습니다.' });
  }
});

/** 새 도구 등록 (기본은 '나만 사용' draft, submitForReview=true면 '승인 대기' pending). */
router.post('/', async (req, res) => {
  const parsed = validateToolSubmission(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error, issues: parsed.issues });
  try {
    const { isAdmin } = await checkAdmin(req);
    const currentCount = await countUserCommunityTools(req.userId);
    if (!isAdmin && currentCount >= MAX_TOOLS_PER_USER) {
      return res.status(400).json({ error: `한 계정당 최대 ${MAX_TOOLS_PER_USER}개의 도구만 등록할 수 있습니다.` });
    }
    const submitForReview = Boolean(req.body?.submitForReview);
    const status = submitForReview ? (isAdmin ? 'approved' : 'pending') : 'draft';
    const id = crypto.randomUUID();
    const tool = await createCommunityTool({
      id,
      authorUserId: req.userId,
      ...parsed.value,
      status,
    });
    // 올린 본인 플래너에는 즉시 '나만 쓰기'로 장착해 바로 실행·시험해 볼 수 있게 한다.
    await setCommunityToolInstalled(id, req.userId, true);
    res.json({ tool });
  } catch (e) {
    console.error('[tools] 등록 실패:', e.message);
    res.status(503).json({ error: '도구를 등록하지 못했습니다.' });
  }
});

/** 내가 만든 도구 수정 (HTML이 바뀐 공개 도구는 재승인 대기로 전환 — 관리자는 즉시 공개). */
router.put('/:id', async (req, res) => {
  const parsed = validateToolSubmission(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error, issues: parsed.issues });
  try {
    const { isAdmin } = await checkAdmin(req);
    const existing = await getCommunityToolById(req.params.id, req.userId);
    if (!existing) return res.status(404).json({ error: '도구를 찾을 수 없습니다.' });
    if (existing.kind !== 'html') return res.status(400).json({ error: '기본 연동 도구는 편집할 수 없습니다.' });
    if (!existing.isMine && !isAdmin) return res.status(403).json({ error: '본인이 만든 도구만 수정할 수 있습니다.' });

    const submitForReview = Boolean(req.body?.submitForReview);
    const codeChanged = parsed.value.htmlCode !== existing.htmlCode;
    let nextStatus = existing.status;
    if (submitForReview) {
      nextStatus = isAdmin ? 'approved' : 'pending';
    } else if (existing.status === 'approved' && codeChanged && !isAdmin) {
      nextStatus = 'pending';
    } else if (existing.status === 'rejected') {
      nextStatus = 'draft';
    }

    const tool = await updateCommunityTool(existing.id, {
      ...parsed.value,
      status: nextStatus,
      bumpVersion: codeChanged,
    });
    res.json({ tool });
  } catch (e) {
    console.error('[tools] 수정 실패:', e.message);
    res.status(503).json({ error: '도구를 수정하지 못했습니다.' });
  }
});

/** 도구 삭제 (작성자 본인 또는 관리자, 공식 도구는 삭제 불가). */
router.delete('/:id', async (req, res) => {
  try {
    const { isAdmin } = await checkAdmin(req);
    const existing = await getCommunityToolById(req.params.id, req.userId);
    if (!existing) return res.status(404).json({ error: '도구를 찾을 수 없습니다.' });
    if (existing.isOfficial) return res.status(400).json({ error: '공식 기본 도구는 삭제할 수 없습니다.' });
    if (!existing.isMine && !isAdmin) return res.status(403).json({ error: '본인이 만든 도구만 삭제할 수 있습니다.' });
    await deleteCommunityTool(existing.id);
    res.json({ ok: true });
  } catch (e) {
    console.error('[tools] 삭제 실패:', e.message);
    res.status(503).json({ error: '도구를 삭제하지 못했습니다.' });
  }
});

/** 관리자 승인·보완 안내 처리. */
router.patch('/:id/review', async (req, res) => {
  try {
    const { isAdmin } = await checkAdmin(req);
    if (!isAdmin) return res.status(403).json({ error: '관리자만 승인할 수 있습니다.' });
    const status = req.body?.status;
    if (status !== 'approved' && status !== 'rejected') {
      return res.status(400).json({ error: '올바른 승인 상태가 아닙니다.' });
    }
    const reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim().slice(0, 300) : null;
    const n = await reviewCommunityTool(req.params.id, status, reviewNote);
    if (!n) return res.status(404).json({ error: '도구를 찾을 수 없습니다.' });
    res.json({ ok: true });
  } catch (e) {
    console.error('[tools] 승인 처리 실패:', e.message);
    res.status(503).json({ error: '승인 처리를 완료하지 못했습니다.' });
  }
});

/** 내 플래너에 도구 추가 / 빼기. */
router.post('/:id/install', async (req, res) => {
  try {
    const { isAdmin } = await checkAdmin(req);
    const tool = await getCommunityToolById(req.params.id, req.userId);
    if (!tool) return res.status(404).json({ error: '도구를 찾을 수 없습니다.' });
    if (tool.status !== 'approved' && !tool.isMine && !isAdmin) {
      return res.status(403).json({ error: '아직 공개되지 않은 도구입니다.' });
    }
    await setCommunityToolInstalled(tool.id, req.userId, true);
    res.json({ ok: true });
  } catch (e) {
    console.error('[tools] 추가 실패:', e.message);
    res.status(503).json({ error: '도구를 추가하지 못했습니다.' });
  }
});

router.delete('/:id/install', async (req, res) => {
  try {
    await setCommunityToolInstalled(req.params.id, req.userId, false);
    res.json({ ok: true });
  } catch (e) {
    console.error('[tools] 빼기 실패:', e.message);
    res.status(503).json({ error: '도구를 빼지 못했습니다.' });
  }
});

/** 좋아요 토글. */
router.post('/:id/like', async (req, res) => {
  try {
    const { isAdmin } = await checkAdmin(req);
    const tool = await getCommunityToolById(req.params.id, req.userId);
    if (!tool) return res.status(404).json({ error: '도구를 찾을 수 없습니다.' });
    if (tool.status !== 'approved' && !tool.isMine && !isAdmin) {
      return res.status(403).json({ error: '아직 공개되지 않은 도구입니다.' });
    }
    await likeCommunityTool(tool.id, req.userId);
    res.json({ ok: true });
  } catch (e) {
    console.error('[tools] 좋아요 실패:', e.message);
    res.status(503).json({ error: '좋아요를 반영하지 못했습니다.' });
  }
});

router.delete('/:id/like', async (req, res) => {
  try {
    await unlikeCommunityTool(req.params.id, req.userId);
    res.json({ ok: true });
  } catch (e) {
    console.error('[tools] 좋아요 취소 실패:', e.message);
    res.status(503).json({ error: '좋아요 취소에 실패했습니다.' });
  }
});

/** 응원·후기 댓글 등록 및 삭제. */
router.post('/:id/comments', async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ error: '댓글 내용을 입력해 주세요.' });
  if (text.length > MAX_COMMENT_LEN) {
    return res.status(400).json({ error: `댓글은 ${MAX_COMMENT_LEN}자 이내로 입력해 주세요.` });
  }
  try {
    const { user, isAdmin } = await checkAdmin(req);
    const tool = await getCommunityToolById(req.params.id, req.userId);
    if (!tool) return res.status(404).json({ error: '도구를 찾을 수 없습니다.' });
    if (tool.status !== 'approved' && !tool.isMine && !isAdmin) {
      return res.status(403).json({ error: '공개된 도구에만 댓글을 남길 수 있습니다.' });
    }
    const rawAuthor = typeof req.body?.authorName === 'string' ? req.body.authorName.trim().slice(0, 24) : '';
    const authorName = rawAuthor || user?.name || '선생님';
    const comment = await createCommunityToolComment(tool.id, req.userId, authorName, text);
    res.json({ comment });
  } catch (e) {
    console.error('[tools] 댓글 등록 실패:', e.message);
    res.status(503).json({ error: '댓글을 등록하지 못했습니다.' });
  }
});

router.delete('/:id/comments/:commentId', async (req, res) => {
  try {
    const { isAdmin } = await checkAdmin(req);
    const n = isAdmin
      ? await deleteCommunityToolCommentAsAdmin(req.params.commentId, req.params.id)
      : await deleteCommunityToolComment(req.params.commentId, req.params.id, req.userId);
    if (!n) return res.status(403).json({ error: '본인이 쓴 댓글만 삭제할 수 있습니다.' });
    res.json({ ok: true });
  } catch (e) {
    console.error('[tools] 댓글 삭제 실패:', e.message);
    res.status(503).json({ error: '댓글을 삭제하지 못했습니다.' });
  }
});

/** 도구별·사용자별 클라우드 데이터 읽기/저장 (최대 100KB). */
router.get('/:id/data', async (req, res) => {
  try {
    const data = await getCommunityToolData(req.params.id, req.userId);
    res.json({ data });
  } catch (e) {
    console.error('[tools] 데이터 읽기 실패:', e.message);
    res.status(503).json({ error: '도구 데이터를 불러오지 못했습니다.' });
  }
});

router.put('/:id/data', async (req, res) => {
  const checked = validateToolData(req.body?.data);
  if (!checked.ok) return res.status(400).json({ error: checked.error });
  try {
    const { isAdmin } = await checkAdmin(req);
    const tool = await getCommunityToolById(req.params.id, req.userId);
    if (!tool) return res.status(404).json({ error: '도구를 찾을 수 없습니다.' });
    if (tool.status !== 'approved' && !tool.isMine && !isAdmin) {
      return res.status(403).json({ error: '아직 공개되지 않은 도구입니다.' });
    }
    await saveCommunityToolData(tool.id, req.userId, req.body.data);
    res.json({ ok: true });
  } catch (e) {
    console.error('[tools] 데이터 저장 실패:', e.message);
    res.status(503).json({ error: '도구 데이터를 저장하지 못했습니다.' });
  }
});

export default router;
