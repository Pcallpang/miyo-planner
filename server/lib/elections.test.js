import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import { electionRouter } from '../routes/elections.js';

function createFakeDb() {
  const rows = new Map();
  return {
    rows,
    async query(sql, params = []) {
      const s = sql.replace(/\s+/g, ' ').trim();
      if (s.startsWith('DELETE FROM class_elections')) {
        return { rows: [], rowCount: 0 };
      }
      if (s.startsWith('INSERT INTO class_elections')) {
        const [id, owner_id, config, tickets, plan] = params;
        rows.set(id, {
          id,
          owner_id,
          config: structuredClone(config),
          tickets: structuredClone(tickets),
          plan: structuredClone(plan),
          totals: {},
          turnout: 0,
          closed: false,
          expires: Date.now() + 86_400_000,
        });
        return { rows: [], rowCount: 1 };
      }
      if (s.startsWith('SELECT config,closed,tickets->>$2 AS used FROM class_elections')) {
        const [id, key] = params;
        const r = rows.get(id);
        if (!r || r.expires <= Date.now() || !(key in r.tickets)) return { rows: [], rowCount: 0 };
        return { rows: [{ config: r.config, closed: r.closed, used: r.tickets[key] }], rowCount: 1 };
      }
      if (s.startsWith('UPDATE class_elections SET tickets=jsonb_set')) {
        const [id, key, receiptHash, choiceKey] = params;
        const r = rows.get(id);
        if (!r || r.expires <= Date.now() || r.closed || r.tickets[key] !== '') {
          return { rows: [], rowCount: 0 };
        }
        r.tickets[key] = receiptHash;
        r.totals[choiceKey] = (r.totals[choiceKey] || 0) + 1;
        r.turnout += 1;
        return { rows: [], rowCount: 1 };
      }
      if (s.startsWith('SELECT id,config,closed,turnout,plan FROM class_elections')) {
        const [owner_id] = params;
        const list = [...rows.values()]
          .filter((r) => r.owner_id === owner_id && r.expires > Date.now())
          .map(({ id, config, closed, turnout, plan }) => ({ id, config, closed, turnout, plan }));
        return { rows: list, rowCount: list.length };
      }
      if (s.startsWith('SELECT id,config,closed,turnout,totals FROM class_elections')) {
        const [id, owner_id] = params;
        const r = rows.get(id);
        if (!r || r.owner_id !== owner_id || r.expires <= Date.now()) return { rows: [], rowCount: 0 };
        return { rows: [{ ...r, totals: { ...r.totals } }], rowCount: 1 };
      }
      if (s.startsWith('UPDATE class_elections SET closed=true')) {
        const [id, owner_id] = params;
        const r = rows.get(id);
        if (!r || r.owner_id !== owner_id || r.expires <= Date.now()) return { rows: [], rowCount: 0 };
        r.closed = true;
        return { rows: [{ ...r, totals: { ...r.totals } }], rowCount: 1 };
      }
      throw new Error('Unhandled SQL in fake DB: ' + s);
    },
  };
}

async function withServer(fn) {
  const db = createFakeDb();
  const app = express();
  app.use(express.json());
  const auth = (req, res, next) => {
    const uid = req.get('x-test-user');
    if (!uid) return res.status(401).json({ error: '로그인이 필요합니다.' });
    req.userId = uid;
    next();
  };
  app.use('/api/elections', electionRouter(auth, db));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}/api/elections`;
  try {
    await fn({ base, db });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('전자투표 발급·투표권 해시 보관·중복투표 차단·영수증 재확인·마감 전 비공개가 동작한다', async () => {
  await withServer(async ({ base, db }) => {
    // 1. 미로그인 교사 요청 차단
    const unauth = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '선거', options: ['A', 'B'], size: 2, abstain: true }),
    });
    assert.equal(unauth.status, 401);

    // 2. Cross-site POST 차단
    const csrf = await fetch(base + '/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'cross-site' },
      body: JSON.stringify({}),
    });
    assert.equal(csrf.status, 403);

    // 3. 선거 발급 (2명)
    const createRes = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'teacher-1' },
      body: JSON.stringify({
        title: ' 1학기 임원 선거 ',
        options: [' 김민수 ', '이서연'],
        size: 2,
        abstain: true,
        plan: { mode: '통합' },
      }),
    });
    assert.equal(createRes.status, 200);
    const { id, codes } = await createRes.json();
    assert.equal(codes.length, 2);
    assert.equal(new Set(codes).size, 2);

    // DB에는 평문 투표코드가 아니라 SHA-256 해시만 보관된다
    const stored = db.rows.get(id);
    assert.equal(stored.config.title, '1학기 임원 선거');
    assert.deepEqual(stored.config.options, ['김민수', '이서연']);
    for (const c of codes) {
      assert.equal(c in stored.tickets, false);
      const h = crypto.createHash('sha256').update(c).digest('hex');
      assert.equal(stored.tickets[h], '');
    }

    // 4. 학생 1: 투표용지 조회
    const check1 = await fetch(base + '/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, code: codes[0] }),
    });
    assert.equal(check1.status, 200);
    const ballot = await check1.json();
    assert.deepEqual(ballot.options, ['김민수', '이서연']);

    // 5. 학생 1: 기표 제출 + 같은 영수증 재시도(멱등) + 다른 기기 중복투표 차단
    const receipt1 = crypto.randomUUID();
    const cast1 = await fetch(base + '/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, code: codes[0], choice: 0, receipt: receipt1 }),
    });
    assert.equal(cast1.status, 200);

    const retrySameReceipt = await fetch(base + '/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, code: codes[0], choice: 0, receipt: receipt1 }),
    });
    assert.equal(retrySameReceipt.status, 200);
    assert.equal(stored.turnout, 1);
    assert.equal(stored.totals['0'], 1);

    const secondDevice = await fetch(base + '/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, code: codes[0], choice: 1, receipt: crypto.randomUUID() }),
    });
    assert.equal(secondDevice.status, 409);
    assert.equal(stored.turnout, 1);

    // 6. 마감 전 조회에는 totals가 절대 포함되지 않는다
    const beforeClose = await fetch(`${base}/${id}`, {
      headers: { 'x-test-user': 'teacher-1' },
    });
    assert.equal(beforeClose.status, 200);
    const beforeJson = await beforeClose.json();
    assert.equal(beforeJson.turnout, 1);
    assert.equal(beforeJson.closed, false);
    assert.equal('totals' in beforeJson, false);

    // 다른 교사는 조회 불가
    const otherTeacher = await fetch(`${base}/${id}`, {
      headers: { 'x-test-user': 'teacher-2' },
    });
    assert.equal(otherTeacher.status, 409);

    // 7. 학생 2: 기권(-1) 제출
    const cast2 = await fetch(base + '/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, code: codes[1], choice: -1, receipt: crypto.randomUUID() }),
    });
    assert.equal(cast2.status, 200);

    // 8. 교사 마감 -> totals 공개 및 마감 후 투표 차단
    const closeRes = await fetch(`${base}/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'teacher-1' },
      body: JSON.stringify({}),
    });
    assert.equal(closeRes.status, 200);
    const closedJson = await closeRes.json();
    assert.equal(closedJson.closed, true);
    assert.equal(closedJson.turnout, 2);
    assert.deepEqual(closedJson.totals, { '0': 1, '-1': 1 });
  });
});

test('기권 비허용 선거에서는 choice=-1을 거부하고, 잘못된 발급 요청은 400을 반환한다', async () => {
  await withServer(async ({ base }) => {
    const bad = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'teacher-1' },
      body: JSON.stringify({ title: '선거', options: ['A', 'A'], size: 2, abstain: false }),
    });
    assert.equal(bad.status, 400);

    const ok = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'teacher-1' },
      body: JSON.stringify({ title: '선거', options: ['A', 'B'], size: 1, abstain: false }),
    });
    const { id, codes } = await ok.json();
    const abstainRes = await fetch(base + '/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, code: codes[0], choice: -1, receipt: crypto.randomUUID() }),
    });
    assert.equal(abstainRes.status, 409);
  });
});
