import crypto from "node:crypto";
import {
  AuthEngine,
  SESSION_COOKIE_NAME,
  createBlankSessionCookie,
  createSessionCookie,
} from "./authKit.ts";

type AuthResult = Awaited<ReturnType<AuthEngine["validateSession"]>>;

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  frontendUrl: string;
}

export interface AuthRequest {
  method?: string;
  path?: string;
  url?: string;
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
  file?: { path?: string };
  headers: { cookie?: string };
  cookies?: Record<string, string | undefined>;
  auth?: AuthResult;
}

export interface AuthResponse {
  cookie(name: string, value: string, options: Record<string, unknown>): unknown;
  clearCookie(name: string, options?: Record<string, unknown>): unknown;
  redirect(url: string): unknown;
  status(code: number): { json(body: unknown): unknown };
}

export type NextFn = (err?: unknown) => void;

function getCookie(req: AuthRequest, name: string): string | undefined {
  if (req.cookies?.[name]) return req.cookies[name];
  const raw = req.headers.cookie;
  if (!raw) return undefined;

  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}

export function getSessionToken(req: AuthRequest): string | undefined {
  return getCookie(req, SESSION_COOKIE_NAME);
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

export function authRouter(auth: AuthEngine, options?: { google?: GoogleOAuthConfig }) {
  const google = options?.google;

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

      if (google && method === "GET" && path === "/auth/google") {
        const state = crypto.randomBytes(16).toString("hex");
        res.cookie("oauth_state", state, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          maxAge: 10 * 60 * 1000,
        });
        const params = new URLSearchParams({
          client_id: google.clientId,
          redirect_uri: google.redirectUri,
          response_type: "code",
          scope: "openid email profile",
          state,
          prompt: "select_account",
        });
        return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
      }

      if (google && method === "GET" && path === "/auth/google/callback") {
        const { code, state, error } = (req.query ?? {}) as Record<string, string | undefined>;
        const savedState = getCookie(req, "oauth_state");
        res.clearCookie("oauth_state");

        if (error || !code || !state || state !== savedState) {
          return res.redirect(`${google.frontendUrl}?error=oauth_failed`);
        }

        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: google.clientId,
            client_secret: google.clientSecret,
            redirect_uri: google.redirectUri,
            grant_type: "authorization_code",
          }),
        });
        const tokenData = await tokenRes.json() as { id_token?: string; access_token?: string };
        if (!tokenRes.ok || !tokenData.id_token) {
          return res.redirect(`${google.frontendUrl}?error=token_exchange`);
        }

        const googleUser = JSON.parse(
          Buffer.from(tokenData.id_token.split(".")[1], "base64url").toString("utf8"),
        ) as { email?: string; email_verified?: boolean; name?: string; picture?: string };

        if (!googleUser.email || !googleUser.email_verified) {
          return res.redirect(`${google.frontendUrl}?error=email_not_verified`);
        }

        const result = await auth.oauthLogin({
          email: googleUser.email,
          name: googleUser.name ?? null,
          image: googleUser.picture ?? null,
        });
        setSessionCookie(res, result.sessionToken);
        return res.redirect(google.frontendUrl);
      }

      return next();
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      return res.status(400).json({ ok: false, error });
    }
  };
}
