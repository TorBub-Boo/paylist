import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db";
import { users } from "../schema";
import { eq, sql } from "drizzle-orm";
import { authMiddleware, requireRole } from "../middleware/auth";
import { hashPassword } from "../utils/auth";

const usersRoutes = new Hono();

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  role: z.enum(["user", "payer", "admin", "accountant"]).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6),
  role: z.enum(["user", "payer", "admin", "accountant"]),
});

usersRoutes.use("/*", authMiddleware, requireRole("admin"));

usersRoutes.get("/", async (c) => {
  const { page = "1", limit = "20", search } = c.req.query();

  const conditions = [];

  if (search) {
    conditions.push(
      sql`(${users.name} ILIKE ${`%${search}%`} OR ${users.email} ILIKE ${`%${search}%`})`
    );
  }

  const whereClause = conditions.length > 0 ? sql`${conditions[0]}` : undefined;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  const [usersList, countResult] = await Promise.all([
    db.query.users.findMany({
      where: whereClause,
      columns: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
      },
      orderBy: (users, { desc }) => [desc(users.createdAt)],
      limit: parseInt(limit),
      offset,
    }),
    db.select({ count: sql<number>`count(*)` }).from(users).where(whereClause),
  ]);

  const total = countResult[0]?.count || 0;

  return c.json({
    users: usersList,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      totalPages: Math.ceil(total / parseInt(limit)),
    },
  });
});

usersRoutes.get("/:id", async (c) => {
  const userId = c.req.param("id");

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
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

usersRoutes.post("/", async (c) => {
  const body = await c.req.json();
  const result = createUserSchema.safeParse(body);

  if (!result.success) {
    return c.json({ error: "Validation failed", details: result.error.flatten() }, 400);
  }

  const { password, ...userData } = result.data;

  const existingUser = await db.query.users.findFirst({
    where: eq(users.email, userData.email),
  });

  if (existingUser) {
    return c.json({ error: "Email already registered" }, 409);
  }

  const passwordHash = await hashPassword(password);

  const [newUser] = await db
    .insert(users)
    .values({
      ...userData,
      passwordHash,
    })
    .returning();

  return c.json({
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      status: newUser.status,
    },
  }, 201);
});

usersRoutes.put("/:id", async (c) => {
  const userId = c.req.param("id");
  const body = await c.req.json();
  const result = updateUserSchema.safeParse(body);

  if (!result.success) {
    return c.json({ error: "Validation failed", details: result.error.flatten() }, 400);
  }

  const existingUser = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (!existingUser) {
    return c.json({ error: "User not found" }, 404);
  }

  const [updatedUser] = await db
    .update(users)
    .set({
      ...result.data,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();

  return c.json({
    user: {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      role: updatedUser.role,
      status: updatedUser.status,
    },
  });
});

export default usersRoutes;
