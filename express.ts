import {
  AuthEngine,
  SESSION_COOKIE_NAME,
  createBlankSessionCookie,
  createSessionCookie,
} from "./authKit.ts";

type AuthResult = Awaited<ReturnType<AuthEngine["validateSession"]>>;

export interface AuthRequest {
  method?: string;
  path?: string;
  url?: string;
  body?: Record<string, unknown>;
  file?: { path?: string };
  headers: { cookie?: string };
  cookies?: Record<string, string | undefined>;
  auth?: AuthResult;
}

export interface AuthResponse {
  cookie(name: string, value: string, options: Record<string, unknown>): unknown;
  status(code: number): { json(body: unknown): unknown };
}

export type NextFn = (err?: unknown) => void;

export function getSessionToken(req: AuthRequest): string | undefined {
  if (req.cookies?.[SESSION_COOKIE_NAME]) {
    return req.cookies[SESSION_COOKIE_NAME];
  }
  const raw = req.headers.cookie;
  if (!raw) return undefined;

  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}

export function setSessionCookie(res: AuthResponse, token: string): void {
  const { name, value, attributes } = createSessionCookie(token);
  // Express res.cookie() expects maxAge in milliseconds
  res.cookie(name, value, { ...attributes, maxAge: attributes.maxAge * 1000 });
}

export function clearSessionCookie(res: AuthResponse): void {
  const { name, value, attributes } = createBlankSessionCookie();
  res.cookie(name, value, attributes);
}

export function authMiddleware(auth: AuthEngine) {
  return async (req: AuthRequest, _res: AuthResponse, next: NextFn) => {
    const token = getSessionToken(req);
    if (!token) {
      req.auth = null;
      return next();
    }
    try {
      req.auth = await auth.validateSession(token);
    } catch {
      req.auth = null;
    }
    next();
  };
}

export function requireAuth() {
  return (req: AuthRequest, res: AuthResponse, next: NextFn) => {
    if (!req.auth) {
      return res.status(401).json({ ok: false, error: "Unauthorized" });
    }
    next();
  };
}

export function authRouter(auth: AuthEngine) {
  return async (req: AuthRequest, res: AuthResponse, next: NextFn) => {
    const path = req.path ?? req.url?.split("?")[0] ?? "/";
    const method = req.method?.toUpperCase();

    try {
      if (method === "POST" && path === "/register") {
        const raw = req.body?.userData;
        const data = typeof raw === "string" ? JSON.parse(raw) : (req.body ?? {});
        const user = await auth.register(String(data.email ?? ""), String(data.password ?? ""), {
          name: data.name ?? null,
          image: req.file?.path ?? data.image ?? null,
        });
        return res.status(200).json({ ok: true, user });
      }

      if (method === "POST" && path === "/login") {
        const { email, password } = (req.body ?? {}) as Record<string, string>;
        const result = await auth.login(email ?? "", password ?? "");
        setSessionCookie(res, result.sessionToken);
        return res.status(200).json({ ok: true, user: result.safe_user });
      }

      if (method === "POST" && path === "/logout") {
        const token = getSessionToken(req);
        if (token) await auth.logout(token);
        clearSessionCookie(res);
        return res.status(200).json({ ok: true });
      }

      if (method === "GET" && path === "/me") {
        const session = req.auth ?? (await (async () => {
          const token = getSessionToken(req);
          return token ? auth.validateSession(token) : null;
        })());
        if (!session) return res.status(401).json({ ok: false, error: "Unauthorized" });
        return res.status(200).json({ ok: true, user: session.safe_user });
      }

      return next();
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      return res.status(400).json({ ok: false, error });
    }
  };
}
