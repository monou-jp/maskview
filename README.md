# MaskView

**氏名や電話番号を伏せ、押したときだけ見せるライブラリ**

受付や事務所の画面を、横からのぞかれても個人情報が見えにくいようにします。押すと表示し、数秒後に自動で伏せます。サーバから取り寄せる方式と、閲覧記録の送信にも対応します。

![ふだんの表示](docs/img/masked.png)

## こんなときに

- 受付の画面が、来た人から見えてしまう
- 画面を見せながら説明するとき、ほかの人の情報を隠したい
- 画面写真を撮るときに、個人情報を伏せたい
- 誰がいつ見たかを記録したい

## デモ・マニュアル

[https://monou-jp.github.io/maskview/](https://monou-jp.github.io/maskview/)

手元で確認する場合は、`docs/index.html` をブラウザで開いてください。

## 特徴

- 氏名・電話・メール・住所・番号・日付に合わせた伏せ方
- 一定時間たったとき、別の窓に移ったときに自動で伏せる
- 実際の値をHTMLに置かず、押したときにサーバから取る方式を選べる
- いつ誰の何を見たか、の記録を送るためのイベント
- まとめて表示・まとめて隠すボタン
- 既定では、伏せたまま印刷する
- キーボードと読み上げに対応
- 依存ライブラリなし、1ファイル（圧縮版は約7KB）

## 使い方の流れ

![使い方の流れ](docs/img/flow.svg)

## 使い方

```html
<script src="maskview.js"></script>   <!-- head の中。defer は付けない -->

<span data-maskview="name" data-maskview-label="氏名">山田太郎</span>
<span data-maskview="tel"  data-maskview-label="電話番号">090-1234-5678</span>
<button data-maskview-toggle>表示を切り替える</button>
```

圧縮版を使う場合は、`maskview.min.js` に読み替えてください。

CDN から読み込む場合:

```html
<script src="https://cdn.jsdelivr.net/gh/monou-jp/maskview@1.0.0/maskview.min.js"></script>
```

## 画面の例

### 氏名を押したとき

![氏名を押したとき](docs/img/shown.png)

## 指定できる項目

| 指定 | 既定値 | 内容 |
|---|---|---|
| `data-maskview` | `all` | 伏せ方（下の表） |
| `data-maskview-label` | `非表示の項目` | 読み上げ用の項目名 |
| `data-maskview-src` | なし | 押したときに値を取るURL。本文（テキスト）を値として表示する |
| `data-maskview-key` | なし | 記録用の番号。患者番号などをイベントに渡す |
| `data-maskview-seconds` | `10` | 自動で伏せるまでの秒数。`0` で伏せない |
| `data-maskview-toggle`（button） | なし | 範囲のセレクタ。空なら全体を切り替える |

## JavaScript から使う

```js
window.MASKVIEW_CONFIG = {          // maskview.js より前に書く
  seconds: 10, hideOnBlur: true, print: 'mask', char: '●',
  onReveal: d => navigator.sendBeacon('/log/reveal', new URLSearchParams({ key: d.key, item: d.label }))
};

MaskView.mask('taro@example.jp', 'email');   // 't●●●●@example.jp'
MaskView.showAll('#list'); MaskView.hideAll();
```

| 伏せ方 | 例 |
|---|---|
| `all` | ●●●●● |
| `name` / `initial` | 山●●● / 山●● 太●● |
| `tel` | ●●●-●●●●-5678 |
| `email` | t●●●●@example.jp |
| `address` | 兵庫県丹波篠山市●●●●● |
| `date` | 1985/●●/●● |
| `id` | ●●●●345 |
| `first:2` / `last:4` | 先頭・末尾の指定した文字数だけ残す |

## 注意点

- **通常の使い方は「のぞき見対策」です。** 実際の値はHTMLに含まれるため、ソース表示や開発者ツールでは見えます。見せてはいけない人から守る用途には使えません。
- 権限で見せ分けたい場合は `data-maskview-src` を使い、**サーバ側で権限を確認して**ください。HTMLには伏せた文字だけを出します。
- 閲覧記録を証跡にする場合は、`onReveal` ではなく、`data-maskview-src` のURLを処理するサーバ側で記録してください。ブラウザ側の記録は止められます。
- 中身は文字だけの要素に使ってください。リンクやアイコンは文字に置き換わります。
- JavaScriptが無効な環境では、値がそのまま表示されます。

## 動作環境

Chrome・Edge・Firefox・Safari の最近の版を想定しています。Internet Explorer では動きません。
動作確認は Chromium で行っています。ほかのブラウザで使う場合は、公開前に確認してください。

## テスト

```
npm test
```

Node.js 18 以降で動きます。

## ライセンス

[BSD 3-Clause License](LICENSE)

制作: [門王](https://monou.jp)
