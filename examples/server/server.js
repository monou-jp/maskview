// MaskView の「サーバから取り寄せる方式」を試すための見本サーバ（依存なし）
//   npm run example  →  http://localhost:3000/
//
// やっていること
//   - 一覧の HTML には、伏せた文字だけを書く（実際の値は HTML に含めない）
//   - 押されたら /api/patients/:id/:field に取りに来るので、権限を確かめてから値を返す
//   - 誰がいつ何を見たかを、サーバ側で記録する（ブラウザ側の記録と違い、止められない）
//
// これは見本です。ログインは「役割を選ぶだけ」の仮のものです。実際のシステムでは
// 各自の認証・権限の仕組みに置き換えてください。
'use strict';
const http = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { mask } = require('../../src/maskview.js');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const LIB = join(__dirname, '../../dist/maskview.js');

// 見本のデータ（実在しない人物）
const PATIENTS = [
  { id: '00012345', name: '見本 太郎', birth: '1985/04/01', tel: '090-0000-1234', address: '兵庫県丹波篠山市見本町1-2' },
  { id: '00012346', name: '例示 花子', birth: '昭和60年4月1日', tel: '079-000-5678', address: '大阪府大阪市北区見本3-4' },
  { id: '00012347', name: '試験 次郎', birth: '1992/11/23', tel: '03-0000-9012', address: '東京都千代田区見本5-6' }
];
const FIELDS = { name: ['氏名', 'name'], birth: ['生年月日', 'date'], tel: ['電話番号', 'tel'], address: ['住所', 'address'] };
// 役割ごとに見てよい項目
const ROLES = {
  doctor: { label: '医師', fields: ['name', 'birth', 'tel', 'address'] },
  reception: { label: '受付', fields: ['name', 'tel'] },
  guest: { label: '見学者', fields: [] }
};
const audit = [];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function roleOf(req) {
  const m = /(?:^|;\s*)role=(\w+)/.exec(req.headers.cookie || '');
  return m && ROLES[m[1]] ? m[1] : 'guest';
}
function send(res, status, body, type = 'text/html; charset=utf-8', extra = {}) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'nonce-maskview-example'; style-src 'self' 'nonce-maskview-example'",
    ...extra
  });
  res.end(body);
}

function page(role) {
  const rows = PATIENTS.map(p => `<tr><td>${esc(p.id)}</td>${Object.entries(FIELDS).map(([f, [label, mode]]) =>
    // 伏せた文字はサーバで作る（mask は Node.js でも使える）
    `<td><span data-maskview data-maskview-src="/api/patients/${esc(p.id)}/${f}" data-maskview-label="${esc(label)}" data-maskview-key="${esc(p.id)}">${esc(mask(p[f], mode))}</span></td>`).join('')}</tr>`).join('\n');
  const roles = Object.entries(ROLES).map(([k, r]) => `<button name="role" value="${k}"${k === role ? ' aria-current="true"' : ''}>${esc(r.label)}</button>`).join(' ');
  return `<!DOCTYPE html>
<html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MaskView 見本サーバ</title>
<script nonce="maskview-example">window.MASKVIEW_CONFIG = { seconds: 8 };</script>
<script src="/maskview.js" nonce="maskview-example"></script>
<style nonce="maskview-example">
body{font:16px/1.7 system-ui,"Noto Sans JP",sans-serif;margin:2rem auto;max-width:60rem;padding:0 1rem;color:#1b2a36}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #d3dbe2;padding:.4rem .6rem;text-align:left}th{background:#f3f6f8}
button{font:inherit;padding:.3rem .9rem;border:1px solid #0b5c7a;background:#fff;color:#0b5c7a;border-radius:.35rem;cursor:pointer}
button[aria-current=true],button[aria-pressed=true]{background:#0b5c7a;color:#fff}.note{color:#526371}
[data-maskview-error]{color:#b3261e}
</style></head><body>
<h1>MaskView 見本サーバ</h1>
<p class="note">一覧の HTML には伏せた文字しか含まれていません（ソースを表示して確かめてください）。押すとサーバに値を取りに行き、役割で見てよい項目だけが表示されます。</p>
<form method="post" action="/role"><p>いまの役割: <strong>${esc(ROLES[role].label)}</strong>　切り替え: ${roles}</p></form>
<table id="list"><thead><tr><th>番号</th><th>氏名</th><th>生年月日</th><th>電話</th><th>住所</th></tr></thead><tbody>
${rows}
</tbody></table>
<p><button data-maskview-toggle="#list">まとめて切り替える</button> <span class="note">Esc キーで全部伏せます</span></p>
<h2>閲覧の記録（サーバ側）</h2>
<p class="note">取り寄せのたびにサーバが記録します。<a href="/audit">記録を JSON で見る</a></p>
</body></html>`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const role = roleOf(req);

  if (req.method === 'GET' && url.pathname === '/') return send(res, 200, page(role));
  if (req.method === 'GET' && url.pathname === '/maskview.js') return send(res, 200, readFileSync(LIB), 'text/javascript; charset=utf-8');
  if (req.method === 'GET' && url.pathname === '/audit') return send(res, 200, JSON.stringify(audit.slice(-100), null, 2), 'application/json; charset=utf-8');

  if (req.method === 'POST' && url.pathname === '/role') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e4) req.destroy(); });
    req.on('end', () => {
      const r = new URLSearchParams(body).get('role');
      const cookie = ROLES[r] ? `role=${r}; Path=/; HttpOnly; SameSite=Strict` : 'role=; Path=/; Max-Age=0';
      res.writeHead(303, { Location: '/', 'Set-Cookie': cookie });
      res.end();
    });
    return;
  }

  // 値を返す API: GET /api/patients/:id/:field
  const m = /^\/api\/patients\/(\d{8})\/(\w+)$/.exec(url.pathname);
  if (req.method === 'GET' && m) {
    // 他のサイトから読み込まれないよう、MaskView からの要求だけを受け付ける
    // （カスタムヘッダ付きの要求は、別オリジンからは事前確認なしに送れない）
    if (req.headers['x-requested-with'] !== 'MaskView') return send(res, 400, 'bad request', 'text/plain; charset=utf-8');
    const p = PATIENTS.find(x => x.id === m[1]);
    const field = m[2];
    if (!p || !FIELDS[field]) return send(res, 404, 'not found', 'text/plain; charset=utf-8');
    const allowed = ROLES[role].fields.includes(field);
    audit.push({ at: new Date().toISOString(), role, patient: p.id, field, allowed, ip: req.socket.remoteAddress });
    console.log(`[audit] ${role} ${allowed ? 'viewed' : 'DENIED'} ${p.id}.${field}`);
    if (!allowed) return send(res, 403, 'forbidden', 'text/plain; charset=utf-8');
    return send(res, 200, p[field], 'text/plain; charset=utf-8');
  }

  send(res, 404, 'not found', 'text/plain; charset=utf-8');
});

server.listen(PORT, HOST, () => {
  console.log(`MaskView 見本サーバ: http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}/`);
});
