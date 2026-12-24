# MaskView

[![CI](https://github.com/monou-jp/maskview/actions/workflows/ci.yml/badge.svg)](https://github.com/monou-jp/maskview/actions/workflows/ci.yml)
[![License: BSD-3-Clause](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](LICENSE)

**氏名や電話番号を伏せ、押したときだけ見せる JavaScript ライブラリ**

受付や事務所の画面を、横からのぞかれても個人情報が見えにくいようにします。押すと表示し、数秒後に自動で伏せます。サーバから取り寄せる方式と、閲覧記録にも対応します。

[English](README.en.md) ・ **[デモ・マニュアル](https://monou-jp.github.io/maskview/)**

![ふだんの表示](docs/img/masked.png)

## こんなときに

- 受付の画面が、来た人から見えてしまう
- 会議や研修で画面を映すとき、ほかの人の情報を隠したい
- マニュアル用の画面写真に、個人情報を写したくない
- 誰がいつ、誰の情報を見たかを記録したい

## 特徴

- 氏名・電話・メール・住所・番号・日付に合わせた伏せ方（独自の伏せ方も足せる）
- 一定時間たったとき、別の窓に移ったとき、<kbd>Esc</kbd> を押したときに自動で伏せる
- 実際の値を HTML に置かず、押したときにサーバから取る方式を選べる
- 表示・伏せ直し・失敗をイベントで受け取れる（閲覧記録に）
- まとめて表示・まとめて隠すボタン
- 既定では、伏せたまま印刷する
- キーボードと読み上げに対応
- React・Vue などで書き換わった値にも追従
- CSP（nonce）対応、TypeScript 型定義つき
- 依存ライブラリなし、1ファイル

## すぐ試す

```sh
git clone https://github.com/monou-jp/maskview.git
cd maskview
npm run example          # 見本サーバ → http://localhost:3000/
```

- `examples/basic.html` … ブラウザで開くだけで動く、いちばん簡単な例
- `examples/server/` … サーバから取り寄せる方式の見本（権限の確認と閲覧記録つき。Node.js 18 以上、依存なし）

![見本サーバ](docs/img/example-server.png)

## 導入

### 1. ファイルを用意する

どれか1つを選んでください。

| 方法 | 書き方 |
|---|---|
| ダウンロード | [Releases](https://github.com/monou-jp/maskview/releases) か [`dist/maskview.min.js`](dist/maskview.min.js) をサイトに置く |
| CDN | `https://cdn.jsdelivr.net/gh/monou-jp/maskview@1.1.0/dist/maskview.min.js` |
| npm | `npm install github:monou-jp/maskview` |

業務システムや、外部に接続できない環境では、ファイルを置く方法を使ってください。

### 2. 読み込んで、属性を書く

```html
<head>
  <script src="maskview.min.js"></script>   <!-- head の中。defer は付けない -->
</head>
<body>
  <span data-maskview="name" data-maskview-label="氏名">山田太郎</span>
  <span data-maskview="tel"  data-maskview-label="電話番号">090-1234-5678</span>
  <button type="button" data-maskview-toggle>表示を切り替える</button>
</body>
```

バンドラ（Vite・webpack など）では:

```js
import MaskView from 'maskview';   // 読み込んだ時点で、画面の [data-maskview] を伏せる
```

> body の最後や `defer` で読み込む場合は、自分の CSS に
> `[data-maskview]:not([data-maskview-state]){visibility:hidden}` を書くと、伏せる前の一瞬の表示を防げます。

## 指定できる属性

| 属性 | 既定値 | 内容 |
|---|---|---|
| `data-maskview` | `all` | 伏せ方（下の表）。この属性がある要素が対象 |
| `data-maskview-label` | `非表示の項目` | 読み上げ用の項目名。イベントにも渡す |
| `data-maskview-src` | なし | 押したときに値を取りに行く URL。本文（テキスト）を値として表示する |
| `data-maskview-key` | なし | 記録用の番号（患者番号など）。イベントに渡す |
| `data-maskview-seconds` | `10` | 自動で伏せるまでの秒数。`0` で自動では伏せない |
| `data-maskview-toggle` | なし | まとめて切り替えるボタンに付ける。値は範囲のセレクタ（空なら全体） |

## 伏せ方

| 伏せ方 | 元の値 | 結果 |
|---|---|---|
| `all` | なんでも | ●●●●● |
| `name` | 山田 太郎 | 山●●● |
| `initial` | 山田 太郎 | 山●● 太●● |
| `tel` | 090-1234-5678 | ●●●-●●●●-5678 |
| `email` | taro@example.jp | t●●●●@example.jp |
| `address` | 兵庫県丹波篠山市北新町41 | 兵庫県丹波篠山市●●●●● |
| `date` | 1985/04/01 ・ 昭和60年4月1日 | 1985/●●/●● ・ 昭和60年●●月●●日 |
| `id` | 00012345 | ●●●●345 |
| `first:N` / `last:N` | ABCDEFG（`first:2`） | AB●●●● |

伏せた長さは固定なので、文字数から推測されにくくなっています。形の合わない値・短すぎる値・書き間違えた伏せ方は、全部伏せます。

## JavaScript から使う

```js
window.MASKVIEW_CONFIG = {        // maskview.js より前に書く。後から変えるなら MaskView.configure({...})
  char: '●',               // 伏せ字
  seconds: 10,             // 自動で伏せるまでの秒数（0 で自動では伏せない）
  hideOnBlur: true,        // 別のタブや窓に移ったら伏せる
  hideKey: 'Escape',       // このキーで全部伏せる（null で無効）
  print: 'mask',           // 'mask': 伏せたまま印刷 / 'show': 印刷時だけ表示
  timeout: 15,             // data-maskview-src の取り寄せを諦める秒数
  headers: null,           // 取り寄せに付けるヘッダ（例: { Authorization: 'Bearer ...' }）
  allowCrossOrigin: false, // 別オリジンの data-maskview-src を許すか
  nonce: null,             // CSP の nonce（省略時は script 要素の nonce を使う）
  onReveal: d => navigator.sendBeacon('/log/reveal', new URLSearchParams({ key: d.key, item: d.label })),
  onHide: d => {},         // d.reason: 'user' | 'timer' | 'blur' | 'key' | 'print' | 'api'
  onError: d => {}         // d.error
};
```

| 関数 | 内容 |
|---|---|
| `MaskView.mask(value, mode, char?)` | 伏せた文字列を返す。**Node.js でも使える** |
| `MaskView.showAll(scope?)` / `hideAll(scope?)` | 範囲の中を全部表示する／伏せる。`scope` はセレクタか要素。見つからなければ何もしない |
| `MaskView.get(el)` | 要素ごとの操作（`.show()` `.hide()` `.toggle()` `.shown` `.state`） |
| `MaskView.init(root?)` | 指定範囲を伏せる（追加された要素は自動で伏せるので、ふつうは不要） |
| `MaskView.addMode(name, fn)` | 独自の伏せ方を足す |
| `MaskView.configure(config)` | 設定を後から変える |

```js
MaskView.mask('taro@example.jp', 'email');   // 't●●●●@example.jp'
MaskView.addMode('zip', (s, c) => s.slice(0, 3) + '-' + c.repeat(4));
// <span data-maskview="zip">669-2300</span>  →  669-●●●●
```

イベント（要素から発生し `document` まで伝わる。`e.detail` に `key` `label` `el`）:

| イベント | いつ | detail に加わるもの |
|---|---|---|
| `maskview:reveal` | 表示したとき | — |
| `maskview:hide` | 表示中のものを伏せたとき | `reason` |
| `maskview:error` | 取り寄せに失敗したとき | `error` |

見た目は CSS 変数 `--maskview-shown`・`--maskview-shown-fg`・`--maskview-error` と、属性 `data-maskview-state`（`masked` / `shown` / `loading` / `empty`）で変えられます。

## サーバから取り寄せる方式

![サーバから取り寄せる方式](docs/img/server-flow.svg)

```html
<span data-maskview data-maskview-src="/api/patients/12345/tel" data-maskview-label="電話番号">●●●-●●●●-1234</span>
```

- HTML には伏せた文字だけを書きます（Node.js なら `MaskView.mask()` でサーバ側で作れます）。
- 要求には `X-Requested-With: MaskView` ヘッダが付きます。サーバで確かめると、別サイトからの読み込みを防ぎやすくなります。
- Cookie は同じオリジンにだけ送り、キャッシュは使いません。2xx 以外やリダイレクト（ログイン切れ）は失敗として伏せたままにします。
- 既定では同じオリジンの http(s) URL だけを取りに行きます。
- 伏せ直したら、取り寄せた値は手元に残しません。

見本は [`examples/server/server.js`](examples/server/server.js) にあります。

## 注意点

- **ふつうの使い方は「のぞき見対策」です。** 実際の値は HTML に含まれるため、ソース表示や開発者ツールでは見えます。見せてはいけない人から守る用途には使えません。
- 権限で見せ分けたい場合は `data-maskview-src` を使い、**サーバ側で権限を確認して**ください。
- 閲覧記録を証跡にする場合は、`onReveal` ではなく、`data-maskview-src` の URL を処理するサーバ側で記録してください。ブラウザ側の記録は止められます。
- 中身は文字だけの要素に使ってください。リンクやアイコンは文字に置き換わります。
- JavaScript が無効な環境では、値がそのまま表示されます。

## 動作環境

Chrome・Edge・Firefox・Safari の最近の版。Internet Explorer では動きません。

## 開発

```sh
npm install
npm test            # テスト（Node.js 22 以上。jsdom でブラウザの動きも確かめる）
npm run build       # src/maskview.js → dist/ と docs/ を作る
npm run check:dist  # dist/ と docs/ が最新か確かめる
```

```
src/maskview.js        本体（ここを編集する）
types/maskview.d.ts    TypeScript 型定義
dist/                  配布用（npm run build で作る。直接編集しない）
docs/                  GitHub Pages（デモ・マニュアル）
examples/              試せる見本
test/                  テスト
scripts/build.mjs      ビルド
```

詳しくは [CONTRIBUTING.md](CONTRIBUTING.md) を、脆弱性の報告は [SECURITY.md](SECURITY.md) を見てください。変更履歴は [CHANGELOG.md](CHANGELOG.md) にあります。

## ライセンス

[BSD 3-Clause](LICENSE) © 門王 ([monou.jp](https://monou.jp))

ドキュメントの写真は [Unsplash](https://unsplash.com/license) のものです（撮影: Martha Dominguez de Gouveia、Bluestonex、Fiqih Alfarish）。
