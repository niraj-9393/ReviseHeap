import "dotenv/config";
import express from "express";
import apiRouter from "./routes/index.js";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./utils/auth.js";
import cors from "cors";
import { alluser } from "./features/questions/question.controller.js";


const app = express();
const port = process.env.PORT ?? 3000;
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://revise-heap.vercel.app",
      "chrome-extension://fkbfodboipcbhldoamaaimkkbhljjljj",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  }),
);

app.use(express.json());
app.get("/", (_req, res) => {
  res.json({ message: "TypeScript server is running" });
});
app.use("/api", apiRouter);
app.get("/health", (_req, res) => {
  console.log("HEALTH API CALLED");

  res.status(200).json({
    status: "ok",
    message: "ReviseHeap API is running",
  });
});
app.all("/api/auth/{*any}", toNodeHandler(auth));
app.get("/all/user", alluser);



app.post("/test", (req, res) => {
  console.log("TEST ROUTE HIT");
  res.json({ message: "working" });
});
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
