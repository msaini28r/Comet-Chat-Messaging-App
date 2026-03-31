import http from "node:http";
import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import { config } from "./config.js";
import { authRouter } from "./routes/auth.js";
import { usersRouter } from "./routes/users.js";
import { createFriendsRouter } from "./routes/friends.js";
import { chatRouter } from "./routes/chat.js";
import { attachSocketAuth } from "./socket.js";

const app = express();
app.use(
  cors({
    origin: config.clientOrigin,
    credentials: true,
  })
);
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: config.clientOrigin, credentials: true },
});

attachSocketAuth(io);

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/friends", createFriendsRouter(io));
app.use("/api/chat", chatRouter);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

server.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
