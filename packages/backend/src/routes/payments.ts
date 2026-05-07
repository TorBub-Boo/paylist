import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db";
import { expenses, expenseFiles, auditLogs } from "../schema";
import { eq } from "drizzle-orm";
import { authMiddleware, requireRole } from "../middleware/auth";
import { saveFile } from "../utils/file";

const payments = new Hono();

payments.use("/*", authMiddleware);

payments.post("/:id/pay", requireRole("payer", "admin"), async (c) => {
  const user = c.get("user");
  const expenseId = c.req.param("id");

  const expense = await db.query.expenses.findFirst({
    where: eq(expenses.id, expenseId),
  });

  if (!expense) {
    return c.json({ error: "Expense not found" }, 404);
  }

  if (expense.status !== "pending_payment") {
    return c.json({ error: "Expense is not in pending payment status" }, 400);
  }

  const formData = await c.req.formData();
  const slipFile = formData.get("slip") as File | null;

  if (!slipFile) {
    return c.json({ error: "Payment slip is required" }, 400);
  }

  const note = formData.get("note") as string | undefined;

  const fileInfo = await saveFile(slipFile, expenseId, "payment_slip", user.userId);

  await db.insert(expenseFiles).values(fileInfo);

  const [updatedExpense] = await db
    .update(expenses)
    .set({
      status: "paid",
      paidBy: user.userId,
      paidAt: new Date(),
      note: note || expense.note,
      updatedAt: new Date(),
    })
    .where(eq(expenses.id, expenseId))
    .returning();

  await db.insert(auditLogs).values({
    expenseId,
    userId: user.userId,
    action: "paid",
    oldValue: "pending_payment",
    newValue: "paid",
  });

  return c.json({ expense: updatedExpense });
});

payments.post("/:id/evidence", async (c) => {
  const user = c.get("user");
  const expenseId = c.req.param("id");

  const expense = await db.query.expenses.findFirst({
    where: eq(expenses.id, expenseId),
  });

  if (!expense) {
    return c.json({ error: "Expense not found" }, 404);
  }

  if (user.role === "user" && expense.createdBy !== user.userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const formData = await c.req.formData();
  const evidenceFile = formData.get("evidence") as File | null;

  if (!evidenceFile) {
    return c.json({ error: "Evidence file is required" }, 400);
  }

  const fileInfo = await saveFile(evidenceFile, expenseId, "evidence", user.userId);

  await db.insert(expenseFiles).values(fileInfo);

  await db.insert(auditLogs).values({
    expenseId,
    userId: user.userId,
    action: "evidence_uploaded",
    newValue: fileInfo.originalFilename,
  });

  return c.json({ file: fileInfo }, 201);
});

payments.post("/:id/qr-code", async (c) => {
  const user = c.get("user");
  const expenseId = c.req.param("id");

  const expense = await db.query.expenses.findFirst({
    where: eq(expenses.id, expenseId),
  });

  if (!expense) {
    return c.json({ error: "Expense not found" }, 404);
  }

  if (user.role === "user" && expense.createdBy !== user.userId) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const formData = await c.req.formData();
  const qrFile = formData.get("qr_code") as File | null;

  if (!qrFile) {
    return c.json({ error: "QR code file is required" }, 400);
  }

  const fileInfo = await saveFile(qrFile, expenseId, "qr_code", user.userId);

  const [savedFile] = await db.insert(expenseFiles).values(fileInfo).returning();

  await db
    .update(expenses)
    .set({ qrCodeFileId: savedFile.id, updatedAt: new Date() })
    .where(eq(expenses.id, expenseId));

  return c.json({ file: savedFile }, 201);
});

export default payments;
