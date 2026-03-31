import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "../auth/jwt.js";

export type AuthedRequest = Request & { userId: string; userEmail: string };

export function getAuthed(req: Request): AuthedRequest {
  return req as AuthedRequest;
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: "Missing bearer token" });
    return;
  }
  try {
    const payload = verifyToken(token);
    (req as AuthedRequest).userId = payload.sub;
    (req as AuthedRequest).userEmail = payload.email;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}
