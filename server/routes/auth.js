import { Router } from 'express';
import {
  isGoogleConfigured, createOAuthClient, SCOPES, profileFromIdToken, saveTokensForUser,
  isDesktopGoogleConfigured, createDesktopOAuthClient,
} from '../lib/google.js';
import { upsertUser, deleteUserTokens } from '../lib/db.js';
import { makeSessionToken, sessionUserId, parseCookies, makeOAuthState, verifyOAuthState } from '../lib/auth.js';
import { clientUrl, isSecureOrigin } from '../lib/urls.js';

const router = Router();
const OAUTH_STATE_COOKIE = 'oauth_state';

function buildSessionCookie(userId) {
  const parts = [`session=${makeSessionToken(userId)}`, 'HttpOnly', 'Path=/', 'SameSite=Lax',
    `Max-Age=${30 * 24 * 60 * 60}`];
  if (isSecureOrigin()) parts.push('Secure');
  return parts.join('; ');
}

function buildOAuthStateCookie(state, maxAge = 600) {
  const parts = [`${OAUTH_STATE_COOKIE}=${state}`, 'HttpOnly', 'Path=/', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (isSecureOrigin()) parts.push('Secure');
  return parts.join('; ');
}

router.get('/url', (req, res) => {
  if (!isGoogleConfigured()) return res.status(503).json({ error: '구글 OAuth 키가 설정되지 않았습니다.' });
  const state = makeOAuthState();
  res.setHeader('Set-Cookie', buildOAuthStateCookie(state, 600));
  const url = createOAuthClient().generateAuthUrl({
    access_type: 'offline', prompt: 'consent', scope: SCOPES, state,
  });
  res.json({ url });
});

router.get('/google/callback', async (req, res) => {
  const { code, error, state } = req.query;
  const expectedState = parseCookies(req.headers.cookie)[OAUTH_STATE_COOKIE];
  const clearStateCookie = buildOAuthStateCookie('', 0);
  if (error || !code || !verifyOAuthState(expectedState, typeof state === 'string' ? state : '')) {
    res.setHeader('Set-Cookie', clearStateCookie);
    return res.redirect(`${clientUrl()}/?auth=error`);
  }
  try {
    const { tokens } = await createOAuthClient().getToken(String(code));
    const { sub, email, name } = profileFromIdToken(tokens.id_token);
    if (!sub) throw new Error('id_token 없음');
    const user = await upsertUser({ googleSub: sub, email, name });
    await saveTokensForUser(user.id, tokens);
    res.setHeader('Set-Cookie', [buildSessionCookie(user.id), clearStateCookie]);
    res.redirect(`${clientUrl()}/?auth=success`);
  } catch (e) {
    console.error('[auth] 로그인 실패:', e.message);
    res.setHeader('Set-Cookie', clearStateCookie);
    res.redirect(`${clientUrl()}/?auth=error`);
  }
});

router.post('/native-login', async (req, res) => {
  if (!isDesktopGoogleConfigured()) {
    return res.status(503).json({ error: '데스크톱 로그인이 설정되지 않았습니다.' });
  }
  const { code, redirectUri, codeVerifier } = req.body || {};
  if (typeof code !== 'string' || typeof redirectUri !== 'string' || typeof codeVerifier !== 'string') {
    return res.status(400).json({ error: '잘못된 요청입니다.' });
  }
  // 데스크톱 OAuth는 루프백 주소만 허용된다. 임의 리디렉션 주소를 구글로 넘기지 않는다.
  if (!/^http:\/\/127\.0\.0\.1:\d{1,5}\/callback$/.test(redirectUri)) {
    return res.status(400).json({ error: '잘못된 요청입니다.' });
  }
  try {
    const client = createDesktopOAuthClient(redirectUri);
    const { tokens } = await client.getToken({ code, codeVerifier });
    const { sub, email, name } = profileFromIdToken(tokens.id_token);
    if (!sub) throw new Error('id_token 없음');
    // 신원 확인 전용: 위젯 로그인은 캘린더 범위가 없는 토큰이므로 저장하지 않는다.
    // (저장하면 웹앱의 캘린더 연동 토큰을 덮어써서 캘린더 기능이 끊긴다.)
    const user = await upsertUser({ googleSub: sub, email, name });
    res.json({ token: makeSessionToken(user.id), user: { email, name } });
  } catch (e) {
    console.error('[auth] 데스크톱 로그인 실패:', e.message);
    res.status(400).json({ error: '로그인에 실패했습니다.' });
  }
});

router.post('/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'session=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
});

router.post('/disconnect', async (req, res) => {
  const userId = sessionUserId(req);
  if (userId) await deleteUserTokens(userId);
  res.setHeader('Set-Cookie', 'session=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
});

export default router;
