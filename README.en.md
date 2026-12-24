# MaskView

**Hide names and phone numbers on screen, and show them only when clicked.**

MaskView is a tiny, dependency-free JavaScript library that protects personal information on business screens (reception desks, offices, shared screens) from shoulder surfing. Values are masked by default, revealed on click, and masked again automatically after a few seconds. It can also fetch the real value from your server on demand, so the value never appears in the HTML.

[日本語](README.md) ・ **[Demo & docs (Japanese)](https://monou-jp.github.io/maskview/)**

![Masked list](docs/img/masked.png)

## Features

- Masking modes for names, phone numbers, emails, (Japanese) addresses, IDs and dates — plus your own
- Re-masks automatically after a timeout, when the window loses focus, or when <kbd>Esc</kbd> is pressed
- Optional server mode: the HTML contains only masked text; the value is fetched on click (permission checks and audit logging happen on your server)
- Events for reveal / hide / error (for audit logs)
- "Show / hide all" toggle buttons
- Masked when printing (by default)
- Keyboard and screen-reader friendly
- Follows DOM updates from React, Vue, etc.
- CSP (nonce) friendly, TypeScript definitions included
- No dependencies, one file

## Quick start

```html
<head>
  <script src="https://cdn.jsdelivr.net/gh/monou-jp/maskview@1.1.0/dist/maskview.min.js"></script>
</head>
<body>
  <span data-maskview="name" data-maskview-label="Name">Taro Yamada</span>
  <span data-maskview="tel" data-maskview-label="Phone">090-1234-5678</span>
  <button type="button" data-maskview-toggle>Show / hide</button>
</body>
```

Load it in `<head>` without `defer` so values are never visible before masking. Or install with `npm install github:monou-jp/maskview` and `import MaskView from 'maskview'`.

Try the example server (permission check + audit log, no dependencies):

```sh
git clone https://github.com/monou-jp/maskview.git && cd maskview
npm run example   # http://localhost:3000/
```

## Attributes

| Attribute | Default | Description |
|---|---|---|
| `data-maskview` | `all` | Masking mode (see below) |
| `data-maskview-label` | `非表示の項目` | Accessible name of the field; passed to events |
| `data-maskview-src` | – | URL to fetch the real value (plain text) from when clicked |
| `data-maskview-key` | – | Record ID passed to events (e.g. patient ID) |
| `data-maskview-seconds` | `10` | Seconds until re-masked; `0` = never automatically |
| `data-maskview-toggle` | – | On a button: selector of the area to toggle (empty = whole page) |

Modes: `all`, `name`, `initial`, `tel`, `email`, `address`, `date`, `id`, `first:N`, `last:N`. The mask length is fixed so the value's length is not leaked. Values that do not fit the mode, or unknown modes, are fully masked.

## Configuration & API

```js
window.MASKVIEW_CONFIG = {   // before maskview.js; later: MaskView.configure({...})
  char: '●', seconds: 10, hideOnBlur: true, hideKey: 'Escape', print: 'mask',
  timeout: 15, headers: null, allowCrossOrigin: false, nonce: null,
  onReveal: d => {}, onHide: d => {}, onError: d => {}
};

MaskView.mask('taro@example.jp', 'email');  // 't●●●●@example.jp' (works in Node.js too)
MaskView.showAll('#list'); MaskView.hideAll();
MaskView.get(el).show();
MaskView.addMode('zip', (s, c) => s.slice(0, 3) + '-' + c.repeat(4));
```

Events: `maskview:reveal`, `maskview:hide` (`detail.reason`), `maskview:error` (`detail.error`).

## Security notes

- **The default mode is shoulder-surfing protection only.** Real values are in the HTML and visible via view-source or devtools.
- To restrict who can see a value, use `data-maskview-src` and **check permissions on the server**. Record audit logs on the server, not in `onReveal` (client-side logs can be blocked).
- Server mode only fetches same-origin http(s) URLs by default, sends `X-Requested-With: MaskView`, uses `cache: 'no-store'`, and treats non-2xx responses and redirects as failures.

See [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## License

[BSD 3-Clause](LICENSE) © 門王 (monou.jp)
