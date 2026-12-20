import { Router } from "express";

export const healthRouter = Router();
export function healthPayload() {
  return { status: "ok" as const, timestamp: new Date().toISOString(), version: process.env.APP_VERSION ?? "dev" };
}

healthRouter.get("/health", (_request, response) => response.json(healthPayload()));
