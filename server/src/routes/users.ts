import { Router } from "express";
import { prisma } from "../db.js";
import { authMiddleware, getAuthed } from "../middleware/auth.js";

export const usersRouter = Router();

usersRouter.use(authMiddleware);

/** Discovery list: everyone except self, with relationship hints. */
usersRouter.get("/", async (req, res) => {
  const { userId } = getAuthed(req);
  const others = await prisma.user.findMany({
    where: { id: { not: userId } },
    select: { id: true, email: true, displayName: true, createdAt: true },
    orderBy: { displayName: "asc" },
  });

  const [friendships, outgoing, incoming] = await Promise.all([
    prisma.friendship.findMany({
      where: { userId },
      select: { friendId: true },
    }),
    prisma.friendRequest.findMany({
      where: { fromUserId: userId, status: "PENDING" },
      select: { toUserId: true },
    }),
    prisma.friendRequest.findMany({
      where: { toUserId: userId, status: "PENDING" },
      select: { fromUserId: true },
    }),
  ]);

  const friendSet = new Set(friendships.map((f) => f.friendId));
  const outgoingSet = new Set(outgoing.map((r) => r.toUserId));
  const incomingSet = new Set(incoming.map((r) => r.fromUserId));

  res.json(
    others.map((u) => {
      let relation: "none" | "friends" | "request_sent" | "request_received" = "none";
      if (friendSet.has(u.id)) relation = "friends";
      else if (outgoingSet.has(u.id)) relation = "request_sent";
      else if (incomingSet.has(u.id)) relation = "request_received";
      return {
        id: u.id,
        email: u.email,
        displayName: u.displayName,
        relation,
      };
    })
  );
});
