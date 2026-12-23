import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { DEFAULT_INSTALLED_TOOL_IDS, OFFICIAL_TOOLS } from './communityTools.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false },
  // 서버리스에서는 함수 인스턴스가 여럿 뜨고 각자 풀을 갖는다. 인스턴스당 1개로
  // 묶어야 Supabase 커넥션 한도를 넘기지 않는다. DATABASE_URL은 Transaction
  // pooler(6543)를 쓴다 — node-pg는 prepared statement를 기본으로 쓰지 않아 호환된다.
  max: 1,
});

export async function initDb() {
  const schema = fs.readFileSync(path.resolve(__dirname, '../db/schema.sql'), 'utf-8');
  await pool.query(schema);
  // 사용자별 Gemini API 키 저장용 컬럼(암호화). 기존 테이블에도 안전하게 추가.
  await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS gemini_key_enc text');
  // 기능 요청 완료 표시(관리자 전용). 기존 테이블에도 안전하게 추가.
  await pool.query('ALTER TABLE feature_requests ADD COLUMN IF NOT EXISTS completed boolean NOT NULL DEFAULT false');
  await seedOfficialTools();
}

export async function upsertUser({ googleSub, email, name }) {
  const { rows } = await pool.query(
    `WITH signed_in AS (
     INSERT INTO users (google_sub, email, name) VALUES ($1,$2,$3)
     ON CONFLICT (google_sub) DO UPDATE SET email=EXCLUDED.email, name=EXCLUDED.name
     RETURNING id, email, name, (xmax = 0) AS is_new
     ), initialized AS (
       INSERT INTO app_state (user_id, state)
       SELECT id, '{"onboarding":{"autoShow":true,"step":0,"started":false,"completed":false,"checked":[]}}'::jsonb
       FROM signed_in WHERE is_new
       ON CONFLICT (user_id) DO NOTHING
     ) SELECT id, email, name FROM signed_in`,
    [googleSub, email, name],
  );
  return rows[0];
}

export async function saveUserTokens(userId, encTokens, calendarId) {
  await pool.query(
    `INSERT INTO google_tokens (user_id, enc_tokens, calendar_id, updated_at)
     VALUES ($1,$2,COALESCE($3,'primary'),now())
     ON CONFLICT (user_id) DO UPDATE SET enc_tokens=EXCLUDED.enc_tokens,
       calendar_id=COALESCE($3, google_tokens.calendar_id), updated_at=now()`,
    [userId, encTokens, calendarId ?? null],
  );
}

export async function getUserTokens(userId) {
  const { rows } = await pool.query(
    'SELECT enc_tokens, calendar_id FROM google_tokens WHERE user_id=$1', [userId]);
  return rows[0] ? { encTokens: rows[0].enc_tokens, calendarId: rows[0].calendar_id } : null;
}

export async function deleteUserTokens(userId) {
  await pool.query('DELETE FROM google_tokens WHERE user_id=$1', [userId]);
}

export async function getUserById(userId) {
  const { rows } = await pool.query('SELECT id, email, name FROM users WHERE id=$1', [userId]);
  return rows[0] || null;
}

export async function saveUserGeminiKey(userId, encKey) {
  await pool.query('UPDATE users SET gemini_key_enc=$2 WHERE id=$1', [userId, encKey]);
}

export async function getUserGeminiKeyEnc(userId) {
  const { rows } = await pool.query('SELECT gemini_key_enc FROM users WHERE id=$1', [userId]);
  return rows[0]?.gemini_key_enc || null;
}

export async function deleteUserGeminiKey(userId) {
  await pool.query('UPDATE users SET gemini_key_enc=NULL WHERE id=$1', [userId]);
}

export async function getAppState(userId) {
  const { rows } = await pool.query('SELECT state FROM app_state WHERE user_id=$1', [userId]);
  return rows[0] ? rows[0].state : null;
}

export async function saveAppState(userId, state) {
  await pool.query(
    `INSERT INTO app_state (user_id, state, updated_at) VALUES ($1,$2,now())
     ON CONFLICT (user_id) DO UPDATE SET state=EXCLUDED.state, updated_at=now()`,
    [userId, state],
  );
}

/** 모든 사용자가 함께 보는 기능 요청 게시판 — 투표수 내림차순(동률은 오래된 순). */
export async function listFeatureRequests(userId) {
  const { rows } = await pool.query(
    `SELECT fr.id, fr.text,
            fr.created_at AS "createdAt",
            fr.completed,
            COUNT(v.user_id)::int AS votes,
            COALESCE(BOOL_OR(v.user_id = $1), false) AS voted,
            (fr.user_id = $1) AS "isMine"
       FROM feature_requests fr
       LEFT JOIN feature_request_votes v ON v.request_id = fr.id
      GROUP BY fr.id
      ORDER BY votes DESC, fr.created_at ASC`,
    [userId],
  );
  return rows;
}

export async function createFeatureRequest(userId, text) {
  const { rows } = await pool.query(
    `INSERT INTO feature_requests (user_id, text) VALUES ($1,$2)
     RETURNING id, text, created_at AS "createdAt", completed`,
    [userId, text],
  );
  return rows[0];
}

/** 작성자 본인일 때만 삭제한다. 삭제된 행 수(0이면 권한 없음/이미 삭제됨). */
export async function deleteFeatureRequest(id, userId) {
  const { rowCount } = await pool.query(
    'DELETE FROM feature_requests WHERE id=$1 AND user_id=$2', [id, userId],
  );
  return rowCount;
}

/** 관리자 전용 — 작성자와 무관하게 삭제한다. */
export async function deleteFeatureRequestAsAdmin(id) {
  const { rowCount } = await pool.query('DELETE FROM feature_requests WHERE id=$1', [id]);
  return rowCount;
}

/** 관리자 전용 — 완료 표시를 켜고/끈다. */
export async function setFeatureRequestCompleted(id, completed) {
  const { rowCount } = await pool.query(
    'UPDATE feature_requests SET completed=$2 WHERE id=$1', [id, completed],
  );
  return rowCount;
}

export async function voteFeatureRequest(requestId, userId) {
  await pool.query(
    `INSERT INTO feature_request_votes (request_id, user_id) VALUES ($1,$2)
     ON CONFLICT (request_id, user_id) DO NOTHING`,
    [requestId, userId],
  );
}

export async function unvoteFeatureRequest(requestId, userId) {
  await pool.query(
    'DELETE FROM feature_request_votes WHERE request_id=$1 AND user_id=$2',
    [requestId, userId],
  );
}

/** 신규 브리티 쪽지를 저장한다. 이미 있던 쪽지(동일 dedupHash)면 null을 반환한다. */
export async function insertMessengerAlert(userId, { source = 'brity', dedupHash, sender, receivedAt, bodyExcerpt, events, todos }) {
  const { rows } = await pool.query(
    `INSERT INTO messenger_alerts (user_id, source, dedup_hash, sender, received_at, body_excerpt, events, todos)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (user_id, dedup_hash) DO NOTHING
     RETURNING id, source, sender, received_at AS "receivedAt", body_excerpt AS "bodyExcerpt", events, todos,
               created_at AS "createdAt"`,
    [userId, source, dedupHash, sender ?? null, receivedAt ?? null, bodyExcerpt, JSON.stringify(events), JSON.stringify(todos)],
  );
  return rows[0] || null;
}

export async function listMessengerAlerts(userId) {
  const { rows } = await pool.query(
    `SELECT id, source, sender, received_at AS "receivedAt", body_excerpt AS "bodyExcerpt", events, todos,
            created_at AS "createdAt"
       FROM messenger_alerts
      WHERE user_id=$1
      ORDER BY created_at DESC`,
    [userId],
  );
  return rows;
}

/** 이미 저장된 동일 쪽지인지 저비용으로 확인한다 (Gemini 호출 전에 먼저 쓴다). */
export async function messengerAlertExists(userId, dedupHash) {
  const { rows } = await pool.query(
    'SELECT 1 FROM messenger_alerts WHERE user_id=$1 AND dedup_hash=$2 LIMIT 1',
    [userId, dedupHash],
  );
  return rows.length > 0;
}

/** 본인 소유 카드만 지운다. 삭제된 행 수(0이면 이미 없었거나 권한 없음). */
export async function deleteMessengerAlert(id, userId) {
  const { rowCount } = await pool.query(
    'DELETE FROM messenger_alerts WHERE id=$1 AND user_id=$2', [id, userId],
  );
  return rowCount;
}

/** 공식 기본 도구(스마트 자리배치, 품의서 작성)를 멱등하게 등록·갱신한다. */
export async function seedOfficialTools() {
  for (const t of OFFICIAL_TOOLS) {
    await pool.query(
      `INSERT INTO community_tools
         (id, author_user_id, author_name, title, description, category, kind, html_code, status, is_official)
       VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, $8, true)
       ON CONFLICT (id) DO UPDATE
         SET author_name = EXCLUDED.author_name,
             title = EXCLUDED.title,
             description = EXCLUDED.description,
             category = EXCLUDED.category,
             kind = EXCLUDED.kind,
             html_code = EXCLUDED.html_code,
             status = 'approved',
             is_official = true,
             updated_at = now()`,
      [t.id, t.authorName, t.title, t.description, t.category, t.kind, t.htmlCode, t.status],
    );
  }
}

// ── 함께 만드는 도구함 (커뮤니티 미니도구) ──────────────────────────

/**
 * 도구함 목록 조회. 기존 사용자도 스마트 자리배치·품의서 작성이 갑자기 사라지지 않도록
 * 첫 조회 시 기본 장착 행(installed=true)을 한 번만 넣는다(빼기하면 installed=false 유지).
 */
export async function listCommunityTools(userId, isAdmin) {
  await pool.query(
    `INSERT INTO community_tool_installs (tool_id, user_id, installed)
     SELECT id, $1, true FROM community_tools WHERE id = ANY($2::text[])
     ON CONFLICT (tool_id, user_id) DO NOTHING`,
    [userId, DEFAULT_INSTALLED_TOOL_IDS],
  );
  const whereClause = isAdmin
    ? `t.status IN ('approved', 'pending') OR t.author_user_id = $1`
    : `t.status = 'approved' OR t.author_user_id = $1`;
  const { rows } = await pool.query(
    `SELECT t.id,
            t.author_name AS "authorName",
            t.title,
            t.description,
            t.category,
            t.kind,
            t.status,
            t.review_note AS "reviewNote",
            t.version,
            t.is_official AS "isOfficial",
            t.created_at AS "createdAt",
            t.updated_at AS "updatedAt",
            (t.author_user_id = $1) AS "isMine",
            COALESCE(inst.install_count, 0)::int AS "installCount",
            COALESCE(my_inst.installed, false) AS installed,
            COALESCE(lk.like_count, 0)::int AS "likeCount",
            COALESCE(my_lk.liked, false) AS liked,
            COALESCE(cm.comment_count, 0)::int AS "commentCount"
       FROM community_tools t
       LEFT JOIN (
         SELECT tool_id, COUNT(*)::int AS install_count
           FROM community_tool_installs
          WHERE installed = true
          GROUP BY tool_id
       ) inst ON inst.tool_id = t.id
       LEFT JOIN (
         SELECT tool_id, installed
           FROM community_tool_installs
          WHERE user_id = $1
       ) my_inst ON my_inst.tool_id = t.id
       LEFT JOIN (
         SELECT tool_id, COUNT(*)::int AS like_count
           FROM community_tool_likes
          GROUP BY tool_id
       ) lk ON lk.tool_id = t.id
       LEFT JOIN (
         SELECT tool_id, true AS liked
           FROM community_tool_likes
          WHERE user_id = $1
       ) my_lk ON my_lk.tool_id = t.id
       LEFT JOIN (
         SELECT tool_id, COUNT(*)::int AS comment_count
           FROM community_tool_comments
          GROUP BY tool_id
       ) cm ON cm.tool_id = t.id
      WHERE ${whereClause}
      ORDER BY t.is_official DESC, COALESCE(inst.install_count, 0) DESC, t.created_at DESC`,
    [userId],
  );
  return rows;
}

export async function getCommunityToolById(id, userId) {
  const { rows } = await pool.query(
    `SELECT t.id,
            t.author_name AS "authorName",
            t.title,
            t.description,
            t.category,
            t.kind,
            t.html_code AS "htmlCode",
            t.status,
            t.review_note AS "reviewNote",
            t.version,
            t.is_official AS "isOfficial",
            t.created_at AS "createdAt",
            t.updated_at AS "updatedAt",
            (t.author_user_id = $2) AS "isMine",
            (SELECT COUNT(*)::int FROM community_tool_installs WHERE tool_id = t.id AND installed = true) AS "installCount",
            COALESCE((SELECT installed FROM community_tool_installs WHERE tool_id = t.id AND user_id = $2), false) AS installed,
            (SELECT COUNT(*)::int FROM community_tool_likes WHERE tool_id = t.id) AS "likeCount",
            EXISTS(SELECT 1 FROM community_tool_likes WHERE tool_id = t.id AND user_id = $2) AS liked,
            (SELECT COUNT(*)::int FROM community_tool_comments WHERE tool_id = t.id) AS "commentCount"
       FROM community_tools t
      WHERE t.id = $1`,
    [id, userId],
  );
  return rows[0] || null;
}

export async function countUserCommunityTools(userId) {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS cnt FROM community_tools WHERE author_user_id = $1',
    [userId],
  );
  return rows[0]?.cnt ?? 0;
}

export async function createCommunityTool({ id, authorUserId, authorName, title, description, category, htmlCode, status }) {
  const { rows } = await pool.query(
    `INSERT INTO community_tools (id, author_user_id, author_name, title, description, category, kind, html_code, status)
     VALUES ($1,$2,$3,$4,$5,$6,'html',$7,$8)
     RETURNING id, author_name AS "authorName", title, description, category, kind, status,
               review_note AS "reviewNote", version, is_official AS "isOfficial",
               created_at AS "createdAt", updated_at AS "updatedAt"`,
    [id, authorUserId, authorName, title, description, category, htmlCode, status],
  );
  return { ...rows[0], isMine: true, installCount: 1, installed: true, likeCount: 0, liked: false, commentCount: 0 };
}

export async function updateCommunityTool(id, { authorName, title, description, category, htmlCode, status, bumpVersion }) {
  const { rows } = await pool.query(
    `UPDATE community_tools
        SET author_name = $2,
            title = $3,
            description = $4,
            category = $5,
            html_code = $6,
            status = $7,
            review_note = CASE WHEN $7 IN ('pending', 'approved') THEN NULL ELSE review_note END,
            version = CASE WHEN $8 THEN version + 1 ELSE version END,
            updated_at = now()
      WHERE id = $1
     RETURNING id, author_name AS "authorName", title, description, category, kind, status,
               review_note AS "reviewNote", version, is_official AS "isOfficial",
               created_at AS "createdAt", updated_at AS "updatedAt"`,
    [id, authorName, title, description, category, htmlCode, status, Boolean(bumpVersion)],
  );
  return rows[0] || null;
}

export async function deleteCommunityTool(id) {
  const { rowCount } = await pool.query('DELETE FROM community_tools WHERE id = $1', [id]);
  return rowCount;
}

export async function reviewCommunityTool(id, status, reviewNote) {
  const { rowCount } = await pool.query(
    `UPDATE community_tools
        SET status = $2, review_note = $3, updated_at = now()
      WHERE id = $1`,
    [id, status, reviewNote ?? null],
  );
  return rowCount;
}

export async function setCommunityToolInstalled(toolId, userId, installed) {
  await pool.query(
    `INSERT INTO community_tool_installs (tool_id, user_id, installed)
     VALUES ($1, $2, $3)
     ON CONFLICT (tool_id, user_id) DO UPDATE SET installed = EXCLUDED.installed`,
    [toolId, userId, Boolean(installed)],
  );
}

export async function likeCommunityTool(toolId, userId) {
  await pool.query(
    `INSERT INTO community_tool_likes (tool_id, user_id) VALUES ($1, $2)
     ON CONFLICT (tool_id, user_id) DO NOTHING`,
    [toolId, userId],
  );
}

export async function unlikeCommunityTool(toolId, userId) {
  await pool.query(
    'DELETE FROM community_tool_likes WHERE tool_id = $1 AND user_id = $2',
    [toolId, userId],
  );
}

export async function listCommunityToolComments(toolId, userId) {
  const { rows } = await pool.query(
    `SELECT id,
            tool_id AS "toolId",
            author_name AS "authorName",
            text,
            created_at AS "createdAt",
            (user_id = $2) AS "isMine"
       FROM community_tool_comments
      WHERE tool_id = $1
      ORDER BY created_at DESC`,
    [toolId, userId],
  );
  return rows;
}

export async function createCommunityToolComment(toolId, userId, authorName, text) {
  const { rows } = await pool.query(
    `INSERT INTO community_tool_comments (tool_id, user_id, author_name, text)
     VALUES ($1, $2, $3, $4)
     RETURNING id, tool_id AS "toolId", author_name AS "authorName", text, created_at AS "createdAt"`,
    [toolId, userId, authorName, text],
  );
  return { ...rows[0], isMine: true };
}

export async function deleteCommunityToolComment(commentId, toolId, userId) {
  const { rowCount } = await pool.query(
    'DELETE FROM community_tool_comments WHERE id = $1 AND tool_id = $2 AND user_id = $3',
    [commentId, toolId, userId],
  );
  return rowCount;
}

export async function deleteCommunityToolCommentAsAdmin(commentId, toolId) {
  const { rowCount } = await pool.query(
    'DELETE FROM community_tool_comments WHERE id = $1 AND tool_id = $2',
    [commentId, toolId],
  );
  return rowCount;
}

export async function getCommunityToolData(toolId, userId) {
  const { rows } = await pool.query(
    'SELECT data FROM community_tool_data WHERE tool_id = $1 AND user_id = $2',
    [toolId, userId],
  );
  return rows[0]?.data ?? {};
}

export async function saveCommunityToolData(toolId, userId, data) {
  await pool.query(
    `INSERT INTO community_tool_data (tool_id, user_id, data, updated_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (tool_id, user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
    [toolId, userId, JSON.stringify(data)],
  );
}
