/*!
 * MaskView v1.0.0 - 氏名や電話番号を伏せ、押したときだけ見せるライブラリ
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
    else root.MaskView = api;
})(typeof window !== 'undefined' ? window : this, function (window) {
    'use strict';

    var document = window && window.document;
    var VERSION = '1.0.0';
    var DEFAULTS = {
        char: '●',
        seconds: 10,             // 表示してから伏せ直すまでの秒数（0 = 自動で伏せない）
        hideOnBlur: true,        // 別のタブや窓に移ったら伏せる
        print: 'mask',           // mask: 伏せたまま印刷 / show: 印刷時だけ表示
        onReveal: null           // 閲覧記録を送るとき: function ({ key, label, el }) {}
    };
    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function extend(to, from) { for (var k in from) if (has(from, k) && from[k] != null) to[k] = from[k]; return to; }

    // ---------- 伏せ方 ----------
    // 文字数から推測されないよう、伏せる長さは既定で固定にする
    var PREF = /^(東京都|北海道|(?:京都|大阪)府|.{2,3}県)/;
    var modes = {
        all: function (s, c) { return rep(c, 5); },
        name: function (s, c) { return Array.from(s)[0] + rep(c, 3); },
        initial: function (s, c) { return s.split(/[\s\u3000]+/).map(function (p) { return Array.from(p)[0] + rep(c, 2); }).join(' '); },
        tel: function (s, c) { var d = s.replace(/\D/g, ''); return d.length < 8 ? rep(c, 5) : rep(c, 3) + '-' + rep(c, 4) + '-' + d.slice(-4); },
        email: function (s, c) { var i = s.lastIndexOf('@'); return i < 1 ? rep(c, 5) : s[0] + rep(c, 4) + s.slice(i); },
        id: function (s, c) { return s.length < 6 ? rep(c, 5) : rep(c, 4) + s.slice(-3); },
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
        return modes[mode](s, c);
    }
    var api = { version: VERSION, mask: mask, modes: modes };
    if (!document) return api;

    // ---------- 画面 ----------
    var cfg = extend(extend({}, DEFAULTS), window.MASKVIEW_CONFIG || {}), items = [];
    var css = document.createElement('style');
    css.textContent = '[data-maskview]:not([data-maskview-state]){visibility:hidden}' +          // 伏せる前の一瞬の表示を防ぐ
        '[data-maskview-state]{cursor:pointer;border-bottom:1px dotted currentColor;border-radius:.15em}' +
        '[data-maskview-state=shown]{background:var(--maskview-shown,#fff1c2);color:var(--maskview-shown-fg,#1c1c1c)}' +
        '[data-maskview-state=loading]{opacity:.6;cursor:progress}[data-maskview-state=empty]{cursor:auto;border:0}';
    document.head.insertBefore(css, document.head.firstChild);

    function Item(el) {
        var self = this;
        this.el = el; this.mode = el.getAttribute('data-maskview') || 'all';
        this.src = el.getAttribute('data-maskview-src');           // サーバから取り寄せる方式（HTML に実値を置かない）
        this.label = el.getAttribute('data-maskview-label') || '非表示の項目';
        this.key = el.getAttribute('data-maskview-key') || '';
        this.value = null; this.shown = false; this.timer = 0; this.req = 0;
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
    Item.prototype.take = function () {
        if (this.el.children.length) console.warn('MaskView: 中の要素は文字だけに置き換わります', this.el);
        var t = this.el.textContent.trim();
        this.masked = this.src ? t || rep(cfg.char, 5) : mask(t, this.mode, cfg.char);
        this.value = this.src ? null : t;
        this.shown = false; clearTimeout(this.timer);
        this.paint(this.masked, !t && !this.src ? 'empty' : 'masked');
    };
    Item.prototype.paint = function (text, state) {
        var el = this.el;
        this.state = state; this.painted = text;
        if (el.textContent !== text || el.children.length) el.textContent = text;
        el.setAttribute('data-maskview-state', state);
        if (state === 'empty') { el.removeAttribute('role'); el.removeAttribute('tabindex'); el.removeAttribute('aria-label'); return; }
        el.setAttribute('role', 'button'); el.tabIndex = 0;
        el.setAttribute('aria-label', state === 'shown' ? this.label + ' ' + text + ' 押すと隠します' : this.label + ' 押すと表示します');
    };
    Item.prototype.toggle = function () { if (this.shown || this.state === 'loading') this.hide(); else this.show(); };
    Item.prototype.show = function (quiet) {
        var self = this, id = ++this.req;
        if (this.shown || this.state === 'empty') return Promise.resolve();
        function reveal(v) {
            if (id !== self.req) return;                          // 取り寄せ中に伏せ直された
            self.shown = true; self.paint(v, 'shown');
            clearTimeout(self.timer);
            var a = self.el.getAttribute('data-maskview-seconds'), sec = a == null ? cfg.seconds : +a;
            if (sec > 0) self.timer = setTimeout(function () { self.hide(); }, sec * 1000);
            if (quiet !== 'print') {
                var d = { key: self.key, label: self.label, el: self.el };
                if (cfg.onReveal) cfg.onReveal(d);
                self.el.dispatchEvent(new CustomEvent('maskview:reveal', { bubbles: true, detail: d }));
            }
        }
        if (!this.src) { reveal(this.value); return Promise.resolve(); }
        this.paint(this.masked, 'loading');
        return window.fetch(this.src, { credentials: 'same-origin', cache: 'no-store', headers: { 'X-Requested-With': 'MaskView' } }).then(function (r) {
            if (!r.ok || r.redirected) throw new Error('HTTP ' + r.status + (r.redirected ? '（転送されました。ログイン切れの可能性）' : ''));
            return r.text();
        }).then(function (t) { reveal(t.trim()); }).catch(function (e) {
            if (id === self.req) { self.paint(self.masked, 'masked'); self.el.setAttribute('data-maskview-error', ''); }
            console.warn('MaskView: 取得できませんでした', e);
            self.el.dispatchEvent(new CustomEvent('maskview:error', { bubbles: true, detail: { key: self.key, error: e } }));
        });
    };
    Item.prototype.hide = function () {
        this.req++; clearTimeout(this.timer);
        if (this.state === 'empty') return;
        this.shown = false; this.paint(this.masked, 'masked');     // 取り寄せた値は手元に残さない
    };

    function live() { items = items.filter(function (x) { if (x.el.isConnected) return true; x.mo.disconnect(); clearTimeout(x.timer); delete x.el.__maskview; return false; }); return items; }
    function mount(el) { if (!el.__maskview) { el.__maskview = new Item(el); items.push(el.__maskview); } return el.__maskview; }
    function init(rootNode) {
        rootNode = rootNode || document;
        if (rootNode.matches && rootNode.matches('[data-maskview]')) mount(rootNode);
        Array.prototype.forEach.call(rootNode.querySelectorAll('[data-maskview]'), mount);
    }
    function within(scope) { var r = scope ? document.querySelector(scope) : null; return live().filter(function (x) { return !r || r.contains(x.el); }); }
    function showAll(scope) { return Promise.all(within(scope).map(function (x) { return x.show(); })); }
    function hideAll(scope) { within(scope).forEach(function (x) { x.hide(); }); syncButtons(); }
    // <button data-maskview-toggle="#範囲">
    function syncButtons() {
        Array.prototype.forEach.call(document.querySelectorAll('[data-maskview-toggle]'), function (b) {
            var on = within(b.getAttribute('data-maskview-toggle')).some(function (x) { return x.shown; });
            if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
        });
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-maskview-toggle]');
        if (!b) return;
        var s = b.getAttribute('data-maskview-toggle');
        if (within(s).some(function (x) { return x.shown; })) hideAll(s); else showAll(s).then(syncButtons);
    });
    if (cfg.hideOnBlur) {
        window.addEventListener('blur', function () { hideAll(); });
        document.addEventListener('visibilitychange', function () { if (document.hidden) hideAll(); });
    }
    var printed = [];
    window.addEventListener('beforeprint', function () {
        if (cfg.print === 'show') { printed = live().filter(function (x) { return !x.shown && !x.src; }); printed.forEach(function (x) { x.show('print'); }); }
        else hideAll();
    });
    window.addEventListener('afterprint', function () { printed.forEach(function (x) { x.hide(); }); printed = []; });

    function start() {
        init();
        new MutationObserver(function (list) {
            list.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.isConnected) init(n); }); });
            syncButtons();
        }).observe(document.body, { childList: true, subtree: true });
        syncButtons();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

    extend(api, { config: cfg, init: init, showAll: showAll, hideAll: hideAll, get: function (el) { return el.__maskview; } });
    return api;
});
