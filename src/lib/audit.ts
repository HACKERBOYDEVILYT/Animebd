import { prisma } from "./prisma";
import { createLogger } from "./logger";

const log = createLogger("audit");

export async function audit(params: {
  userId?: string | null;
  action: string;
  target?: string | null;
  meta?: Record<string, unknown>;
  ip?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        target: params.target ?? null,
        meta: params.meta ? (params.meta as object) : undefined,
        ip: params.ip ?? null
      }
    });
  } catch (err) {
    log.warn("audit write failed", { action: params.action, err: (err as Error).message });
  }
}

export function clientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    null
  );
}
