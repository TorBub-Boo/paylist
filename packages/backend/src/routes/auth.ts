import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { db } from "../db";
import { users } from "../schema";
import { eq } from "drizzle-orm";
import { hashPassword, comparePassword, generateToken } from "../utils/auth";
import { authMiddleware } from "../middleware/auth";

const auth = new Hono();
const appOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";
const lineChannelId = process.env.LINE_CHANNEL_ID || "";
const lineChannelSecret = process.env.LINE_CHANNEL_SECRET || "";
const lineCallbackUrl =
  process.env.LINE_CALLBACK_URL || `${appOrigin.replace(/\/$/, "")}/api/auth/line/callback`;
const secureCookies = lineCallbackUrl.startsWith("https://");

interface LineProfile {
  userId: string;
  displayName: string;
  pictureUrl?: string;
  statusMessage?: string;
}

const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

function loginRedirect(params: Record<string, string>) {
  const url = new URL("/login", appOrigin);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return url.toString();
}

function successHtml(user: { id: string; name: string; email: string; role: string }, token: string) {
  const safeUserJson = JSON.stringify(user).replace(/</g, "\\u003c");
  const safeTokenJson = JSON.stringify(token).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="th">
  <head><meta charset="utf-8"><title>LINE Login</title></head>
  <body>
    <script>
      localStorage.setItem("token", ${safeTokenJson});
      localStorage.setItem("user", JSON.stringify(${safeUserJson}));
      window.location.replace("/");
    </script>
  </body>
</html>`;
}

auth.post("/register", async (c) => {
  const body = await c.req.json();
  const result = registerSchema.safeParse(body);

  if (!result.success) {
    return c.json({ error: "Validation failed", details: result.error.flatten() }, 400);
  }

  const { name, email, phone, password } = result.data;

  const existingUser = await db.query.users.findFirst({
    where: eq(users.email, email),
  });

  if (existingUser) {
    return c.json({ error: "Email already registered" }, 409);
  }

  const passwordHash = await hashPassword(password);

  const [newUser] = await db
    .insert(users)
    .values({
      name,
      email,
      phone,
      passwordHash,
      role: "user",
      status: "active",
    })
    .returning();

  const token = generateToken(newUser);

  return c.json({
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
    },
    token,
  }, 201);
});

auth.post("/login", async (c) => {
  const body = await c.req.json();
  const result = loginSchema.safeParse(body);

  if (!result.success) {
    return c.json({ error: "Validation failed", details: result.error.flatten() }, 400);
  }

  const { email, password } = result.data;

  const user = await db.query.users.findFirst({
    where: eq(users.email, email),
  });

  if (!user) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

  if (user.status !== "active") {
    return c.json({ error: "Account is inactive" }, 403);
  }

  const validPassword = await comparePassword(password, user.passwordHash);

  if (!validPassword) {
    return c.json({ error: "Invalid email or password" }, 401);
  }

  const token = generateToken(user);

  return c.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token,
  });
});

auth.get("/line/start", async (c) => {
  if (!lineChannelId || !lineChannelSecret) {
    return c.redirect(loginRedirect({ line: "not_configured" }));
  }

  const state = crypto.randomUUID();
  setCookie(c, "line_oauth_state", state, {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "Lax",
    path: "/api/auth/line",
    maxAge: 600,
  });

  const authorizeUrl = new URL("https://access.line.me/oauth2/v2.1/authorize");
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", lineChannelId);
  authorizeUrl.searchParams.set("redirect_uri", lineCallbackUrl);
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("scope", "profile openid");
  authorizeUrl.searchParams.set("bot_prompt", "normal");

  return c.redirect(authorizeUrl.toString());
});

auth.get("/line/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const savedState = getCookie(c, "line_oauth_state");
  deleteCookie(c, "line_oauth_state", { path: "/api/auth/line" });

  if (!lineChannelId || !lineChannelSecret) {
    return c.redirect(loginRedirect({ line: "not_configured" }));
  }

  if (!code || !state || !savedState || state !== savedState) {
    return c.redirect(loginRedirect({ line: "invalid_state" }));
  }

  try {
    const tokenResponse = await fetch("https://api.line.me/oauth2/v2.1/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: lineCallbackUrl,
        client_id: lineChannelId,
        client_secret: lineChannelSecret,
      }),
    });

    if (!tokenResponse.ok) {
      return c.redirect(loginRedirect({ line: "token_failed" }));
    }

    const tokenData = await tokenResponse.json() as { access_token?: string };
    if (!tokenData.access_token) {
      return c.redirect(loginRedirect({ line: "token_failed" }));
    }

    const profileResponse = await fetch("https://api.line.me/v2/profile", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!profileResponse.ok) {
      return c.redirect(loginRedirect({ line: "profile_failed" }));
    }

    const profile = await profileResponse.json() as LineProfile;
    let user = await db.query.users.findFirst({
      where: eq(users.lineUserId, profile.userId),
    });

    if (!user) {
      const passwordHash = await hashPassword(crypto.randomUUID());
      const [newUser] = await db
        .insert(users)
        .values({
          name: profile.displayName,
          email: `line_${profile.userId}@line.local`,
          lineUserId: profile.userId,
          passwordHash,
          role: "user",
          status: "inactive",
        })
        .returning();
      user = newUser;
    }

    if (user.status !== "active") {
      return c.redirect(loginRedirect({ line: "pending" }));
    }

    const token = generateToken(user);
    return c.html(successHtml({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    }, token));
  } catch (error) {
    console.error("LINE login failed:", error);
    return c.redirect(loginRedirect({ line: "error" }));
  }
});

auth.get("/me", authMiddleware, async (c) => {
  const currentUser = c.get("user");

  const user = await db.query.users.findFirst({
    where: eq(users.id, currentUser.userId),
    columns: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });

  if (!user) {
    return c.json({ error: "User not found" }, 404);
  }

  return c.json({ user });
});

export default auth;
