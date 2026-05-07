import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db";
import { tags } from "../schema";
import { eq } from "drizzle-orm";
import { authMiddleware, requireRole } from "../middleware/auth";

const tagsRoutes = new Hono();

const tagSchema = z.object({
  name: z.string().min(1).max(100),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#3B82F6"),
});

tagsRoutes.use("/*", authMiddleware);

tagsRoutes.get("/", async (c) => {
  const allTags = await db.query.tags.findMany({
    orderBy: (tags, { asc }) => [asc(tags.name)],
  });

  return c.json({ tags: allTags });
});

tagsRoutes.post("/", requireRole("admin"), async (c) => {
  const body = await c.req.json();
  const result = tagSchema.safeParse(body);

  if (!result.success) {
    return c.json({ error: "Validation failed", details: result.error.flatten() }, 400);
  }

  const existingTag = await db.query.tags.findFirst({
    where: eq(tags.name, result.data.name),
  });

  if (existingTag) {
    return c.json({ error: "Tag with this name already exists" }, 409);
  }

  const [newTag] = await db.insert(tags).values(result.data).returning();

  return c.json({ tag: newTag }, 201);
});

tagsRoutes.put("/:id", requireRole("admin"), async (c) => {
  const tagId = c.req.param("id");
  const body = await c.req.json();
  const result = tagSchema.partial().safeParse(body);

  if (!result.success) {
    return c.json({ error: "Validation failed", details: result.error.flatten() }, 400);
  }

  const existingTag = await db.query.tags.findFirst({
    where: eq(tags.id, tagId),
  });

  if (!existingTag) {
    return c.json({ error: "Tag not found" }, 404);
  }

  const [updatedTag] = await db
    .update(tags)
    .set(result.data)
    .where(eq(tags.id, tagId))
    .returning();

  return c.json({ tag: updatedTag });
});

tagsRoutes.delete("/:id", requireRole("admin"), async (c) => {
  const tagId = c.req.param("id");

  const existingTag = await db.query.tags.findFirst({
    where: eq(tags.id, tagId),
  });

  if (!existingTag) {
    return c.json({ error: "Tag not found" }, 404);
  }

  await db.delete(tags).where(eq(tags.id, tagId));

  return c.json({ message: "Tag deleted successfully" });
});

export default tagsRoutes;
