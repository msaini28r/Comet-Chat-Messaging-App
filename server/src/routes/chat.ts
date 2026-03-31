import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { assertCometChatConfigured, isCometChatConfigured } from "../config.js";
import { cometchatCreateAuthToken } from "../cometchat.js";
import { authMiddleware, getAuthed } from "../middleware/auth.js";

export const chatRouter = Router();
chatRouter.use(authMiddleware);

/** Server-issued CometChat auth token (preferred over client-side auth key). */
chatRouter.get("/cometchat-token", async (req, res) => {
  const { userId } = getAuthed(req);
  if (!isCometChatConfigured()) {
    res.status(503).json({ error: "CometChat not configured on server" });
    return;
  }
  try {
    const authToken = await cometchatCreateAuthToken(userId);
    res.json({ uid: userId, authToken });
  } catch (e) {
    res.status(502).json({
      error: "Failed to create CometChat token",
      detail: e instanceof Error ? e.message : String(e),
    });
  }
});

const canChatSchema = z.object({ otherUserId: z.string().uuid() });

/** Authoritative check: only friends may chat (UI + integration guard). */
chatRouter.get("/can-chat/:otherUserId", async (req, res) => {
  const { userId } = getAuthed(req);
  const parsed = canChatSchema.safeParse({ otherUserId: req.params.otherUserId });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid user id" });
    return;
  }
  const { otherUserId } = parsed.data;
  if (otherUserId === userId) {
    res.status(400).json({ error: "Invalid target" });
    return;
  }
  const ok = await prisma.friendship.findFirst({
    where: { userId, friendId: otherUserId },
  });
  if (!ok) {
    res.status(403).json({ allowed: false });
    return;
  }
  res.json({ allowed: true });
});

chatRouter.get("/health-cometchat", (_req, res) => {
  try {
    assertCometChatConfigured();
    res.json({ configured: true });
  } catch {
    res.json({ configured: false });
  }
});
