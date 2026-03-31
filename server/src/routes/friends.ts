import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authMiddleware, getAuthed } from "../middleware/auth.js";
import { cometchatAddFriends } from "../cometchat.js";
import type { Server } from "socket.io";

const sendSchema = z.object({ toUserId: z.string().uuid() });

export function createFriendsRouter(io: Server) {
  const friendsRouter = Router();
  friendsRouter.use(authMiddleware);

  friendsRouter.post("/requests", async (req, res) => {
    const { userId } = getAuthed(req);
    const parsed = sendSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const { toUserId } = parsed.data;
    if (toUserId === userId) {
      res.status(400).json({ error: "Cannot friend yourself" });
      return;
    }
    const target = await prisma.user.findUnique({ where: { id: toUserId } });
    if (!target) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const existingFriend = await prisma.friendship.findFirst({
      where: {
        OR: [
          { userId, friendId: toUserId },
          { userId: toUserId, friendId: userId },
        ],
      },
    });
    if (existingFriend) {
      res.status(409).json({ error: "Already friends" });
      return;
    }
    const pending = await prisma.friendRequest.findFirst({
      where: {
        OR: [
          { fromUserId: userId, toUserId, status: "PENDING" },
          { fromUserId: toUserId, toUserId: userId, status: "PENDING" },
        ],
      },
    });
    if (pending) {
      res.status(409).json({ error: "A pending request already exists" });
      return;
    }

    const request = await prisma.friendRequest.create({
      data: { fromUserId: userId, toUserId, status: "PENDING" },
      include: {
        fromUser: { select: { id: true, displayName: true, email: true } },
      },
    });

    io.to(roomFor(toUserId)).emit("friend-request:new", {
      id: request.id,
      fromUser: request.fromUser,
      createdAt: request.createdAt,
    });
    res.status(201).json({
      id: request.id,
      toUserId: request.toUserId,
      status: request.status,
      createdAt: request.createdAt,
    });
  });

  friendsRouter.get("/requests/incoming", async (req, res) => {
    const { userId } = getAuthed(req);
    const list = await prisma.friendRequest.findMany({
      where: { toUserId: userId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      include: {
        fromUser: { select: { id: true, displayName: true, email: true } },
      },
    });
    res.json(
      list.map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        fromUser: r.fromUser,
      }))
    );
  });

  friendsRouter.post("/requests/:id/accept", async (req, res) => {
    const { userId } = getAuthed(req);
    const { id } = req.params;
    const reqRow = await prisma.friendRequest.findUnique({
      where: { id },
      include: { fromUser: true, toUser: true },
    });
    if (!reqRow || reqRow.toUserId !== userId || reqRow.status !== "PENDING") {
      res.status(404).json({ error: "Request not found" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.friendRequest.update({
        where: { id },
        data: { status: "ACCEPTED" },
      });
      await tx.friendship.create({
        data: { userId: reqRow.fromUserId, friendId: reqRow.toUserId },
      });
      await tx.friendship.create({
        data: { userId: reqRow.toUserId, friendId: reqRow.fromUserId },
      });
    });

    try {
      await cometchatAddFriends(reqRow.fromUserId, reqRow.toUserId);
    } catch (e) {
      res.status(502).json({
        error: "Friendship saved but CometChat sync failed. Retry or check dashboard.",
        detail: e instanceof Error ? e.message : String(e),
      });
      return;
    }

    io.to(roomFor(reqRow.fromUserId)).emit("friend-request:accepted", {
      requestId: id,
      friend: { id: userId, displayName: reqRow.toUser.displayName },
    });
    res.json({ ok: true });
  });

  friendsRouter.post("/requests/:id/reject", async (req, res) => {
    const { userId } = getAuthed(req);
    const { id } = req.params;
    const reqRow = await prisma.friendRequest.findUnique({ where: { id } });
    if (!reqRow || reqRow.toUserId !== userId || reqRow.status !== "PENDING") {
      res.status(404).json({ error: "Request not found" });
      return;
    }
    await prisma.friendRequest.update({
      where: { id },
      data: { status: "REJECTED" },
    });
    res.json({ ok: true });
  });

  friendsRouter.get("/list", async (req, res) => {
    const { userId } = getAuthed(req);
    const rows = await prisma.friendship.findMany({
      where: { userId },
      include: {
        friend: { select: { id: true, displayName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(rows.map((r) => r.friend));
  });

  return friendsRouter;
}

function roomFor(userId: string): string {
  return `user:${userId}`;
}
