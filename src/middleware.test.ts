import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

/**
 * Helper: create a NextRequest for the given pathname
 */
function createRequest(pathname: string): NextRequest {
  return new NextRequest(new URL(pathname, "http://localhost:3000"));
}

describe("middleware", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env = originalEnv;
  });

  // ── Fallback: NEXT_PUBLIC_OPEN_DATE 未設定 → 公開 ──

  describe("NEXT_PUBLIC_OPEN_DATE が未設定の場合", () => {
    it("全ページを公開する（NextResponse.next()）", async () => {
      delete process.env.NEXT_PUBLIC_OPEN_DATE;
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("/facility を公開する", async () => {
      delete process.env.NEXT_PUBLIC_OPEN_DATE;
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/facility"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  // ── Fallback: 空文字 → 公開 ──

  describe("NEXT_PUBLIC_OPEN_DATE が空文字の場合", () => {
    it("全ページを公開する", async () => {
      process.env.NEXT_PUBLIC_OPEN_DATE = "";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  // ── Fallback: 不正な値 → 公開 ──

  describe("NEXT_PUBLIC_OPEN_DATE が不正な値の場合", () => {
    it("不正な文字列 → 公開", async () => {
      process.env.NEXT_PUBLIC_OPEN_DATE = "invalid-date";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("ランダム文字列 → 公開", async () => {
      process.env.NEXT_PUBLIC_OPEN_DATE = "abc123";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  // ── 公開日が未来 → 非公開（/teaser にリダイレクト） ──

  describe("NEXT_PUBLIC_OPEN_DATE が未来の日時の場合", () => {
    beforeEach(() => {
      // 現在時刻を 2026-04-17T12:00:00+09:00 に固定
      vi.setSystemTime(new Date("2026-04-17T12:00:00+09:00"));
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00";
    });

    it("/ にアクセス → /teaser にリダイレクト", async () => {
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname).toBe(
        "/teaser"
      );
    });

    it("/facility にアクセス → /teaser にリダイレクト", async () => {
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/facility"));
      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname).toBe(
        "/teaser"
      );
    });

    it("/services にアクセス → /teaser にリダイレクト", async () => {
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/services"));
      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname).toBe(
        "/teaser"
      );
    });

    it("/teaser はリダイレクトしない", async () => {
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/teaser"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("/_next/static/... はリダイレクトしない", async () => {
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/_next/static/chunk.js"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("/logos/... はリダイレクトしない", async () => {
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/logos/mark-w.png"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  // ── 公開日が過去 → 公開 ──

  describe("NEXT_PUBLIC_OPEN_DATE が過去の日時の場合", () => {
    it("全ページを公開する", async () => {
      vi.setSystemTime(new Date("2026-04-19T00:00:00+09:00"));
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  // ── 境界値テスト ──

  describe("境界値テスト", () => {
    it("公開日時の1ms前 → 非公開（リダイレクト）", async () => {
      const openDate = new Date("2026-04-18T00:00:00+09:00");
      vi.setSystemTime(new Date(openDate.getTime() - 1));
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname).toBe(
        "/teaser"
      );
    });

    it("公開日時ちょうど → 公開", async () => {
      const openDate = new Date("2026-04-18T00:00:00+09:00");
      vi.setSystemTime(openDate);
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("公開日時の1ms後 → 公開", async () => {
      const openDate = new Date("2026-04-18T00:00:00+09:00");
      vi.setSystemTime(new Date(openDate.getTime() + 1));
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  // ── タイムゾーン処理 ──

  describe("タイムゾーン処理", () => {
    it("+09:00 付きの日時を正しく解釈する", async () => {
      vi.setSystemTime(new Date("2026-04-17T12:00:00+09:00"));
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00+09:00";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.status).toBe(307);
    });

    it("タイムゾーンなしの日時をJSTとして解釈する", async () => {
      vi.setSystemTime(new Date("2026-04-17T12:00:00+09:00"));
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.status).toBe(307);
    });

    it("UTC（Z）の日時を正しく解釈する", async () => {
      // 2026-04-17T15:00:00Z = 2026-04-18T00:00:00+09:00
      // 現在: 2026-04-17T14:00:00Z (= 2026-04-17T23:00:00+09:00) → 公開前
      vi.setSystemTime(new Date("2026-04-17T14:00:00Z"));
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-17T15:00:00Z";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.status).toBe(307);
    });

    it("UTC公開日を過ぎたら公開する", async () => {
      vi.setSystemTime(new Date("2026-04-17T16:00:00Z"));
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-17T15:00:00Z";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  // ── NEXT_PUBLIC_MAINTENANCE との後方互換 ──

  describe("旧環境変数 NEXT_PUBLIC_MAINTENANCE との互換性", () => {
    it("NEXT_PUBLIC_MAINTENANCE が設定されていても NEXT_PUBLIC_OPEN_DATE が優先される", async () => {
      vi.setSystemTime(new Date("2026-04-19T00:00:00+09:00"));
      process.env.NEXT_PUBLIC_MAINTENANCE = "true";
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00";
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      // 公開日を過ぎているので公開される（MAINTENANCE=true は無視）
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("NEXT_PUBLIC_MAINTENANCE のみ設定（OPEN_DATE 未設定）→ フォールバックで公開", async () => {
      process.env.NEXT_PUBLIC_MAINTENANCE = "true";
      delete process.env.NEXT_PUBLIC_OPEN_DATE;
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  // ── リクエストごとの時刻評価 ──

  describe("リクエストごとに現在時刻を評価する", () => {
    it("公開日前のリクエストはリダイレクト、公開日後のリクエストは通過する", async () => {
      process.env.NEXT_PUBLIC_OPEN_DATE = "2026-04-18T00:00:00";
      const { middleware } = await import("./middleware");

      // 公開前
      vi.setSystemTime(new Date("2026-04-17T23:59:59+09:00"));
      const response1 = middleware(createRequest("/"));
      expect(response1.status).toBe(307);

      // 公開後
      vi.setSystemTime(new Date("2026-04-18T00:00:01+09:00"));
      const response2 = middleware(createRequest("/"));
      expect(response2.headers.get("x-middleware-next")).toBe("1");
    });
  });
});

describe("middleware config", () => {
  it("matcher パターンが正しく設定されている", async () => {
    vi.resetModules();
    const { config } = await import("./middleware");
    expect(config.matcher).toEqual([
      "/((?!api|_next/static|_next/image|favicon.ico).*)",
    ]);
  });
});
