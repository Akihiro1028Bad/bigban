# 設計書: Issue #59 ホームページのヘッダーLogoをホームリンクにする

## 概要

ホームページのヘッダーに表示されているロゴ画像（デスクトップ: `yoko-neon.png`、モバイル: `mark-neon.png`）をクリックした際に、ホーム（`/`）へ遷移できるようにする。

## 変更対象ファイル

| ファイル | 変更種別 | 概要 |
|---|---|---|
| `src/components/home/HomeNavigation.tsx` | 変更 | ロゴ画像を `next/link` でラップしてホームへのリンクを追加 |
| `src/components/home/HomeNavigation.test.tsx` | 変更 | ロゴリンクのテストケースを追加 |

## 現状の実装

`HomeNavigation.tsx` のロゴ部分は、`<div>` でラップされた `<Image>` コンポーネントのみで構成されており、クリックしてもどこにも遷移しない。

```tsx
{/* Desktop: Logo */}
<div className="hidden md:block">
  <Image
    src="/logos/yoko-neon.png"
    alt="THE PICKLE BANG THEORY"
    width={180}
    height={40}
  />
</div>

{/* Mobile: Mark */}
<div className="block md:hidden">
  <Image
    src="/logos/mark-neon.png"
    alt="THE PICKLE BANG THEORY mark"
    width={40}
    height={40}
  />
</div>
```

## 変更後の設計

### `HomeNavigation.tsx`

`<div>` を `next/link` の `<Link href="/">` に置き換え、ロゴ画像全体をクリック可能なリンクにする。

```tsx
import Link from "next/link";

{/* Desktop: Logo */}
<Link href="/" className="hidden md:block" aria-label="ホームへ戻る">
  <Image
    src="/logos/yoko-neon.png"
    alt="THE PICKLE BANG THEORY"
    width={180}
    height={40}
  />
</Link>

{/* Mobile: Mark */}
<Link href="/" className="block md:hidden" aria-label="ホームへ戻る">
  <Image
    src="/logos/mark-neon.png"
    alt="THE PICKLE BANG THEORY mark"
    width={40}
    height={40}
  />
</Link>
```

**設計のポイント:**

- `next/link` を使用することで、クライアントサイドナビゲーションが有効になり、Next.js のプリフェッチ機能も活用できる
- `aria-label="ホームへ戻る"` を付与し、スクリーンリーダーに対してリンクの目的を明示する（アクセシビリティ対応）
- `className` はそれぞれ元の `<div>` が持っていた表示制御クラス（`hidden md:block` / `block md:hidden`）を引き継ぐ
- ホームページ上で既に `/` にいる場合も同様の動作（ページトップへのスクロールを伴う再読み込みなし）

### アクセシビリティ

- セマンティクス: `<a>` 要素（`Link` が内部で生成）を使用するため、`div + onClick` よりも適切
- キーボード操作: `<a>` はデフォルトでフォーカス可能・Enter キーで操作可能
- スクリーンリーダー: `aria-label` により「ホームへ戻る」と読み上げられる
- WCAG 2.1 AA: リンクの目的が `aria-label` で明確に示されており、適合

## テスト戦略

### ユニットテスト対象

**対象モジュール:** `src/components/home/HomeNavigation.test.tsx`

### TDDサイクル

1. **Red フェーズ:** ロゴ画像が `href="/"` を持つリンク要素でラップされていることを確認するテストを先に追加し、失敗させる
2. **Green フェーズ:** `next/link` でラップする最小実装でテストを通す
3. **Refactor フェーズ:** コードの整理と既存テストのグリーン維持を確認

### 追加テストケース

```tsx
it("デスクトップロゴがホームへのリンクになっている", () => {
  renderWithProvider(<HomeNavigation />);
  const logo = screen.getByAltText("THE PICKLE BANG THEORY");
  const logoLink = logo.closest("a");
  expect(logoLink).toBeInTheDocument();
  expect(logoLink).toHaveAttribute("href", "/");
});

it("モバイルマークがホームへのリンクになっている", () => {
  renderWithProvider(<HomeNavigation />);
  const mark = screen.getByAltText("THE PICKLE BANG THEORY mark");
  const markLink = mark.closest("a");
  expect(markLink).toBeInTheDocument();
  expect(markLink).toHaveAttribute("href", "/");
});

it("ロゴリンクにaria-labelが設定されている", () => {
  renderWithProvider(<HomeNavigation />);
  const homeLinks = screen.getAllByRole("link", { name: "ホームへ戻る" });
  expect(homeLinks.length).toBeGreaterThanOrEqual(1);
  homeLinks.forEach((link) => {
    expect(link).toHaveAttribute("href", "/");
  });
});
```

### 既存テストへの影響

以下の既存テストは変更後も引き続きパスする想定:

| テストケース | 影響 | 対応 |
|---|---|---|
| `ロゴ画像を表示する` | 影響なし（`alt` 属性は変更しない） | 変更不要 |
| `モバイル用マーク画像を表示する` | 影響なし | 変更不要 |
| `6つのデスクトップナビリンクと正しいhrefを表示する` | 影響なし | 変更不要 |
| その他全テスト | 影響なし | 変更不要 |

### テストカバレッジ目標

- **目標: 100%**（プロジェクト規約に準拠）
- 追加テストケースにより、ロゴリンクのレンダリング・属性・アクセシビリティを網羅

### モック設定

`next/link` のモックはテスト環境でそのまま使用可能（`<a>` タグとしてレンダリングされる）。追加のモック設定は不要。

## セキュリティ考慮事項

### 外部入力のバリデーション

- `href="/"` は静的な内部パスであり、外部入力に依存しない
- ユーザー入力をリンクパスに使用しないため、オープンリダイレクト等のリスクはない

### 秘密情報の管理

- 本変更は UI コンポーネントの修正のみであり、秘密情報（API キー、認証情報等）を扱わない

### エラーメッセージ

- `next/link` を使用したクライアントサイドナビゲーションであり、エラーメッセージで機密情報が露出するリスクはない

## 実装手順（implementフェーズ向け参考）

1. `HomeNavigation.test.tsx` に上記テストケース3件を追加し、テストが Red（失敗）であることを確認
2. `HomeNavigation.tsx` の import に `next/link` を追加
3. デスクトップロゴの `<div className="hidden md:block">` を `<Link href="/" className="hidden md:block" aria-label="ホームへ戻る">` に変更
4. モバイルマークの `<div className="block md:hidden">` を `<Link href="/" className="block md:hidden" aria-label="ホームへ戻る">` に変更
5. テストが Green（成功）になることを確認
6. `pnpm test` / `vitest` を実行してカバレッジ 100% を確認

## 影響範囲

- **影響ファイル数:** 2件（`HomeNavigation.tsx`、`HomeNavigation.test.tsx`）
- **他コンポーネントへの影響:** なし
- **破壊的変更:** なし（既存の動作を維持しつつ機能を追加）
- **パフォーマンスへの影響:** なし（`next/link` のプリフェッチにより微小な改善効果がある）
