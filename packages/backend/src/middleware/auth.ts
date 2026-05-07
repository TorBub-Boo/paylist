import { Context, Next } from "hono";
import { verifyToken, extractTokenFromHeader, type JwtPayload } from "../utils/auth";
import { db } from "../db";
import { users } from "../schema";
import { eq } from "drizzle-orm";

declare module "hono" {
  interface ContextVariableMap {
    user: JwtPayload & { id: string };
  }
}

export async function authMiddleware(c: Context, next: Next) {
  const token = extractTokenFromHeader(c.req.header("Authorization"));

  if (!token) {
    return c.json({ error: "Unauthorized - No token provided" }, 401);
  }

  try {
    const payload = verifyToken(token);

    const user = await db.query.users.findFirst({
      where: eq(users.id, payload.userId),
    });

    if (!user || user.status !== "active") {
      return c.json({ error: "Unauthorized - User not found or inactive" }, 401);
    }

    c.set("user", { ...payload, id: payload.userId });
    await next();
  } catch {
    return c.json({ error: "Unauthorized - Invalid token" }, 401);
  }
}

export function requireRole(...roles: string[]) {
  return async (c: Context, next: Next) => {
    const user = c.get("user");

    if (!user || !roles.includes(user.role)) {
      return c.json({ error: "Forbidden - Insufficient permissions" }, 403);
    }

    await next();
  };
}
