# 変更履歴

このプロジェクトは [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## [1.1.0] - 2026-12-24

### 追加
- <kbd>Esc</kbd> キーで全部伏せる（設定 `hideKey`。`null` で無効）
- `maskview:hide` イベントと `onHide`（伏せ直した理由 `reason` つき）
- `onError` 設定
- `data-maskview-src` の取り寄せに、時間切れ（`timeout`、既定15秒）と追加ヘッダ（`headers`）
- `MaskView.addMode()` で独自の伏せ方を足せる
- `MaskView.configure()` で設定を後から変えられる
- CSP の nonce に対応（`nonce` 設定、または script 要素の nonce を自動で使う）
- `showAll()` / `hideAll()` に要素を渡せる。セレクタは一致したすべての範囲を対象にする
- TypeScript 型定義（`dist/maskview.d.ts`）
- 見本（`examples/basic.html`、権限の確認と閲覧記録つきの見本サーバ `examples/server/`）
- jsdom を使ったブラウザの動きのテスト、CI

### 修正
- **範囲のセレクタが見つからないとき、画面全体が表示されていた**のを、何もしないように修正
- `data-maskview-seconds` に数字以外を書くと、自動で伏せなくなっていたのを修正
- 書き間違えた伏せ方（`data-maskview="phone"` など）で、例外になり値がそのまま見えていたのを、全部伏せるように修正
- `onReveal` が例外を出すと、取り寄せた値が伏せられて失敗扱いになっていたのを修正
- 取り寄せ中にもう一度表示しようとすると、二重に取りに行っていたのを修正
- 取り寄せに失敗した印（`data-maskview-error`）が、次に成功しても残っていたのを修正
- 取り寄せ中に伏せたとき、通信を取り消すようにした
- フォームの中の切り替えボタンが、フォームを送信していたのを修正
- 表示中の項目が自動で伏せられたとき、切り替えボタンの `aria-pressed` が更新されないことがあったのを修正
- `MaskView.config.hideOnBlur` などを後から変えても効かなかったのを修正
- 設定で `null` を指定しても無視されていたのを修正
- 文字ノードを差し替えていたため、React・Vue などが後から値を更新できなかったのを修正
- `email`・`id` の伏せ方で、サロゲートペアの文字が壊れることがあったのを修正

### セキュリティ
- `data-maskview-src` は、既定で同じオリジンの http(s) URL だけを取りに行くようにした（`allowCrossOrigin` で許可できる）

### 変更
- ファイルの配置を `src/`（本体）と `dist/`（配布用）に分けた。CDN の URL は `.../dist/maskview.min.js` になる

## [1.0.0] - 2026-12-24

- 最初の公開

[1.1.0]: https://github.com/monou-jp/maskview/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/monou-jp/maskview/releases/tag/v1.0.0
