// Проверка firestore.rules через Rules API (projects.test) до публикации. Падает, если хоть один случай не совпал.
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const { readSA } = require('./sa.cjs');
const sa = readSA(process.env.FIREBASE_SERVICE_ACCOUNT);
const project = (sa && sa.project_id) || 'notebook-bc62b';
const src = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');

const active = [
  { function: 'get', args: [{ anyValue: {} }], result: { value: { data: { status: 'active', role: 'user', email: 'x' } } } },
  { function: 'exists', args: [{ anyValue: {} }], result: { value: true } },
];
const P = p => `/databases/default/documents/${p}`;
const A = (uid, email) => ({ uid, token: { email } });
const G = { name: 'Отдел', owner: 'u1', members: ['u1'], emails: ['a@x.com', 'b@x.com'], names: { u1: { name: 'A', email: 'a@x.com' } } };
const G2 = { ...G, members: ['u1', 'u2'], names: { ...G.names, u2: { name: 'B', email: 'b@x.com' } } };
const cases = [
  ['создание своей команды', 'ALLOW', { auth: A('u1', 'a@x.com'), path: P('groups/g1'), method: 'create', resource: { data: { ...G, emails: ['a@x.com'] } } }],
  ['создание с чужими участниками', 'DENY', { auth: A('u1', 'a@x.com'), path: P('groups/g1'), method: 'create', resource: { data: { ...G, members: ['u1', 'u9'] } } }],
  ['посторонний не видит команду', 'DENY', { auth: A('u3', 'c@x.com'), path: P('groups/g1'), method: 'get' }, G],
  ['приглашённый видит команду', 'ALLOW', { auth: A('u2', 'B@x.com'), path: P('groups/g1'), method: 'get' }, G],
  ['приглашённый принимает', 'ALLOW', { auth: A('u2', 'b@x.com'), path: P('groups/g1'), method: 'update', resource: { data: G2 } }, G],
  ['приглашённый не добавляет других', 'DENY', { auth: A('u2', 'b@x.com'), path: P('groups/g1'), method: 'update', resource: { data: { ...G2, members: ['u1', 'u2', 'u9'] } } }, G],
  ['приглашённый не приглашает', 'DENY', { auth: A('u2', 'b@x.com'), path: P('groups/g1'), method: 'update', resource: { data: { ...G2, emails: [...G.emails, 'z@x.com'] } } }, G],
  ['приглашённый не переименовывает', 'DENY', { auth: A('u2', 'b@x.com'), path: P('groups/g1'), method: 'update', resource: { data: { ...G2, name: 'Моя' } } }, G],
  ['приглашённый отклоняет', 'ALLOW', { auth: A('u2', 'b@x.com'), path: P('groups/g1'), method: 'update', resource: { data: { ...G, emails: ['a@x.com'] } } }, G],
  ['участник выходит', 'ALLOW', { auth: A('u2', 'b@x.com'), path: P('groups/g1'), method: 'update', resource: { data: { ...G, emails: ['a@x.com'] } } }, G2],
  ['владелец приглашает', 'ALLOW', { auth: A('u1', 'a@x.com'), path: P('groups/g1'), method: 'update', resource: { data: { ...G, emails: [...G.emails, 'c@x.com'] } } }, G],
  ['владелец удаляет команду', 'ALLOW', { auth: A('u1', 'a@x.com'), path: P('groups/g1'), method: 'delete' }, G],
  ['участник не удаляет команду', 'DENY', { auth: A('u2', 'b@x.com'), path: P('groups/g1'), method: 'delete' }, G2],
  ['чужой справочник закрыт', 'DENY', { auth: A('u2', 'b@x.com'), path: P('directory/u1'), method: 'get' }, { name: 'A' }],
  ['свои записи доступны', 'ALLOW', { auth: A('u1', 'a@x.com'), path: P('users/u1/items/i1'), method: 'get' }, { title: 't' }],
  ['чужие записи закрыты', 'DENY', { auth: A('u2', 'b@x.com'), path: P('users/u1/items/i1'), method: 'get' }, { title: 't' }],
];

(async () => {
  if (!sa) { console.error('Нет ключа FIREBASE_SERVICE_ACCOUNT'); process.exit(1); }
  const { access_token: tok } = await admin.credential.cert(sa).getAccessToken();
  const testCases = cases.map(([, exp, request, existing]) => ({ expectation: exp, request, ...(existing ? { resource: { data: existing } } : {}), functionMocks: active }));
  const r = await fetch(`https://firebaserules.googleapis.com/v1/projects/${project}:test`, {
    method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' },
    body: JSON.stringify({ source: { files: [{ name: 'firestore.rules', content: src }] }, testSuite: { testCases } }),
  });
  const j = await r.json();
  if (!r.ok) { console.error('Rules API:', r.status, JSON.stringify(j.error || j).slice(0, 2000)); process.exit(1); }
  let bad = 0;
  (j.testResults || []).forEach((t, i) => {
    const ok = t.state === 'SUCCESS'; if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${cases[i][0]} (ожидалось ${cases[i][1]})${ok ? '' : ' — ' + JSON.stringify(t.debugMessages || t.errorPosition || t).slice(0, 400)}`);
  });
  if (bad) { console.error(`Не прошло: ${bad}`); process.exit(1); }
  console.log('Все проверки правил пройдены');
})().catch(e => { console.error(e.message || e); process.exit(1); });
