# Issue #54: heroセクションの改善 — ナビバーのスクロール連動表示/非表示 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** スクロール方向に応じてナビゲーションバーを表示/非表示にする。ページトップでは常に表示、スクロールダウンで上方にスライドアウト、スクロールアップでスライドインする。これにより、HEROイメージ全体が初期表示時に見える。

**Architecture:** Framer Motion の `useScroll` + `useMotionValueEvent` でスクロール方向を検知し、`motion.header` の `animate={{ y }}` でスライド制御する。ロジックはカスタムフック `useNavVisibility` に分離。

**Tech Stack:** Framer Motion v12 (`useScroll`, `useMotionValueEvent`, `motion.header`), React (`useState`), Vitest + React Testing Library

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `__mocks__/framer-motion.tsx` | Modify | `useMotionValueEvent` モックを追加 |
| `src/hooks/useNavVisibility.ts` | Create | スクロール方向検知＋表示状態管理カスタムフック |
| `src/hooks/useNavVisibility.test.ts` | Create | フックのユニットテスト（5件） |
| `src/components/home/HomeNavigation.tsx` | Modify | `<header>` → `<motion.header>` へ変更、`useNavVisibility` 導入 |
| `src/components/home/HomeNavigation.test.tsx` | Modify | スクロール連動テストケース追加（2件） |

### 変更不要ファイル

- **`HomeHero.tsx`**: 現状 `min-h-screen` でフルスクリーン表示。ナビバーは `fixed` + `bg-deep-black/80`（半透明）のため、ナビバーが消えればヒーロー全体が自動的に露出する。変更不要。

---

## 設計判断

### なぜカスタムフックに分離するか
- `HomeNavigation.tsx` のコンポーネントロジックが既に多い（言語切替、アクティブセクション、モバイルメニュー）
- `renderHook` でフック単体テストが可能になり、スクロールシミュレーションのテストが書きやすい
- `type:feature-m` として適切な構造分割

### なぜ `useMotionValueEvent` を使うか
- CLAUDE.md 規約: 「手動 scroll イベントリスナー禁止」「`useScroll` + `useTransform` chain」
- `useMotionValueEvent` は Framer Motion v12 の推奨パターンで、`scrollY` の変化をコールバックで受け取れる
- `useTransform` よりも方向判定（前回値との比較）に適している

### `scrollY.getPrevious()` の安全性
- `package.json`: `"framer-motion": "^12.38.0"` — v12 では `getPrevious()` API が利用可能

---

## Task 1: framer-motion モック拡張

**Files:**
- Modify: `__mocks__/framer-motion.tsx`

- [ ] **Step 1: `useMotionValueEvent` モックを追加**

`__mocks__/framer-motion.tsx` に以下を追加する:

1. `useMotionValueEvent` 関数を追加（デフォルトはノーオペレーション）:

```typescript
function useMotionValueEvent(
  _value: unknown,
  _event: string,
  _callback: (latest: number) => void
) {
  // テストではノーオペレーション（個別テストでvi.mockによりオーバーライド）
}
```

2. export 文に `useMotionValueEvent` を追加:

```typescript
// Before
export { motion, AnimatePresence, useScroll, useTransform, useInView, useMotionValue };

// After
export { motion, AnimatePresence, useScroll, useTransform, useInView, useMotionValue, useMotionValueEvent };
```

- [ ] **Step 2: 既存テストが壊れていないことを確認**

Run: `npx vitest run`
Expected: ALL PASS（既存テスト全件通過）

---

## Task 2: useNavVisibility フックのテスト作成（Red フェーズ）

**Files:**
- Create: `src/hooks/useNavVisibility.test.ts`

- [ ] **Step 3: テストファイルを作成（5件のテストケース）**

`src/hooks/useNavVisibility.test.ts` を以下の内容で作成する:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

// scrollY モックオブジェクト
const mockScrollY = {
  get: vi.fn(() => 0),
  getPrevious: vi.fn(() => 0),
};

// useMotionValueEvent のコールバックをキャプチャ
let capturedCallback: ((value: number) => void) | null = null;

vi.mock("framer-motion", async () => {
  const actual = await vi.importActual("framer-motion");
  return {
    ...(actual as Record<string, unknown>),
    useScroll: () => ({ scrollY: mockScrollY }),
    useMotionValueEvent: (
      _value: unknown,
      _event: string,
      callback: (value: number) => void
    ) => {
      capturedCallback = callback;
    },
  };
});

// フックの遅延インポート（モック設定後）
const { useNavVisibility } = await import("./useNavVisibility");

describe("useNavVisibility", () => {
  beforeEach(() => {
    capturedCallback = null;
    mockScrollY.get.mockReturnValue(0);
    mockScrollY.getPrevious.mockReturnValue(0);
  });

  it("初期状態でtrueを返す", () => {
    const { result } = renderHook(() => useNavVisibility(false));
    expect(result.current).toBe(true);
  });

  it("スクロールダウンでfalseを返す", () => {
    const { result } = renderHook(() => useNavVisibility(false));

    act(() => {
      mockScrollY.getPrevious.mockReturnValue(0);
      capturedCallback?.(100);
    });

    expect(result.current).toBe(false);
  });

  it("スクロールアップでtrueに戻る", () => {
    const { result } = renderHook(() => useNavVisibility(false));

    // まず下にスクロール
    act(() => {
      mockScrollY.getPrevious.mockReturnValue(0);
      capturedCallback?.(100);
    });
    expect(result.current).toBe(false);

    // 上にスクロール
    act(() => {
      mockScrollY.getPrevious.mockReturnValue(100);
      capturedCallback?.(50);
    });
    expect(result.current).toBe(true);
  });

  it("ページトップ付近(< 50px)では常にtrueを返す", () => {
    const { result } = renderHook(() => useNavVisibility(false));

    // 一度下にスクロール
    act(() => {
      mockScrollY.getPrevious.mockReturnValue(0);
      capturedCallback?.(100);
    });
    expect(result.current).toBe(false);

    // ページトップ付近に戻る（下方向の動きでも表示される）
    act(() => {
      mockScrollY.getPrevious.mockReturnValue(20);
      capturedCallback?.(30);
    });
    expect(result.current).toBe(true);
  });

  it("モバイルメニュー開放中はスクロールダウンしてもtrueのまま", () => {
    const { result } = renderHook(() => useNavVisibility(true));

    act(() => {
      mockScrollY.getPrevious.mockReturnValue(0);
      capturedCallback?.(100);
    });

    expect(result.current).toBe(true);
  });
});
```

- [ ] **Step 4: テスト実行し、全件失敗を確認**

Run: `npx vitest run src/hooks/useNavVisibility.test.ts`
Expected: FAIL（`useNavVisibility` モジュールが存在しない）

---

## Task 3: useNavVisibility フック実装（Green フェーズ）

**Files:**
- Create: `src/hooks/useNavVisibility.ts`

- [ ] **Step 5: フック本体を実装**

`src/hooks/useNavVisibility.ts` を以下の内容で作成する:

```typescript
"use client";

import { useState } from "react";
import { useScroll, useMotionValueEvent } from "framer-motion";

const SCROLL_THRESHOLD = 50;

export function useNavVisibility(isMobileMenuOpen: boolean): boolean {
  const { scrollY } = useScroll();
  const [isNavVisible, setIsNavVisible] = useState(true);

  useMotionValueEvent(scrollY, "change", (current: number) => {
    // モバイルメニュー開放中はスクロールによる非表示を無視
    if (isMobileMenuOpen) return;

    const previous = scrollY.getPrevious() ?? 0;

    if (current < SCROLL_THRESHOLD) {
      // ページトップ付近では常に表示
      setIsNavVisible(true);
    } else if (current > previous) {
      // スクロールダウン → 非表示
      setIsNavVisible(false);
    } else {
      // スクロールアップ → 表示
      setIsNavVisible(true);
    }
  });

  return isNavVisible;
}
```

- [ ] **Step 6: テスト実行し、全件通過を確認**

Run: `npx vitest run src/hooks/useNavVisibility.test.ts`
Expected: ALL PASS（5 tests）

- [ ] **Step 7: コミット**

```bash
git add __mocks__/framer-motion.tsx src/hooks/useNavVisibility.ts src/hooks/useNavVisibility.test.ts
git commit -m "feat(nav): add useNavVisibility hook for scroll-based visibility"
```

---

## Task 4: HomeNavigation テスト追加（Red フェーズ）

**Files:**
- Modify: `src/components/home/HomeNavigation.test.tsx`

- [ ] **Step 8: スクロール連動テストケースを追加（2件）**

`src/components/home/HomeNavigation.test.tsx` の `describe` ブロック末尾に以下のテストを追加する:

```typescript
  it("初期表示時にaria-hiddenがfalseである", () => {
    renderWithProvider(<HomeNavigation />);
    const header = screen.getByRole("banner");
    expect(header).toHaveAttribute("aria-hidden", "false");
  });

  it("motion.headerとしてレンダリングされる（animate属性を持つ）", () => {
    renderWithProvider(<HomeNavigation />);
    const header = screen.getByRole("banner");
    // motion.header は通常の header としてレンダリングされるが、
    // fixed クラスと aria-hidden 属性の両方を持つことを検証
    expect(header).toBeInTheDocument();
    expect(header.className).toContain("fixed");
    expect(header).toHaveAttribute("aria-hidden");
  });
```

- [ ] **Step 9: テスト実行し、新規2件の失敗を確認**

Run: `npx vitest run src/components/home/HomeNavigation.test.tsx`
Expected: 新規2テストが FAIL（現在の `<header>` には `aria-hidden` 属性がない）、既存9テストは PASS

---

## Task 5: HomeNavigation コンポーネント変更（Green フェーズ）

**Files:**
- Modify: `src/components/home/HomeNavigation.tsx`

- [ ] **Step 10: import 文に `useNavVisibility` を追加**

`src/components/home/HomeNavigation.tsx` の import セクションを変更:

```typescript
// Before (line 5)
import { motion, AnimatePresence } from "framer-motion";

// After
import { motion, AnimatePresence } from "framer-motion";
import { useNavVisibility } from "@/hooks/useNavVisibility";
```

- [ ] **Step 11: コンポーネント内に `useNavVisibility` を追加**

`HomeNavigation` 関数内、`useState` の後に追加:

```typescript
// Before (line 23)
const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

// After
const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
const isNavVisible = useNavVisibility(isMobileMenuOpen);
```

- [ ] **Step 12: `<header>` を `<motion.header>` に変更**

```tsx
// Before (line 40-41)
    <header className="fixed top-0 left-0 w-full z-50">

// After
    <motion.header
      className="fixed top-0 left-0 w-full z-50"
      animate={{ y: isNavVisible ? 0 : "-100%" }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      aria-hidden={!isNavVisible}
    >
```

閉じタグも変更:

```tsx
// Before (line 161)
    </header>

// After
    </motion.header>
```

- [ ] **Step 13: テスト実行し、全件通過を確認**

Run: `npx vitest run src/components/home/HomeNavigation.test.tsx`
Expected: ALL PASS（11 tests — 既存9件 + 新規2件）

- [ ] **Step 14: 全テスト実行で他への影響なしを確認**

Run: `npx vitest run`
Expected: ALL PASS

- [ ] **Step 15: コミット**

```bash
git add src/components/home/HomeNavigation.tsx src/components/home/HomeNavigation.test.tsx
git commit -m "feat(nav): hide navbar on scroll down, show on scroll up

Closes #54"
```

---

## Task 6: 手動ビジュアル確認

- [ ] **Step 16: ブラウザで動作確認**

Run: `npm run dev`

確認項目:
1. ページロード直後: ナビバーが表示されている
2. 下にスクロール: ナビバーが上方にスライドアウトし、HEROイメージ全体が見える
3. 上にスクロール: ナビバーがスライドインして再表示される
4. ページトップ付近（50px以内）: ナビバーが常に表示される
5. モバイル表示: ハンバーガーメニューを開いた状態でスクロールしてもナビバーが消えない
6. モバイルメニュー内のリンククリック: メニューが閉じてナビゲーションが正常に動作する
7. `prefers-reduced-motion: reduce` 設定時: アニメーションが無効化される（Framer Motion デフォルト動作）

---

## リスク・注意点

| リスク | 対策 |
|--------|------|
| `motion.header` が semantic HTML の `<header>` ロールを保持するか | Framer Motion の `motion.*` はネイティブ要素をラップするため `role="banner"` は維持される。既存テスト「固定配置である」で `getByRole("banner")` が通ることで保証 |
| 非表示時のタブキーフォーカス問題 | `aria-hidden="true"` + `y: "-100%"` で視覚的に隠す。DOM上は残るためキーボードナビには大きな影響なし。必要に応じて後続で `inert` 属性を検討 |
| CLS（Cumulative Layout Shift）への影響 | ナビバーは `fixed` 配置のためドキュメントフローに影響なし。CLS 発生なし |
| テストでの `useMotionValueEvent` モック | `__mocks__/framer-motion.tsx` のデフォルトモックはノーオペレーション → 既存テストに影響なし。`useNavVisibility.test.ts` では `vi.mock` でオーバーライド |
