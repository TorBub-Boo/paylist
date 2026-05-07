import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { serveStatic } from "@hono/node-server/serve-static";
import auth from "./routes/auth";
import expensesRoutes from "./routes/expenses";
import payments from "./routes/payments";
import tagsRoutes from "./routes/tags";
import usersRoutes from "./routes/users";
import exportRoutes from "./routes/export";

const app = new Hono();

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
    credentials: true,
  })
);

app.route("/api/auth", auth);
app.route("/api/expenses", expensesRoutes);
app.route("/api/payments", payments);
app.route("/api/tags", tagsRoutes);
app.route("/api/users", usersRoutes);
app.route("/api/export", exportRoutes);

app.get("/health", (c) => c.json({ status: "ok", timestamp: new Date().toISOString() }));

app.use("/uploads/*", serveStatic({ root: "./" }));

const port = parseInt(process.env.PORT || "3000");
const host = process.env.HOST || "0.0.0.0";

console.log(`ListPay API running on http://${host}:${port}`);

export default {
  port,
  hostname: host,
  fetch: app.fetch,
};
