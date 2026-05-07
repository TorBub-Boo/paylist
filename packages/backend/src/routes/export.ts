import { Hono } from "hono";
import { db } from "../db";
import { expenses, expenseTags, tags, users } from "../schema";
import { eq, and, desc, sql, gte, lte } from "drizzle-orm";
import { authMiddleware, requireRole } from "../middleware/auth";

const exportRoutes = new Hono();

exportRoutes.use("/*", authMiddleware, requireRole("payer", "admin", "accountant"));

exportRoutes.get("/csv", async (c) => {
  const { startDate, endDate, status, expenseType } = c.req.query();

  const conditions = [];

  if (status) {
    conditions.push(eq(expenses.status, status as any));
  }

  if (expenseType) {
    conditions.push(eq(expenses.expenseType, expenseType as any));
  }

  if (startDate) {
    conditions.push(gte(expenses.createdAt, new Date(startDate)));
  }

  if (endDate) {
    conditions.push(lte(expenses.createdAt, new Date(endDate)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const expensesList = await db.query.expenses.findMany({
    where: whereClause,
    with: {
      creator: {
        columns: { name: true, email: true },
      },
      payer: {
        columns: { name: true, email: true },
      },
      tags: {
        with: {
          tag: true,
        },
      },
      files: true,
    },
    orderBy: [desc(expenses.createdAt)],
  });

  const csvRows = [
    [
      "Expense ID",
      "วันที่สร้าง",
      "ชื่อค่าใช้จ่าย",
      "ประเภทค่าใช้จ่าย",
      "ผู้รับเงิน",
      "จำนวนเงิน",
      "วิธีรับเงิน",
      "ธนาคาร",
      "ชื่อบัญชี",
      "เลขบัญชี",
      "ผู้สร้าง",
      "คนจ่าย",
      "วันที่จ่าย",
      "สถานะ",
      "Tag",
      "Link หลักฐาน",
      "Link สลิป",
      "หมายเหตุ",
    ].join(","),
  ];

  for (const expense of expensesList) {
    const evidenceFiles = expense.files.filter((f) => f.fileType === "evidence");
    const slipFiles = expense.files.filter((f) => f.fileType === "payment_slip");

    const row = [
      expense.id,
      expense.createdAt.toISOString(),
      `"${expense.title}"`,
      expense.expenseType === "personal" ? "ส่วนตัว" : "บริษัท",
      `"${expense.payeeName}"`,
      expense.amount,
      expense.paymentMethod === "bank_account" ? "เลขบัญชี" : "QR Code",
      `"${expense.bankName || ""}"`,
      `"${expense.bankAccountName || ""}"`,
      `"${expense.bankAccountNumber || ""}"`,
      `"${expense.creator.name}"`,
      expense.payer ? `"${expense.payer.name}"` : "",
      expense.paidAt ? expense.paidAt.toISOString() : "",
      expense.status === "pending_payment"
        ? "รอจ่าย"
        : expense.status === "paid"
        ? "จ่ายแล้ว"
        : expense.status === "cancelled"
        ? "ยกเลิก"
        : expense.status,
      `"${expense.tags.map((t) => t.tag.name).join(", ")}"`,
      evidenceFiles.map((f) => f.fileUrl).join(", "),
      slipFiles.map((f) => f.fileUrl).join(", "),
      `"${expense.note || ""}"`,
    ].join(",");

    csvRows.push(row);
  }

  const csvContent = csvRows.join("\n");
  const bom = "\uFEFF";
  const buffer = Buffer.from(bom + csvContent, "utf-8");

  c.header("Content-Type", "text/csv; charset=utf-8");
  c.header("Content-Disposition", `attachment; filename="expenses_${new Date().toISOString().split("T")[0]}.csv"`);

  return c.body(buffer);
});

export default exportRoutes;
