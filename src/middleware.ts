import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * 現在時刻が公開日より前かどうかを判定する。
 *
 * 環境変数 `NEXT_PUBLIC_OPEN_DATE` に ISO 8601 形式の日時文字列を設定する。
 * タイムゾーン指定がない場合は JST（+09:00）として解釈する。
 *
 * @example
 * // 2026-04-18 0:00 JST に自動公開
 * NEXT_PUBLIC_OPEN_DATE=2026-04-18T00:00:00
 *
 * // タイムゾーン明示版
 * NEXT_PUBLIC_OPEN_DATE=2026-04-18T00:00:00+09:00
 *
 * // 未設定 or 空 → 即時公開（フォールバック）
 *
 * @returns `true` if the current time is before the open date (site should be in teaser mode)
 */
export function isBeforeOpenDate(): boolean {
  const openDateStr = process.env.NEXT_PUBLIC_OPEN_DATE;
  if (!openDateStr) return false; // 未設定・空文字 → 公開

  // JST として解釈（末尾にタイムゾーン指定がなければ +09:00 を付与）
  const normalized =
    openDateStr.includes("+") || openDateStr.includes("Z")
      ? openDateStr
      : `${openDateStr}+09:00`;

  const openDate = new Date(normalized);
  if (isNaN(openDate.getTime())) return false; // 不正値 → 公開

  return Date.now() < openDate.getTime();
}

export function middleware(request: NextRequest) {
  if (!isBeforeOpenDate()) return NextResponse.next();

  const { pathname } = request.nextUrl;

  if (
    pathname === "/teaser" ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/logos")
  ) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/teaser", request.url));
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
