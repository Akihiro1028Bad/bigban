import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

function createRequest(pathname: string): NextRequest {
  return new NextRequest(new URL(pathname, "https://www.thepicklebang.com"));
}

describe("middleware", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  describe("maintenance mode OFF", () => {
    it("passes through all requests", async () => {
      vi.stubEnv("NEXT_PUBLIC_MAINTENANCE", "false");
      const { middleware } = await import("./middleware");

      const response = middleware(createRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
    });
  });

  describe("maintenance mode ON", () => {
    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_MAINTENANCE", "true");
    });

    it("redirects root to /teaser", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/"));

      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname).toBe(
        "/teaser"
      );
    });

    it("allows /teaser through", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/teaser"));

      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("allows /_next paths through", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/_next/static/chunk.js"));

      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("allows /logos paths through", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/logos/mark-neon.png"));

      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("allows image files through (.png)", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/opengraph-image.png"));

      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("allows image files through (.ico)", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/favicon.ico"));

      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("allows image files through (.jpg)", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/some-image.jpg"));

      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("allows image files through (.webp)", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/photo.webp"));

      expect(response.headers.get("x-middleware-next")).toBe("1");
    });

    it("redirects non-whitelisted paths to /teaser", async () => {
      const { middleware } = await import("./middleware");
      const response = middleware(createRequest("/facility"));

      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname).toBe(
        "/teaser"
      );
    });
  });
});
