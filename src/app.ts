import "dotenv/config";
import express from "express";
import user from "./routes/user.js";
import post from "./routes/post.js";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";
import { dataBaseConnect, isDBHealthy, closeDB } from "./config/database.js";
import { UserModel } from "./models/User.js";
import mongoose from "mongoose";
import type { Server } from "node:http";
import { pathToFileURL } from "node:url";
const PORT = Number(process.env.PORT) || 3001;
// Экспорт позволяет Supertest обращаться к настоящим маршрутам без запуска процесса.
export const app = express();

app.use(helmet());
app.use(cors({ origin: "http://localhost:5173" }));
app.use(morgan("dev"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/users", user);
app.use("/api/posts", post);
app.get("/", (_req, res) => {
  res.status(200).json({
    name: "Users and Posts REST API",
    version: "1.0.0",
    links: {
      users: "/api/users",
      posts: "/api/posts",
      DBhealth: "/DBhealth",
    },
  });
});
app.get("/DBhealth", (_req, res) => {
  const isDBhealthy = isDBHealthy();
  if (!isDBhealthy) {
    res.status(503).json({ status: "error", dataBase: "disconnected" });
    return;
  }
  res.status(200).json({ status: true, dataBase: "connected" });
});

let server: Server | undefined;
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown === true) return;

  isShuttingDown = true;

  console.log(`${signal} received, shutting down...`);
  const currentServer = server;
  try {
    if (currentServer) {
      //если сервер есть
      await new Promise<void>((resolve, reject) => {
        currentServer.close((err) => {
          if (err) {
            reject(err); //если сервер завершиться с ошибка Reject
            return;
          }
          resolve(); //если успешно Resolve
        });
      });
    }
  } finally {
    //в любом случаем отключаемся от базы данных
    await closeDB();
  }
  process.exitCode = 0; //ОП сообщает об успешном завершении процесса
}

app.use(notFoundHandler);
app.use(errorHandler);

async function start(): Promise<void> {
  await dataBaseConnect();
  console.log("Database:", mongoose.connection.name);
  console.log("Collection:", UserModel.collection.name);
  await new Promise<void>((resolve, reject) => {
    server = app.listen(PORT, (err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });

  console.log(`Server: http://localhost:${PORT}`);
}

// Только прямой запуск открывает HTTP-порт и регистрирует обработчики сигналов.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.on("SIGINT", () => {
    void shutdown("SIGINT").catch((err: unknown) => {
      console.error("Shutdown failed:", err);
      process.exitCode = 1;
    });
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM").catch((err: unknown) => {
      console.error("Shutdown failed:", err);
      process.exitCode = 1;
    });
  });

  void start().catch(async (err: unknown) => {
    console.error("StartUp is failed:", err);
    process.exitCode = 1;

    try {
      await closeDB();
    } catch (dbErr) {
      console.error("Database cleanup failed:", dbErr);
    }
  });
}
