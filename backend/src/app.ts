import express from "express";
import { healthRouter } from "./routes/health";

export const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(healthRouter);
