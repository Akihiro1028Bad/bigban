# 実装計画: Issue #59 ホームページのヘッダーLogoをホームリンクにする

## 概要

ホームページのヘッダーロゴ（デスクトップ: `yoko-neon.png`、モバイル: `mark-neon.png`）をクリックした際に、ホーム（`/`）へ遷移できるようにする。

## 変更ファイル一覧

| ファイル | 変更種別 |
|---|---|
| `src/components/home/HomeNavigation.test.tsx` | 変更（テストケース追加・TDD Red フェーズ） |
| `src/components/home/HomeNavigation.tsx` | 変更（`next/link` でロゴをラップ・TDD Green フェーズ） |

## サブタスク

### subtask-1: ロゴリンクのテスト追加と実装
- files: [`src/components/home/HomeNavigation.test.tsx`, `src/components/home/HomeNavigation.tsx`]
- depends_on: []
- description: |
    TDD サイクル（Red → Green → Refactor）に従い、以下の順序で作業を行う。

    **Red フェーズ（先にテストを追加）**

    `HomeNavigation.test.tsx` に以下の 3 テストケースを追加し、テストが失敗することを確認する:

    1. `デスクトップロゴがホームへのリンクになっている`
       - `alt="THE PICKLE BANG THEORY"` の画像を取得
       - `closest("a")` で親リンク要素を確認
       - `href="/"` を持つことをアサート

    2. `モバイルマークがホームへのリンクになっている`
       - `alt="THE PICKLE BANG THEORY mark"` の画像を取得
       - `closest("a")` で親リンク要素を確認
       - `href="/"` を持つことをアサート

    3. `ロゴリンクにaria-labelが設定されている`
       - `getAllByRole("link", { name: "ホームへ戻る" })` でリンクを取得
       - 1 件以上存在することを確認
       - 全リンクが `href="/"` を持つことをアサート

    **Green フェーズ（最小実装）**

    `HomeNavigation.tsx` を以下のように変更する:

    1. `import Link from "next/link"` を追加（import 順: React → third-party → `@/` alias の順に従い、`next/image` の直後）

    2. デスクトップロゴの `<div className="hidden md:block">` を以下に置き換える:
       ```tsx
       <Link href="/" className="hidden md:block" aria-label="ホームへ戻る">
       ```

    3. モバイルマークの `<div className="block md:hidden">` を以下に置き換える:
       ```tsx
       <Link href="/" className="block md:hidden" aria-label="ホームへ戻る">
       ```

    **Refactor フェーズ**

    - 既存テスト全件がグリーンのままであることを確認
    - コードの整理（不要な空行・スタイルの確認）

    **アクセシビリティ要件**
    - `aria-label="ホームへ戻る"` により WCAG 2.1 AA 適合
    - `<Link>` が内部で `<a>` タグを生成するため、キーボード操作・スクリーンリーダー対応が自動的に確保される

    **注意事項**
    - `next/link` のモックは既存テスト環境でそのまま `<a>` タグとしてレンダリングされるため、追加モック設定不要
    - 既存テスト（ロゴ表示・モバイルマーク表示・ナビリンク・ハンバーガーメニュー等）への影響なし
