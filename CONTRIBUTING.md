# 貢献のしかた

不具合の報告・提案・プルリクエストを歓迎します。

## 不具合の報告・提案

[Issues](https://github.com/monou-jp/maskview/issues) から、テンプレートに沿って書いてください。
**脆弱性は Issue に書かず、[SECURITY.md](SECURITY.md) の方法で連絡してください。**

報告に実在の個人情報を含めないでください（例には `見本 太郎` や `example.jp` などを使ってください）。

## 開発の準備

Node.js 22 以上が必要です。

```sh
git clone https://github.com/monou-jp/maskview.git
cd maskview
npm install
npm test
```

## ファイルの配置

| 場所 | 内容 |
|---|---|
| `src/maskview.js` | 本体。**変更はここに** |
| `types/maskview.d.ts` | TypeScript 型定義 |
| `dist/` | 配布用。`npm run build` で作る（直接編集しない） |
| `docs/` | GitHub Pages。`docs/maskview*.js` も `npm run build` で作る |
| `examples/` | 見本 |
| `test/` | テスト（`*.test.js`） |

## プルリクエストの前に

1. `npm test` が通ること
2. `npm run build` を実行し、`dist/` と `docs/` の変更も含めること（CI で `npm run check:dist` を確かめます）
3. 動きを変えた場合は、テストと `README.md`・`docs/index.html` を更新すること
4. `CHANGELOG.md` の先頭に変更を書くこと

## 方針

- 依存ライブラリを増やさない。ブラウザでは `<script>` 1つで動くこと
- **迷ったら伏せる側に倒す**（形の合わない値・設定の誤りで、値が見えてしまわないように）
- 要素の中身は `textContent` / 文字ノードだけで扱い、`innerHTML` は使わない

## リリース（管理者向け）

1. `package.json` と `src/maskview.js`（先頭のコメントと `VERSION`）、`types/maskview.d.ts` の版を上げる
2. `npm run build && npm test`
3. `CHANGELOG.md` を更新してコミット
4. `git tag vX.Y.Z && git push --tags`（GitHub Actions がリリースを作ります）
