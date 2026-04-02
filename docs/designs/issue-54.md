# Issue #54: heroセクションの改善 — ナビバーのスクロール連動表示/非表示 設計書

## 概要

スクロール方向に応じてナビゲーションバーを表示/非表示にする。ページトップでは常に表示、スクロールダウンで上方にスライドアウト、スクロールアップでスライドインする。これにより、HEROイメージ全体が初期表示時に見えるようになる。

## スコープ

- スクロールダウン時にナビバーを上方にスライドアウト（非表示）
- スクロールアップ時にナビバーをスライドイン（再表示）
- ページトップ付近（50px以内）では常に表示
- モバイルメニュー開放中はスクロールによる非表示を無効化
- `HomeHero.tsx` は変更不要（`fixed` ナビバーが消えれば自動的にヒーロー全体が露出）

## アーキテクチャ

```
[scrollY変化] → useNavVisibility (カスタムフック)
                  ├─ useScroll() で scrollY を取得
                  ├─ useMotionValueEvent で変化を検知
                  ├─ scrollY.getPrevious() で方向判定
                  └─ isNavVisible (boolean) を返す
                        ↓
              HomeNavigation (コンポーネント)
                  ├─ <motion.header animate={{ y: isNavVisible ? 0 : "-100%" }}>
                  └─ aria-hidden={!isNavVisible}
```

Framer Motion の `useScroll` + `useMotionValueEvent` を使用（CLAUDE.md 規約準拠：手動 scroll イベントリスナー禁止）。

## カスタムフック: `useNavVisibility`

**ファイル**: `src/hooks/useNavVisibility.ts`

**インターフェース**:

```typescript
function useNavVisibility(isMobileMenuOpen: boolean): boolean
```

**パラメータ**:

| パラメータ | 型 | 説明 |
|-----------|------|------|
| `isMobileMenuOpen` | `boolean` | モバイルメニューの開閉状態 |

**戻り値**: `boolean` — ナビバーを表示すべきかどうか

**ロジック**:

```typescript
"use client";

import { useState } from "react";
import { useScroll, useMotionValueEvent } from "framer-motion";

const SCROLL_THRESHOLD = 50;

export function useNavVisibility(isMobileMenuOpen: boolean): boolean {
  const { scrollY } = useScroll();
  const [isNavVisible, setIsNavVisible] = useState(true);

  useMotionValueEvent(scrollY, "change", (current: number) => {
    if (isMobileMenuOpen) return;

    const previous = scrollY.getPrevious() ?? 0;

    if (current < SCROLL_THRESHOLD) {
      setIsNavVisible(true);
    } else if (current > previous) {
      setIsNavVisible(false);
    } else {
      setIsNavVisible(true);
    }
  });

  return isNavVisible;
}
```

**状態遷移**:

| 条件 | 結果 |
|------|------|
| `isMobileMenuOpen === true` | 状態変更なし（ガード） |
| `current < 50` | `isNavVisible = true`（ページトップ付近は常に表示） |
| `current > previous`（スクロールダウン） | `isNavVisible = false`（非表示） |
| `current <= previous`（スクロールアップ） | `isNavVisible = true`（表示） |

**設計判断 — なぜカスタムフックに分離するか**:
- `HomeNavigation.tsx` のコンポーネントロジックが既に多い（言語切替、アクティブセクション、モバイルメニュー）
- `renderHook` でフック単体テストが可能になり、スクロールシミュレーションのテストが書きやすい
- `type:feature-m` として適切な構造分割

## HomeNavigation コンポーネント改修

**ファイル**: `src/components/home/HomeNavigation.tsx`

### 変更点

1. **import 追加**: `useNavVisibility` フックをインポート
2. **フック呼び出し**: `useNavVisibility(isMobileMenuOpen)` を追加
3. **`<header>` → `<motion.header>`**: アニメーション制御を追加
4. **アクセシビリティ**: `aria-hidden` 属性を追加

### 変更後のヘッダー要素

```tsx
<motion.header
  className="fixed top-0 left-0 w-full z-50"
  animate={{ y: isNavVisible ? 0 : "-100%" }}
  transition={{ duration: 0.3, ease: "easeInOut" }}
  aria-hidden={!isNavVisible}
>
  {/* 既存の内容はそのまま */}
</motion.header>
```

**ポイント**:
- `animate={{ y }}` で `translateY` のみアニメーション（パフォーマンス規約準拠：transform プロパティのみ）
- `transition: { duration: 0.3, ease: "easeInOut" }` で滑らかなスライド
- Framer Motion はデフォルトで `prefers-reduced-motion: reduce` を尊重するため追加対応不要
- `motion.header` は semantic HTML の `<header>` ロール (`role="banner"`) を維持する

## モック拡張

**ファイル**: `__mocks__/framer-motion.tsx`

`useMotionValueEvent` モックを追加する。デフォルトはノーオペレーション（既存テストに影響なし）。各テストファイルで `vi.mock` によりオーバーライドしてスクロールシミュレーションを行う。

```typescript
function useMotionValueEvent(
  _value: unknown,
  _event: string,
  _callback: (latest: number) => void
) {
  // テストではノーオペレーション
}
```

## テスト戦略

### useNavVisibility フックテスト (`src/hooks/useNavVisibility.test.ts`)

`useMotionValueEvent` のコールバックをキャプチャし、`act()` 内で手動呼び出しすることでスクロールをシミュレートする。

| # | テスト名 | 検証内容 |
|---|---------|---------|
| 1 | `初期状態でtrueを返す` | `renderHook` → `result.current === true` |
| 2 | `スクロールダウンでfalseを返す` | `scrollY` 変化（0→100） → `false` |
| 3 | `スクロールアップでtrueに戻る` | 変化（100→50） → `true` |
| 4 | `ページトップ付近(< 50px)では常にtrueを返す` | 変化（20→30、閾値以下） → `true` |
| 5 | `モバイルメニュー開放中はスクロールダウンしてもtrueのまま` | `isMobileMenuOpen=true` + ダウンスクロール → `true` |

### HomeNavigation コンポーネントテスト追加 (`src/components/home/HomeNavigation.test.tsx`)

| # | テスト名 | 検証内容 |
|---|---------|---------|
| 6 | `初期表示時にaria-hiddenがfalseである` | `aria-hidden="false"` の存在確認 |
| 7 | `motion.headerとしてレンダリングされる` | `fixed` クラス + `aria-hidden` 属性の両方を持つ |

**既存テストへの影響**: `useNavVisibility` がデフォルトで `true` を返すため、既存の9テストは全て影響なしで通過する。

## ファイル構成

```
__mocks__/
  framer-motion.tsx          ← 改修（useMotionValueEvent 追加）
src/
  hooks/
    useNavVisibility.ts      ← 新規
    useNavVisibility.test.ts ← 新規
  components/
    home/
      HomeNavigation.tsx      ← 改修
      HomeNavigation.test.tsx ← 改修（テスト2件追加）
```

## アクセシビリティ対応

| 対応項目 | 詳細 |
|---------|------|
| `prefers-reduced-motion` | Framer Motion がデフォルトで尊重。追加対応不要 |
| `aria-hidden` | 非表示時に `aria-hidden="true"` を付与。スクリーンリーダーが非表示ナビバーを読み上げることを防止 |
| キーボードナビゲーション | `y: "-100%"` は視覚的非表示のみで DOM 上は残る。大きな影響なし |
| セマンティクス | `motion.header` は `<header>` のロール (`role="banner"`) を維持 |

## パフォーマンス考慮

| 項目 | 評価 |
|------|------|
| アニメーション対象 | `translateY` のみ（GPU合成レイヤー、リフローなし） |
| CLS | ナビバーは `fixed` 配置のためドキュメントフローに影響なし。CLS 発生なし |
| スクロールイベント | `useMotionValueEvent` は Framer Motion 内部で最適化済み |

## リスク・注意点

| リスク | 対策 |
|--------|------|
| `scrollY.getPrevious()` の API 互換性 | `package.json`: `"framer-motion": "^12.38.0"` — v12 では利用可能。`?? 0` でフォールバック済み |
| `motion.header` のセマンティクス維持 | Framer Motion の `motion.*` はネイティブ要素をラップするため `role="banner"` は維持。既存テストで `getByRole("banner")` が通ることで保証 |
| 非表示時のフォーカストラップ | 現時点では `aria-hidden` のみ。必要に応じて後続で `inert` 属性を検討 |
| テストモック | `__mocks__/framer-motion.tsx` のデフォルトモックはノーオペレーション → 既存テストに影響なし |
