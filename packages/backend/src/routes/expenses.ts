import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db";
import { expenses, expenseFiles, expenseTags, tags, auditLogs, users } from "../schema";
import { eq, and, desc, asc, like, inArray, sql, gte, lte } from "drizzle-orm";
import { authMiddleware, requireRole } from "../middleware/auth";

const expensesRoutes = new Hono();

const createExpenseSchema = z.object({
  title: z.string().min(1),
  expenseType: z.enum(["personal", "company"]),
  payeeName: z.string().min(1),
  amount: z.number().positive(),
  paymentMethod: z.enum(["bank_account", "qr_code"]),
  bankName: z.string().optional(),
  bankAccountName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  note: z.string().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
});

const updateExpenseSchema = z.object({
  title: z.string().min(1).optional(),
  expenseType: z.enum(["personal", "company"]).optional(),
  payeeName: z.string().min(1).optional(),
  amount: z.number().positive().optional(),
  paymentMethod: z.enum(["bank_account", "qr_code"]).optional(),
  bankName: z.string().optional(),
  bankAccountName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  note: z.string().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
});

expensesRoutes.use("/*", authMiddleware);

expensesRoutes.post("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const result = createExpenseSchema.safeParse(body);

  if (!result.success) {
    return c.json({ error: "Validation failed", details: result.error.flatten() }, 400);
  }

  const { tagIds, ...expenseData } = result.data;

  if (
    expenseData.paymentMethod === "bank_account" &&
    (!expenseData.bankName || !expenseData.bankAccountName || !expenseData.bankAccountNumber)
  ) {
    return c.json({ error: "Bank name, account name, and account number are required" }, 400);
  }

  const [newExpense] = await db
    .insert(expenses)
    .values({
      ...expenseData,
      amount: expenseData.amount.toString(),
      status: "pending_payment",
      createdBy: user.userId,
    })
    .returning();

  if (tagIds && tagIds.length > 0) {
    await db.insert(expenseTags).values(
      tagIds.map((tagId) => ({
        expenseId: newExpense.id,
        tagId,
      }))
    );
  }

  await db.insert(auditLogs).values({
    expenseId: newExpense.id,
    userId: user.userId,
    action: "created",
    newValue: JSON.stringify(newExpense),
  });

  return c.json({ expense: newExpense }, 201);
});

expensesRoutes.get("/", async (c) => {
  const user = c.get("user");
  const { status, expenseType, search, tagId, startDate, endDate, page = "1", limit = "20" } = c.req.query();

  const conditions = [];

  if (user.role === "user") {
    conditions.push(eq(expenses.createdBy, user.userId));
  }

  if (status) {
    conditions.push(eq(expenses.status, status as any));
  }

  if (expenseType) {
    conditions.push(eq(expenses.expenseType, expenseType as any));
  }

  if (search) {
    conditions.push(
      sql`(${expenses.title} ILIKE ${`%${search}%`} OR ${expenses.payeeName} ILIKE ${`%${search}%`})`
    );
  }

  if (startDate) {
    conditions.push(gte(expenses.createdAt, new Date(startDate)));
  }

  if (endDate) {
    conditions.push(lte(expenses.createdAt, new Date(endDate)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const offset = (parseInt(page) - 1) * parseInt(limit);

  const [expensesList, countResult] = await Promise.all([
    db.query.expenses.findMany({
      where: whereClause,
      with: {
        creator: {
          columns: { id: true, name: true, email: true },
        },
        payer: {
          columns: { id: true, name: true, email: true },
        },
        tags: {
          with: {
            tag: true,
          },
        },
        files: true,
      },
      orderBy: [desc(expenses.createdAt)],
      limit: parseInt(limit),
      offset,
    }),
    db.select({ count: sql<number>`count(*)` }).from(expenses).where(whereClause),
  ]);

  const total = countResult[0]?.count || 0;

  return c.json({
    expenses: expensesList,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      totalPages: Math.ceil(total / parseInt(limit)),
    },
  });
});

expensesRoutes.get("/:id", async (c) => {
  const user = c.get("user");
  const expenseId = c.req.param("id");

  const expense = await db.query.expenses.findFirst({
    where: eq(expenses.id, expenseId),
    with: {
      creator: {
        columns: { id: true, name: true, email: true },
      },
      payer: {
        columns: { id: true, name: true, email: true },
      },
      tags: {
        with: {
          tag: true,
        },
      },
      files: true,
    },
  });

  if (!expense) {
    return c.json({ error: "Expense not found" }, 404);
  }

  if (user.role === "user" && expense.createdBy !== user.userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  return c.json({ expense });
});

expensesRoutes.put("/:id", async (c) => {
  const user = c.get("user");
  const expenseId = c.req.param("id");
  const body = await c.req.json();
  const result = updateExpenseSchema.safeParse(body);

  if (!result.success) {
    return c.json({ error: "Validation failed", details: result.error.flatten() }, 400);
  }

  const expense = await db.query.expenses.findFirst({
    where: eq(expenses.id, expenseId),
  });

  if (!expense) {
    return c.json({ error: "Expense not found" }, 404);
  }

  if (user.role === "user" && expense.createdBy !== user.userId) {
    return c.json({ error: "Forbidden - You can only edit your own expenses" }, 403);
  }

  if (expense.status === "paid" && user.role !== "admin") {
    return c.json({ error: "Cannot edit paid expenses" }, 400);
  }

  const { tagIds, ...expenseData } = result.data;
  const nextPaymentMethod = expenseData.paymentMethod ?? expense.paymentMethod;
  const nextBankName = expenseData.bankName ?? expense.bankName ?? undefined;
  const nextBankAccountName = expenseData.bankAccountName ?? expense.bankAccountName ?? undefined;
  const nextBankAccountNumber = expenseData.bankAccountNumber ?? expense.bankAccountNumber ?? undefined;

  if (
    nextPaymentMethod === "bank_account" &&
    (!nextBankName || !nextBankAccountName || !nextBankAccountNumber)
  ) {
    return c.json({ error: "Bank name, account name, and account number are required" }, 400);
  }

  const [updatedExpense] = await db
    .update(expenses)
    .set({
      ...expenseData,
      amount: expenseData.amount?.toString(),
      updatedAt: new Date(),
    })
    .where(eq(expenses.id, expenseId))
    .returning();

  if (tagIds) {
    await db.delete(expenseTags).where(eq(expenseTags.expenseId, expenseId));
    if (tagIds.length > 0) {
      await db.insert(expenseTags).values(
        tagIds.map((tagId) => ({
          expenseId,
          tagId,
        }))
      );
    }
  }

  await db.insert(auditLogs).values({
    expenseId,
    userId: user.userId,
    action: "updated",
    oldValue: JSON.stringify(expense),
    newValue: JSON.stringify(updatedExpense),
  });

  return c.json({ expense: updatedExpense });
});

expensesRoutes.delete("/:id", requireRole("admin"), async (c) => {
  const user = c.get("user");
  const expenseId = c.req.param("id");

  const expense = await db.query.expenses.findFirst({
    where: eq(expenses.id, expenseId),
  });

  if (!expense) {
    return c.json({ error: "Expense not found" }, 404);
  }

  await db.update(expenses).set({ status: "cancelled" }).where(eq(expenses.id, expenseId));

  await db.insert(auditLogs).values({
    expenseId,
    userId: user.userId,
    action: "cancelled",
    oldValue: expense.status,
    newValue: "cancelled",
  });

  return c.json({ message: "Expense cancelled successfully" });
});

export default expensesRoutes;
