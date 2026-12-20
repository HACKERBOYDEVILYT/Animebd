import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "./auth";
import { clampInt } from "./utils";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error: message, ...(extra ?? {}) }, { status });
}

export function handleError(err: unknown) {
  if (err instanceof ZodError) {
    return fail("Validation failed", 422, {
      issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
    });
  }
  const message = err instanceof Error ? err.message : "Unexpected error";
  const status = /not found/i.test(message) ? 404 : /unauthori[sz]ed|forbidden/i.test(message) ? 403 : 500;
  console.error("[api]", message);
  return fail(message, status);
}

export async function requireAdminApi() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id) throw new Error("Unauthorized");
  if (role !== "ADMIN" && role !== "MODERATOR") throw new Error("Forbidden");
  return session.user;
}

export async function requireUserApi() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user;
}

export function pagination(searchParams: URLSearchParams) {
  const page = clampInt(searchParams.get("page"), 1, 5000, 1);
  const perPage = clampInt(searchParams.get("perPage") ?? searchParams.get("limit"), 1, 60, 24);
  return { page, perPage };
}
