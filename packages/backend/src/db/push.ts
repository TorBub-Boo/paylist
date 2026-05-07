import postgres from "postgres";

const connectionString = process.env.DATABASE_URL || "postgresql://pinitacaraphasawet@localhost:5432/listpay";

async function main() {
  console.log("Pushing schema to database...");
  const client = postgres(connectionString);

  // Create enums first
  const enumQuery = `
    DO $$ BEGIN
      CREATE TYPE user_role AS ENUM ('user', 'payer', 'admin', 'accountant');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE user_status AS ENUM ('active', 'inactive');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE expense_type AS ENUM ('personal', 'company');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE payment_method AS ENUM ('bank_account', 'qr_code');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE expense_status AS ENUM ('draft', 'pending_payment', 'paid', 'rejected', 'cancelled');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      CREATE TYPE file_type AS ENUM ('evidence', 'qr_code', 'payment_slip');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;
  `;

  await client.unsafe(enumQuery);

  // Create tables
  const tableQuery = `
    CREATE TABLE IF NOT EXISTS "users" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "name" varchar(255) NOT NULL,
      "email" varchar(255) NOT NULL UNIQUE,
      "phone" varchar(50),
      "line_user_id" varchar(255) UNIQUE,
      "password_hash" varchar(255) NOT NULL,
      "role" user_role DEFAULT 'user'::user_role NOT NULL,
      "status" user_status DEFAULT 'active'::user_status NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "expenses" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "title" varchar(255) NOT NULL,
      "expense_type" expense_type NOT NULL,
      "payee_name" varchar(255) NOT NULL,
      "amount" decimal(12, 2) NOT NULL,
      "payment_method" payment_method NOT NULL,
      "bank_name" varchar(100),
      "bank_account_name" varchar(255),
      "bank_account_number" varchar(50),
      "qr_code_file_id" uuid,
      "status" expense_status DEFAULT 'pending_payment'::expense_status NOT NULL,
      "note" text,
      "created_by" uuid NOT NULL REFERENCES users(id),
      "paid_by" uuid REFERENCES users(id),
      "paid_at" timestamp,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "expense_files" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "expense_id" uuid NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
      "file_type" file_type NOT NULL,
      "file_url" varchar(500) NOT NULL,
      "original_filename" varchar(255) NOT NULL,
      "uploaded_by" uuid NOT NULL REFERENCES users(id),
      "uploaded_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "tags" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "name" varchar(100) NOT NULL UNIQUE,
      "color" varchar(7) DEFAULT '#3B82F6',
      "created_at" timestamp DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "expense_tags" (
      "expense_id" uuid NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
      "tag_id" uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY ("expense_id", "tag_id")
    );

    CREATE TABLE IF NOT EXISTS "audit_logs" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "expense_id" uuid REFERENCES expenses(id),
      "user_id" uuid NOT NULL REFERENCES users(id),
      "action" varchar(50) NOT NULL,
      "field_name" varchar(100),
      "old_value" text,
      "new_value" text,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `;

  await client.unsafe(tableQuery);

  await client.unsafe(`
    ALTER TABLE "expenses" ADD COLUMN IF NOT EXISTS "bank_name" varchar(100);
    ALTER TABLE "expenses" ADD COLUMN IF NOT EXISTS "bank_account_name" varchar(255);
    ALTER TABLE "expenses" ADD COLUMN IF NOT EXISTS "bank_account_number" varchar(50);
    ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "line_user_id" varchar(255);
    CREATE UNIQUE INDEX IF NOT EXISTS "users_line_user_id_unique" ON "users" ("line_user_id");
  `);

  console.log("Schema pushed successfully!");
  await client.end();
  process.exit(0);
}

main().catch((err) => {
  console.error("Schema push failed:", err);
  process.exit(1);
});
