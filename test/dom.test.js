// ブラウザでの動き（jsdom 上で確かめる）
const test = require('node:test'), assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM } = require('jsdom');

const SRC = readFileSync(join(__dirname, '../src/maskview.js'), 'utf8');
const wait = ms => new Promise(r => setTimeout(r, ms));

function setup(body, { config, fetch } = {}) {
  const dom = new JSDOM(`<!DOCTYPE html><html><head></head><body>${body}</body></html>`, { url: 'https://app.example.test/list', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  if (config) w.MASKVIEW_CONFIG = config;
  if (fetch) w.fetch = fetch;
  w.eval(SRC);
  const $ = s => w.document.querySelector(s);
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  return { w, d: w.document, M: w.MaskView, $, click, key };
}
function okResponse(text) { return Promise.resolve({ ok: true, status: 200, redirected: false, text: () => Promise.resolve(text) }); }

test('読み込むと伏せ、押すと表示し、もう一度押すと伏せる', () => {
  const { $, click } = setup('<span id="a" data-maskview="tel" data-maskview-label="電話番号">090-1234-5678</span>');
  const a = $('#a');
  assert.equal(a.textContent, '●●●-●●●●-5678');
  assert.equal(a.getAttribute('data-maskview-state'), 'masked');
  assert.equal(a.getAttribute('role'), 'button');
  assert.equal(a.tabIndex, 0);
  click(a);
  assert.equal(a.textContent, '090-1234-5678');
  assert.equal(a.getAttribute('data-maskview-state'), 'shown');
  click(a);
  assert.equal(a.textContent, '●●●-●●●●-5678');
});

test('Enter キーでも切り替えられる', () => {
  const { $, key } = setup('<span id="a" data-maskview="name">山田太郎</span>');
  key($('#a'), 'Enter');
  assert.equal($('#a').textContent, '山田太郎');
});

test('空の要素は押せない状態になる', () => {
  const { $, click } = setup('<span id="a" data-maskview="name"> </span>');
  assert.equal($('#a').getAttribute('data-maskview-state'), 'empty');
  assert.equal($('#a').hasAttribute('role'), false);
  click($('#a'));
  assert.equal($('#a').getAttribute('data-maskview-state'), 'empty');
});

test('指定の秒数で自動で伏せ、理由つきの maskview:hide を出す', async () => {
  const { $, click, d } = setup('<span id="a" data-maskview="name" data-maskview-seconds="0.05">山田太郎</span>');
  const reasons = [];
  d.addEventListener('maskview:hide', e => reasons.push(e.detail.reason));
  click($('#a'));
  assert.equal($('#a').textContent, '山田太郎');
  await wait(120);
  assert.equal($('#a').textContent, '山●●●');
  assert.deepEqual(reasons, ['timer']);
});

test('秒数の書き間違いで、ずっと表示のままにならない', async () => {
  const { $, click } = setup('<span id="a" data-maskview="name" data-maskview-seconds="abc">山田太郎</span>', { config: { seconds: 0.05 } });
  click($('#a'));
  await wait(120);
  assert.equal($('#a').textContent, '山●●●');
});

test('未対応の伏せ方を書いても、値は見せない', () => {
  const { $ } = setup('<span id="a" data-maskview="phone">090-1234-5678</span>');
  assert.equal($('#a').textContent, '●●●●●');
});

test('範囲が見つからないときは、全部を表示しない', async () => {
  const { $, M } = setup('<div id="x"><span id="a" data-maskview="name">山田太郎</span></div><span id="b" data-maskview="name">佐藤花子</span>');
  await M.showAll('#nothing');
  assert.equal($('#a').textContent, '山●●●');
  await M.showAll('#bad[');           // 正しくないセレクタでも例外にしない
  assert.equal($('#b').textContent, '佐●●●');
  await M.showAll('#x');
  assert.equal($('#a').textContent, '山田太郎');
  assert.equal($('#b').textContent, '佐●●●');
  await M.showAll($('#b'));           // 要素でも指定できる
  assert.equal($('#b').textContent, '佐藤花子');
  M.hideAll();
  assert.equal($('#a').textContent, '山●●●');
});

test('切り替えボタン: aria-pressed を合わせ、フォームを送信しない', async () => {
  const { $, click, d } = setup('<form id="f"><span id="a" data-maskview="name">山田太郎</span><button id="t" data-maskview-toggle>切り替え</button></form>');
  let submitted = false;
  d.getElementById('f').addEventListener('submit', e => { submitted = true; e.preventDefault(); });
  await wait(0);
  assert.equal($('#t').getAttribute('aria-pressed'), 'false');
  click($('#t'));
  await wait(0);
  assert.equal($('#a').textContent, '山田太郎');
  assert.equal($('#t').getAttribute('aria-pressed'), 'true');
  click($('#t'));
  await wait(0);
  assert.equal($('#a').textContent, '山●●●');
  assert.equal($('#t').getAttribute('aria-pressed'), 'false');
  assert.equal(submitted, false);
});

test('Escape キーで全部伏せる（hideKey: null で無効）', () => {
  let t = setup('<span id="a" data-maskview="name">山田太郎</span>');
  t.click(t.$('#a'));
  t.key(t.d.body, 'Escape');
  assert.equal(t.$('#a').textContent, '山●●●');

  t = setup('<span id="a" data-maskview="name">山田太郎</span>', { config: { hideKey: null } });
  t.click(t.$('#a'));
  t.key(t.d.body, 'Escape');
  assert.equal(t.$('#a').textContent, '山田太郎');
});

test('窓を離れると伏せる。configure で後から止められる', () => {
  const { $, click, w, M } = setup('<span id="a" data-maskview="name">山田太郎</span>');
  click($('#a'));
  w.dispatchEvent(new w.Event('blur'));
  assert.equal($('#a').textContent, '山●●●');
  M.configure({ hideOnBlur: false });
  click($('#a'));
  w.dispatchEvent(new w.Event('blur'));
  assert.equal($('#a').textContent, '山田太郎');
});

test('onReveal が例外を出しても表示は続き、イベントも届く', () => {
  const { $, click, d } = setup('<span id="a" data-maskview="name" data-maskview-key="12345" data-maskview-label="氏名">山田太郎</span>', { config: { onReveal() { throw new Error('boom'); } } });
  let got = null;
  d.addEventListener('maskview:reveal', e => { got = e.detail; });
  const err = console.error; console.error = () => {};
  try { click($('#a')); } finally { console.error = err; }
  assert.equal($('#a').textContent, '山田太郎');
  assert.equal(got.key, '12345');
  assert.equal(got.label, '氏名');
});

test('中身が書き換わったら、新しい値を伏せ直す（文字ノードは差し替えない）', async () => {
  const { $ } = setup('<span id="a" data-maskview="name">山田太郎</span>');
  const node = $('#a').firstChild;
  node.data = '佐藤花子';               // フレームワークが同じ文字ノードを更新した場合
  await wait(0);
  assert.equal($('#a').firstChild, node);
  assert.equal($('#a').textContent, '佐●●●');
});

test('後から足した要素も伏せる', async () => {
  const { d, $ } = setup('<div id="box"></div>');
  $('#box').innerHTML = '<span id="a" data-maskview="email">taro@example.jp</span>';
  await wait(0);
  assert.equal($('#a').textContent, 't●●●●@example.jp');
});

test('印刷: 既定は伏せる。print: show なら印刷中だけ表示し、記録は出さない', () => {
  let t = setup('<span id="a" data-maskview="name">山田太郎</span>');
  t.click(t.$('#a'));
  t.w.dispatchEvent(new t.w.Event('beforeprint'));
  assert.equal(t.$('#a').textContent, '山●●●');

  t = setup('<span id="a" data-maskview="name">山田太郎</span>', { config: { print: 'show' } });
  const events = [];
  t.d.addEventListener('maskview:reveal', () => events.push('reveal'));
  t.d.addEventListener('maskview:hide', () => events.push('hide'));
  t.w.dispatchEvent(new t.w.Event('beforeprint'));
  assert.equal(t.$('#a').textContent, '山田太郎');
  t.w.dispatchEvent(new t.w.Event('afterprint'));
  assert.equal(t.$('#a').textContent, '山●●●');
  assert.deepEqual(events, []);
});

test('取り寄せ方式: 値を取り、伏せると手元に残さない', async () => {
  const calls = [];
  const { $, click, M } = setup('<span id="a" data-maskview="tel" data-maskview-src="/api/tel/1">●●●-●●●●-5678</span>', {
    fetch: (url, opt) => { calls.push({ url, opt }); return okResponse(' 090-1234-5678 \n'); }
  });
  assert.equal($('#a').textContent, '●●●-●●●●-5678');
  click($('#a'));
  assert.equal($('#a').getAttribute('data-maskview-state'), 'loading');
  await M.get($('#a')).show();          // 取り寄せ中に呼んでも二重に取りに行かない
  assert.equal($('#a').textContent, '090-1234-5678');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://app.example.test/api/tel/1');
  assert.equal(calls[0].opt.credentials, 'same-origin');
  assert.equal(calls[0].opt.cache, 'no-store');
  assert.equal(calls[0].opt.headers['X-Requested-With'], 'MaskView');
  M.hideAll();
  assert.equal($('#a').textContent, '●●●-●●●●-5678');
  assert.equal(M.get($('#a')).value, null);
});

test('取り寄せ方式: 別オリジンや http 以外の URL は既定で取りに行かない', async () => {
  let called = 0;
  const { $, M, d } = setup('<span id="a" data-maskview data-maskview-src="https://evil.example/x">●●●●●</span><span id="b" data-maskview data-maskview-src="data:text/plain,hi">●●●●●</span>', {
    fetch: () => { called++; return okResponse('x'); }
  });
  const errors = [];
  d.addEventListener('maskview:error', e => errors.push(e.detail.error.message));
  const warn = console.warn; console.warn = () => {};
  try { await M.showAll(); } finally { console.warn = warn; }
  assert.equal(called, 0);
  assert.equal(errors.length, 2);
  assert.equal($('#a').hasAttribute('data-maskview-error'), true);
  assert.equal($('#a').textContent, '●●●●●');
});

test('取り寄せ方式: 失敗の印は、次に成功したら外す。ヘッダを足せる', async () => {
  let fail = true, seen;
  const { $, M } = setup('<span id="a" data-maskview data-maskview-src="/api/x">●●●●●</span>', {
    config: { headers: { Authorization: 'Bearer t' } },
    fetch: (u, o) => { seen = o.headers; return fail ? Promise.resolve({ ok: false, status: 403, redirected: false }) : okResponse('値'); }
  });
  const warn = console.warn; console.warn = () => {};
  try { await M.showAll(); } finally { console.warn = warn; }
  assert.equal($('#a').hasAttribute('data-maskview-error'), true);
  assert.equal(seen.Authorization, 'Bearer t');
  fail = false;
  await M.showAll();
  assert.equal($('#a').textContent, '値');
  assert.equal($('#a').hasAttribute('data-maskview-error'), false);
});

test('取り寄せ方式: 時間切れで取り消す', async () => {
  const { $, M } = setup('<span id="a" data-maskview data-maskview-src="/slow">●●●●●</span>', {
    config: { timeout: 0.05 },
    fetch: (u, o) => new Promise((res, rej) => o.signal.addEventListener('abort', () => rej(new Error('aborted'))))
  });
  const warn = console.warn; console.warn = () => {};
  try { await M.showAll(); } finally { console.warn = warn; }
  assert.equal($('#a').getAttribute('data-maskview-state'), 'masked');
  assert.equal($('#a').hasAttribute('data-maskview-error'), true);
});

test('取り寄せ中に伏せたら、届いた値は表示しない', async () => {
  let resolve;
  const { $, M, click } = setup('<span id="a" data-maskview data-maskview-src="/api/x">●●●●●</span>', {
    fetch: () => new Promise(r => { resolve = r; })
  });
  click($('#a'));
  click($('#a'));                      // 読み込み中にもう一度押すと取り消す
  resolve({ ok: true, status: 200, redirected: false, text: () => Promise.resolve('秘密') });
  await wait(0);
  assert.equal($('#a').textContent, '●●●●●');
  assert.equal($('#a').getAttribute('data-maskview-state'), 'masked');
});

test('CSP の nonce を style に付ける', () => {
  const { d } = setup('', { config: { nonce: 'abc123' } });
  assert.equal(d.head.querySelector('style').getAttribute('nonce'), 'abc123');
});

test('独自の伏せ方を足せる', () => {
  const { $, M, w } = setup('');
  M.addMode('zip', (s, c) => s.slice(0, 3) + '-' + c.repeat(4));
  const el = w.document.createElement('span');
  el.setAttribute('data-maskview', 'zip'); el.textContent = '669-2300';
  w.document.body.appendChild(el);
  M.init(el);
  assert.equal(el.textContent, '669-●●●●');
});
