import "server-only";

// Only fixed stage names and boolean/status classifications may be logged.
export function authDiagnostic(stage: string, result: string, status?: number, code?: string) {
  if (process.env.NODE_ENV === "development") {
    const http = typeof status === "number" && status >= 100 && status <= 599 ? ` http=${status}` : "";
    const allowed = ["INVALID_EMAIL_OR_PASSWORD", "EMAIL_NOT_VERIFIED", "USER_NOT_FOUND",
      "INVALID_ORIGIN", "MISSING_ORIGIN", "TOO_MANY_REQUESTS", "FAILED_TO_FETCH"];
    const detail = code && allowed.includes(code) ? ` code=${code}` : "";
    console.info(`[neon-auth] stage=${stage} result=${result}${http}${detail}`);
  }
}
