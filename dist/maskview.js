/*!
 * MaskView v1.1.0 - 氏名や電話番号を伏せ、押したときだけ見せるライブラリ
 * Copyright (c) 2026 門王 (https://monou.jp)
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 *
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *
 * 3. Neither the name of the copyright holder nor the names of its
 *    contributors may be used to endorse or promote products derived from
 *    this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
(function (root, factory) {
    'use strict';
    var api = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else if (root) root.MaskView = api;
})(typeof window !== 'undefined' ? window : this, function (window) {
    'use strict';

    var document = window && window.document;
    var VERSION = '1.1.0';
    var DEFAULTS = {
        char: '●',
        seconds: 10,             // 表示してから伏せ直すまでの秒数（0 = 自動で伏せない）
        hideOnBlur: true,        // 別のタブや窓に移ったら伏せる
        hideKey: 'Escape',       // このキーを押すと全部伏せる（null で無効）
        print: 'mask',           // mask: 伏せたまま印刷 / show: 印刷時だけ表示
        timeout: 15,             // data-maskview-src の取り寄せを諦めるまでの秒数（0 = 無制限）
        headers: null,           // data-maskview-src の取り寄せに付けるヘッダ（例: 認証トークン）
        allowCrossOrigin: false, // data-maskview-src に別オリジンの URL を許すか
        nonce: null,             // CSP の nonce（省略時は読み込んだ script 要素の nonce を使う）
        onReveal: null,          // 表示したとき: function ({ key, label, el }) {}
        onHide: null,            // 伏せ直したとき: function ({ key, label, el, reason }) {}
        onError: null            // 取り寄せに失敗したとき: function ({ key, label, el, error }) {}
    };
    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    // undefined だけを飛ばす（null は「無効にする」の意味で使えるようにする）
    function extend(to, from) { for (var k in from) if (has(from, k) && from[k] !== undefined) to[k] = from[k]; return to; }

    // ---------- 伏せ方 ----------
    // 文字数から推測されないよう、伏せる長さは既定で固定にする
    var PREF = /^(東京都|北海道|(?:京都|大阪)府|.{2,3}県)/;
    var modes = {
        all: function (s, c) { return rep(c, 5); },
        name: function (s, c) { return Array.from(s)[0] + rep(c, 3); },
        initial: function (s, c) { return s.split(/[\s　]+/).map(function (p) { return Array.from(p)[0] + rep(c, 2); }).join(' '); },
        tel: function (s, c) { var d = s.replace(/\D/g, ''); return d.length < 8 ? rep(c, 5) : rep(c, 3) + '-' + rep(c, 4) + '-' + d.slice(-4); },
        email: function (s, c) { var i = s.lastIndexOf('@'); return i < 1 ? rep(c, 5) : Array.from(s)[0] + rep(c, 4) + s.slice(i); },
        id: function (s, c) { var a = Array.from(s); return a.length < 6 ? rep(c, 5) : rep(c, 4) + a.slice(-3).join(''); },
        // 都道府県と、続く市区町村まで残す
        address: function (s, c) {
            var p = PREF.exec(s), rest = p ? s.slice(p[0].length) : s, m = /^(.{1,6}?郡.{1,6}?[町村]|.{1,6}?市.{1,3}?区|.{1,7}?[市区町村])/.exec(rest);
            return (p ? p[0] : '') + (p && m ? m[0] : '') + rep(c, 5);
        },
        date: function (s, c) {
            var m = /^(\d{4}|(?:明治|大正|昭和|平成|令和|[MTSHR])\s*(?:\d+|元))([年.\-\/])/.exec(s);
            return m ? m[0] + (m[2] === '年' ? rep(c, 2) + '月' + rep(c, 2) + '日' : rep(c, 2) + m[2] + rep(c, 2)) : rep(c, 5);
        }
    };
    function rep(c, n) { return new Array(n + 1).join(c); }
    function mask(value, mode, ch) {
        var s = String(value == null ? '' : value).trim(), c = ch || DEFAULTS.char, m;
        if (!s) return '';
        mode = mode || 'all';
        if ((m = /^(first|last):(\d+)$/.exec(mode))) {
            var a = Array.from(s), n = +m[2];
            if (a.length <= n) return rep(c, 5);         // 短い値がそのまま見えてしまうのを防ぐ
            return m[1] === 'first' ? a.slice(0, n).join('') + rep(c, 4) : rep(c, 4) + a.slice(-n).join('');
        }
        if (!has(modes, mode)) throw new Error('MaskView: 未対応の伏せ方です: ' + mode);
        var r = modes[mode](s, c);
        return typeof r === 'string' ? r : rep(c, 5);   // 独自の伏せ方が文字以外を返したら全部伏せる
    }
    // 独自の伏せ方を足す: MaskView.addMode('zip', function (s, c) { return s.slice(0, 3) + '-' + c.repeat(4); })
    function addMode(name, fn) {
        if (typeof name !== 'string' || !/^[a-z][\w-]*$/i.test(name) || /^(first|last)$/.test(name) || typeof fn !== 'function') {
            throw new Error('MaskView: 伏せ方の名前か関数が正しくありません: ' + name);
        }
        modes[name] = fn;
        return api;
    }
    var api = { version: VERSION, mask: mask, modes: modes, addMode: addMode };
    if (!document) return api;

    // ---------- 画面 ----------
    var cfg = extend(extend({}, DEFAULTS), window.MASKVIEW_CONFIG || {}), items = [];
    var script = document.currentScript, nonce = cfg.nonce || (script && (script.nonce || script.getAttribute('nonce')));
    var css = document.createElement('style');
    if (nonce) css.setAttribute('nonce', nonce);
    css.textContent = '[data-maskview]:not([data-maskview-state]){visibility:hidden}' +          // 伏せる前の一瞬の表示を防ぐ
        '[data-maskview-state]{cursor:pointer;border-bottom:1px dotted currentColor;border-radius:.15em}' +
        '[data-maskview-state=shown]{background:var(--maskview-shown,#fff1c2);color:var(--maskview-shown-fg,#1c1c1c)}' +
        '[data-maskview-state=loading]{opacity:.6;cursor:progress}[data-maskview-state=empty]{cursor:auto;border:0}' +
        '[data-maskview-error]{border-bottom:1px dashed var(--maskview-error,#b3261e)}';
    var head = document.head || document.documentElement;
    head.insertBefore(css, head.firstChild);

    function seconds(el) {
        var a = el.getAttribute('data-maskview-seconds'), n = a == null || a.trim() === '' ? NaN : +a;
        if (!(n >= 0)) n = +cfg.seconds;                  // 書き間違いで「ずっと表示」にならないようにする
        return n >= 0 ? n : DEFAULTS.seconds;
    }
    function emit(item, type, cb, extra) {
        var d = extend({ key: item.key, label: item.label, el: item.el }, extra || {});
        if (typeof cb === 'function') { try { cb(d); } catch (e) { console.error('MaskView: ' + type + ' の処理で例外が起きました', e); } }
        item.el.dispatchEvent(new CustomEvent('maskview:' + type, { bubbles: true, detail: d }));
    }
    // data-maskview-src から値を取り寄せる。戻り値の abort で取り消せる
    function load(src) {
        var url, ctrl = typeof window.AbortController === 'function' ? new window.AbortController() : null, timer = 0, p;
        try {
            url = new URL(src, document.baseURI);
            if (!/^https?:$/.test(url.protocol)) throw new Error('http(s) 以外の URL は使えません: ' + url.protocol);
            if (url.origin !== window.location.origin && !cfg.allowCrossOrigin) throw new Error('別オリジンの URL です（allowCrossOrigin で許可できます）: ' + url.origin);
            if (ctrl && cfg.timeout > 0) timer = setTimeout(function () { ctrl.abort(); }, cfg.timeout * 1000);
            p = window.fetch(url.href, {
                credentials: 'same-origin', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined,
                headers: extend({ 'X-Requested-With': 'MaskView' }, cfg.headers || {})
            }).then(function (r) {
                if (!r.ok || r.redirected) throw new Error('HTTP ' + r.status + (r.redirected ? '（転送されました。ログイン切れの可能性）' : ''));
                return r.text();
            });
        } catch (e) { p = Promise.reject(e); }
        return {
            promise: p.then(function (t) { clearTimeout(timer); return t; }, function (e) { clearTimeout(timer); throw e; }),
            abort: function () { clearTimeout(timer); if (ctrl) ctrl.abort(); }
        };
    }

    function Item(el) {
        var self = this;
        this.el = el; this.value = null; this.shown = false; this.timer = 0; this.req = 0; this.pending = null; this.abort = null;
        this.take();
        el.addEventListener('click', function (e) {
            if (self.state === 'empty') return;
            if (window.getSelection && String(window.getSelection()) && self.shown) return;     // 文字を選択中は伏せない
            e.preventDefault(); e.stopPropagation(); self.toggle();
        });
        el.addEventListener('keydown', function (e) {
            if (e.target === el && (e.key === 'Enter' || e.key === ' ') && self.state !== 'empty') { e.preventDefault(); e.stopPropagation(); self.toggle(); }
        });
        // 画面更新で中身が差し替わったら、その値を伏せ直す
        this.mo = new MutationObserver(function () { if (el.textContent !== self.painted) self.take(); });
        this.mo.observe(el, { childList: true, characterData: true, subtree: true });
    }
    Item.prototype.cancel = function () {
        this.req++; clearTimeout(this.timer); this.pending = null;
        if (this.abort) { this.abort(); this.abort = null; }
    };
    Item.prototype.take = function () {
        var el = this.el;
        this.cancel();
        if (el.children.length) console.warn('MaskView: 中の要素は文字だけに置き換わります', el);
        this.mode = el.getAttribute('data-maskview') || 'all';
        this.src = el.getAttribute('data-maskview-src');           // サーバから取り寄せる方式（HTML に実値を置かない）
        this.label = el.getAttribute('data-maskview-label') || '非表示の項目';
        this.key = el.getAttribute('data-maskview-key') || '';
        var t = el.textContent.trim();
        try { this.masked = this.src ? t || rep(cfg.char, 5) : mask(t, this.mode, cfg.char); }
        catch (e) { console.warn(e.message, el); this.masked = t ? rep(cfg.char, 5) : ''; }   // 伏せ方の書き間違いでも値は見せない
        this.value = this.src ? null : t;
        this.shown = false; this.quiet = false;
        el.removeAttribute('data-maskview-error');
        this.paint(this.masked, !t && !this.src ? 'empty' : 'masked');
    };
    Item.prototype.paint = function (text, state) {
        var el = this.el, f = el.firstChild;
        this.state = state; this.painted = text;
        // 文字ノードが1つだけなら、差し替えずに中身を書き換える（React や Vue が後から更新できるように）
        if (f && f === el.lastChild && f.nodeType === 3) { if (f.data !== text) f.data = text; }
        else if (el.textContent !== text || el.children.length) el.textContent = text;
        el.setAttribute('data-maskview-state', state);
        queueSync();
        if (state === 'empty') { el.removeAttribute('role'); el.removeAttribute('tabindex'); el.removeAttribute('aria-label'); return; }
        el.setAttribute('role', 'button'); el.tabIndex = 0;
        el.setAttribute('aria-label', state === 'shown' ? this.label + ' ' + text + ' 押すと隠します' : this.label + (state === 'loading' ? ' 読み込み中' : ' 押すと表示します'));
    };
    Item.prototype.toggle = function () { if (this.shown || this.state === 'loading') this.hide('user'); else this.show(); };
    Item.prototype.show = function (reason) {
        var self = this, id, job;
        if (this.shown || this.state === 'empty') return Promise.resolve();
        if (this.pending) return this.pending;                    // 取り寄せ中なら、その結果を待つ
        id = ++this.req;
        function reveal(v) {
            if (id !== self.req) return;                          // 取り寄せ中に伏せ直された
            self.pending = null; self.abort = null;
            self.el.removeAttribute('data-maskview-error');
            self.shown = true; self.quiet = reason === 'print'; self.paint(v, 'shown');
            clearTimeout(self.timer);
            var sec = seconds(self.el);
            if (sec > 0) self.timer = setTimeout(function () { self.hide('timer'); }, sec * 1000);
            if (!self.quiet) emit(self, 'reveal', cfg.onReveal);
        }
        if (!this.src) { reveal(this.value); return Promise.resolve(); }
        this.paint(this.masked, 'loading');
        job = load(this.src);
        this.abort = job.abort;
        return (this.pending = job.promise.then(function (t) { reveal(String(t).trim()); }, function (e) {
            if (id !== self.req) return;
            self.pending = null; self.abort = null;
            self.paint(self.masked, 'masked'); self.el.setAttribute('data-maskview-error', '');
            console.warn('MaskView: 取得できませんでした', e);
            emit(self, 'error', cfg.onError, { error: e });
        }));
    };
    Item.prototype.hide = function (reason) {
        var was = this.shown, quiet = this.quiet;
        this.cancel();
        if (this.state === 'empty' || (this.state === 'masked' && !was)) return;
        this.shown = false; this.quiet = false; this.paint(this.masked, 'masked');     // 取り寄せた値は手元に残さない
        if (was && !quiet) emit(this, 'hide', cfg.onHide, { reason: reason || 'api' });
    };

    function live() { items = items.filter(function (x) { if (x.el.isConnected) return true; x.mo.disconnect(); x.cancel(); delete x.el.__maskview; return false; }); return items; }
    function mount(el) { if (!el.__maskview) { el.__maskview = new Item(el); items.push(el.__maskview); } return el.__maskview; }
    function init(rootNode) {
        rootNode = rootNode || document;
        if (rootNode.matches && rootNode.matches('[data-maskview]')) mount(rootNode);
        Array.prototype.forEach.call(rootNode.querySelectorAll('[data-maskview]'), mount);
    }
    // 範囲: 省略で全体。セレクタ（一致したすべて）か要素。見つからなければ何もしない（全体にはしない）
    function within(scope) {
        var roots = null;
        if (scope != null && scope !== '') {
            if (scope.nodeType === 1 || scope.nodeType === 9 || scope.nodeType === 11) roots = [scope];
            else {
                try { roots = Array.prototype.slice.call(document.querySelectorAll(scope)); }
                catch (e) { console.warn('MaskView: 範囲のセレクタが正しくありません: ' + scope); return []; }
            }
        }
        return live().filter(function (x) { return !roots || roots.some(function (r) { return r.contains(x.el); }); });
    }
    function showAll(scope) { return Promise.all(within(scope).map(function (x) { return x.show(); })); }
    function hideIn(scope, reason) { within(scope).forEach(function (x) { x.hide(reason); }); }
    function active(x) { return x.shown || x.state === 'loading'; }
    // <button data-maskview-toggle="#範囲">
    function syncButtons() {
        Array.prototype.forEach.call(document.querySelectorAll('[data-maskview-toggle]'), function (b) {
            var on = String(within(b.getAttribute('data-maskview-toggle')).some(active));
            if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
        });
    }
    var syncQueued = false;
    function queueSync() {
        if (syncQueued) return;
        syncQueued = true;
        Promise.resolve().then(function () { syncQueued = false; syncButtons(); });
    }
    document.addEventListener('click', function (e) {
        var b = e.target && e.target.closest && e.target.closest('[data-maskview-toggle]');
        if (!b || b.disabled) return;
        e.preventDefault();                                       // フォームの中でも送信しない
        var s = b.getAttribute('data-maskview-toggle');
        if (within(s).some(active)) hideIn(s, 'user'); else showAll(s);
    });
    window.addEventListener('blur', function () { if (cfg.hideOnBlur) hideIn(null, 'blur'); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && cfg.hideOnBlur) hideIn(null, 'blur'); });
    document.addEventListener('keydown', function (e) { if (cfg.hideKey && e.key === cfg.hideKey) hideIn(null, 'key'); });
    var printed = [];
    window.addEventListener('beforeprint', function () {
        if (cfg.print === 'show') { printed = live().filter(function (x) { return !x.shown && !x.src && x.state !== 'empty'; }); printed.forEach(function (x) { x.show('print'); }); }
        else hideIn(null, 'print');
    });
    window.addEventListener('afterprint', function () { printed.forEach(function (x) { x.hide('print'); }); printed = []; });

    function start() {
        init();
        new MutationObserver(function (list) {
            list.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.isConnected) init(n); }); });
            queueSync();
        }).observe(document.body || document.documentElement, { childList: true, subtree: true });
        syncButtons();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

    extend(api, {
        config: cfg,
        configure: function (o) { extend(cfg, o || {}); return api; },
        init: init,
        showAll: showAll,
        hideAll: function (scope) { hideIn(scope, 'api'); },
        get: function (el) { return el && el.__maskview; }
    });
    return api;
});
