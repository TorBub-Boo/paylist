import {
  pgTable,
  uuid,
  varchar,
  text,
  decimal,
  timestamp,
  pgEnum,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const userRoleEnum = pgEnum("user_role", ["user", "payer", "admin", "accountant"]);
export const userStatusEnum = pgEnum("user_status", ["active", "inactive"]);
export const expenseTypeEnum = pgEnum("expense_type", ["personal", "company"]);
export const paymentMethodEnum = pgEnum("payment_method", ["bank_account", "qr_code"]);
export const expenseStatusEnum = pgEnum("expense_status", [
  "draft",
  "pending_payment",
  "paid",
  "rejected",
  "cancelled",
]);
export const fileTypeEnum = pgEnum("file_type", ["evidence", "qr_code", "payment_slip"]);

// Users Table
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  phone: varchar("phone", { length: 50 }),
  lineUserId: varchar("line_user_id", { length: 255 }).unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: userRoleEnum("role").default("user").notNull(),
  status: userStatusEnum("status").default("active").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Expenses Table
export const expenses = pgTable("expenses", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  expenseType: expenseTypeEnum("expense_type").notNull(),
  payeeName: varchar("payee_name", { length: 255 }).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  bankName: varchar("bank_name", { length: 100 }),
  bankAccountName: varchar("bank_account_name", { length: 255 }),
  bankAccountNumber: varchar("bank_account_number", { length: 50 }),
  qrCodeFileId: uuid("qr_code_file_id"),
  status: expenseStatusEnum("status").default("pending_payment").notNull(),
  note: text("note"),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id),
  paidBy: uuid("paid_by").references(() => users.id),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Expense Files Table
export const expenseFiles = pgTable("expense_files", {
  id: uuid("id").defaultRandom().primaryKey(),
  expenseId: uuid("expense_id")
    .notNull()
    .references(() => expenses.id, { onDelete: "cascade" }),
  fileType: fileTypeEnum("file_type").notNull(),
  fileUrl: varchar("file_url", { length: 500 }).notNull(),
  originalFilename: varchar("original_filename", { length: 255 }).notNull(),
  uploadedBy: uuid("uploaded_by")
    .notNull()
    .references(() => users.id),
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
});

// Tags Table
export const tags = pgTable("tags", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  color: varchar("color", { length: 7 }).default("#3B82F6"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Expense Tags Junction Table
export const expenseTags = pgTable(
  "expense_tags",
  {
    expenseId: uuid("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.expenseId, t.tagId] }),
  })
);

// Audit Log Table
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  expenseId: uuid("expense_id").references(() => expenses.id),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  action: varchar("action", { length: 50 }).notNull(),
  fieldName: varchar("field_name", { length: 100 }),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  expenses: many(expenses),
  expenseFiles: many(expenseFiles),
  auditLogs: many(auditLogs),
}));

export const expensesRelations = relations(expenses, ({ one, many }) => ({
  creator: one(users, {
    fields: [expenses.createdBy],
    references: [users.id],
    relationName: "creator",
  }),
  payer: one(users, {
    fields: [expenses.paidBy],
    references: [users.id],
    relationName: "payer",
  }),
  files: many(expenseFiles),
  tags: many(expenseTags),
}));

export const expenseFilesRelations = relations(expenseFiles, ({ one }) => ({
  expense: one(expenses, {
    fields: [expenseFiles.expenseId],
    references: [expenses.id],
  }),
  uploader: one(users, {
    fields: [expenseFiles.uploadedBy],
    references: [users.id],
  }),
}));

export const tagsRelations = relations(tags, ({ many }) => ({
  expenses: many(expenseTags),
}));

export const expenseTagsRelations = relations(expenseTags, ({ one }) => ({
  expense: one(expenses, {
    fields: [expenseTags.expenseId],
    references: [expenses.id],
  }),
  tag: one(tags, {
    fields: [expenseTags.tagId],
    references: [tags.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  expense: one(expenses, {
    fields: [auditLogs.expenseId],
    references: [expenses.id],
  }),
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));

// Type exports
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;
export type ExpenseFile = typeof expenseFiles.$inferSelect;
export type NewExpenseFile = typeof expenseFiles.$inferInsert;
export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
