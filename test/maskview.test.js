// 伏せ方（Node.js 単体で確かめる）
const test = require('node:test'), assert = require('node:assert/strict');
const MaskView = require('../src/maskview.js');
const { mask } = MaskView;

test('伏せ方', () => {
  const t = [['山田太郎', 'name', '山●●●'], ['山田 太郎', 'initial', '山●● 太●●'], ['090-1234-5678', 'tel', '●●●-●●●●-5678'], ['taro@example.jp', 'email', 't●●●●@example.jp'], ['00012345', 'id', '●●●●345'], ['1985/04/01', 'date', '1985/●●/●●'], ['昭和60年4月1日', 'date', '昭和60年●●月●●日'],
    ['兵庫県丹波篠山市北新町41', 'address', '兵庫県丹波篠山市●●●●●'], ['大阪府大阪市北区梅田1-1', 'address', '大阪府大阪市北区●●●●●'], ['京都府京都市中京区1', 'address', '京都府京都市中京区●●●●●'], ['神奈川県足柄下郡箱根町1', 'address', '神奈川県足柄下郡箱根町●●●●●'], ['東京都千代田区1', 'address', '東京都千代田区●●●●●'], ['梅田1-1', 'address', '●●●●●'],
    ['ABCDEFG', 'last:4', '●●●●DEFG'], ['ABCDEFG', 'first:2', 'AB●●●●'], ['𠮷田', 'name', '𠮷●●●'], ['秘密', '', '●●●●●'],
    ['𠮷田@example.jp', 'email', '𠮷●●●●@example.jp'], ['ＡＢ𠮷𠮷𠮷𠮷', 'id', '●●●●𠮷𠮷𠮷'], ['R5.4.1', 'date', 'R5.●●.●●']];
  for (const [v, m, e] of t) assert.equal(mask(v, m), e, `${v} (${m})`);
});

test('短い値・形の違う値が見えてしまわない', () => {
  assert.equal(mask('123', 'id'), '●●●●●'); assert.equal(mask('123', 'last:4'), '●●●●●'); assert.equal(mask('1234', 'tel'), '●●●●●'); assert.equal(mask('不明', 'date'), '●●●●●'); assert.equal(mask('abc', 'email'), '●●●●●'); assert.equal(mask('', 'name'), ''); assert.equal(mask(null), ''); assert.throws(() => mask('a', 'toString'));
});

test('伏せ字を変えられる', () => {
  assert.equal(mask('090-1234-5678', 'tel', '*'), '***-****-5678');
});

test('独自の伏せ方', () => {
  MaskView.addMode('zip', (s, c) => s.slice(0, 3) + '-' + c.repeat(4));
  assert.equal(mask('669-2300', 'zip'), '669-●●●●');
  MaskView.addMode('broken', () => 123);
  assert.equal(mask('abc', 'broken'), '●●●●●');      // 文字以外を返したら全部伏せる
  assert.throws(() => MaskView.addMode('first', () => ''));
  assert.throws(() => MaskView.addMode('x y', () => ''));
  assert.throws(() => MaskView.addMode('ok', 'not a function'));
});

test('Node.js では画面用の関数を持たない', () => {
  assert.equal(typeof MaskView.showAll, 'undefined');
  assert.match(MaskView.version, /^\d+\.\d+\.\d+$/);
});

test('配布用ファイルが src と同じ版である', () => {
  const pkg = require('../package.json');
  assert.equal(MaskView.version, pkg.version);
  const min = require('../dist/maskview.min.js');
  assert.equal(min.version, pkg.version);
  assert.equal(min.mask('090-1234-5678', 'tel'), '●●●-●●●●-5678');
});
