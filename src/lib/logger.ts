type Level = "debug" | "info" | "warn" | "error";

const levels: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = levels[(process.env.LOG_LEVEL as Level) || "info"] ?? 20;

function emit(level: Level, scope: string, msg: string, extra?: Record<string, unknown>) {
  if (levels[level] < threshold) return;
  const line = {
    t: new Date().toISOString(),
    level,
    scope,
    msg,
    ...(extra ?? {})
  };
  const out = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  out(JSON.stringify(line));
}

export function createLogger(scope: string) {
  return {
    debug: (msg: string, extra?: Record<string, unknown>) => emit("debug", scope, msg, extra),
    info: (msg: string, extra?: Record<string, unknown>) => emit("info", scope, msg, extra),
    warn: (msg: string, extra?: Record<string, unknown>) => emit("warn", scope, msg, extra),
    error: (msg: string, extra?: Record<string, unknown>) => emit("error", scope, msg, extra)
  };
}

export type Logger = ReturnType<typeof createLogger>;
