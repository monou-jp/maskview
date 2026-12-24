// Type definitions for MaskView 1.1
// https://github.com/monou-jp/maskview

declare namespace MaskView {
  /** 組み込みの伏せ方。`first:N` / `last:N` も使える */
  type BuiltinMode = 'all' | 'name' | 'initial' | 'tel' | 'email' | 'id' | 'address' | 'date';
  type Mode = BuiltinMode | `first:${number}` | `last:${number}` | (string & {});

  /** 伏せ方の関数。s は前後の空白を除いた値、c は伏せ字 */
  type ModeFunction = (s: string, c: string) => string;

  /** 伏せ直した理由 */
  type HideReason = 'user' | 'timer' | 'blur' | 'key' | 'print' | 'api';

  interface Detail {
    /** data-maskview-key の値 */
    key: string;
    /** data-maskview-label の値 */
    label: string;
    el: HTMLElement;
  }
  interface HideDetail extends Detail { reason: HideReason }
  interface ErrorDetail extends Detail { error: unknown }

  interface Config {
    /** 伏せ字（既定 '●'） */
    char?: string;
    /** 表示してから伏せ直すまでの秒数。0 で自動では伏せない（既定 10） */
    seconds?: number;
    /** 別のタブや窓に移ったら伏せる（既定 true） */
    hideOnBlur?: boolean;
    /** このキーを押すと全部伏せる。null で無効（既定 'Escape'） */
    hideKey?: string | null;
    /** 'mask': 伏せたまま印刷 / 'show': 印刷時だけ表示（既定 'mask'） */
    print?: 'mask' | 'show';
    /** data-maskview-src の取り寄せを諦めるまでの秒数。0 で無制限（既定 15） */
    timeout?: number;
    /** data-maskview-src の取り寄せに付けるヘッダ */
    headers?: Record<string, string> | null;
    /** data-maskview-src に別オリジンの URL を許すか（既定 false） */
    allowCrossOrigin?: boolean;
    /** CSP の nonce。省略時は読み込んだ script 要素の nonce を使う */
    nonce?: string | null;
    onReveal?: ((d: Detail) => void) | null;
    onHide?: ((d: HideDetail) => void) | null;
    onError?: ((d: ErrorDetail) => void) | null;
  }

  interface Item {
    readonly el: HTMLElement;
    readonly shown: boolean;
    readonly state: 'masked' | 'shown' | 'loading' | 'empty';
    show(): Promise<void>;
    hide(): void;
    toggle(): void;
  }

  /** 範囲。セレクタ（一致したすべて）か要素。省略で画面全体 */
  type Scope = string | Element | Document | DocumentFragment | null | undefined;

  interface API {
    readonly version: string;
    /** 値を伏せた文字列を返す（Node.js でも使える） */
    mask(value: unknown, mode?: Mode, char?: string): string;
    readonly modes: Record<string, ModeFunction>;
    /** 独自の伏せ方を足す */
    addMode(name: string, fn: ModeFunction): API;
    // 以下はブラウザでのみ使える（Node.js で require したときは undefined）
    readonly config: Required<Config>;
    configure(config: Config): API;
    init(root?: Element | Document): void;
    showAll(scope?: Scope): Promise<void[]>;
    hideAll(scope?: Scope): void;
    get(el: Element): Item | undefined;
  }
}

declare const MaskView: MaskView.API;

declare global {
  interface Window {
    MaskView: MaskView.API;
    MASKVIEW_CONFIG?: MaskView.Config;
  }
  interface HTMLElementEventMap {
    'maskview:reveal': CustomEvent<MaskView.Detail>;
    'maskview:hide': CustomEvent<MaskView.HideDetail>;
    'maskview:error': CustomEvent<MaskView.ErrorDetail>;
  }
  interface DocumentEventMap {
    'maskview:reveal': CustomEvent<MaskView.Detail>;
    'maskview:hide': CustomEvent<MaskView.HideDetail>;
    'maskview:error': CustomEvent<MaskView.ErrorDetail>;
  }
}

export = MaskView;
