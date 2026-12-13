import type { Request, Response, NextFunction } from "express";
import { platformForToken, type Platform } from "../config.js";

declare global {
  namespace Express { interface Request { contextLinkPlatform?: Platform } }
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const match = req.header("authorization")?.match(/^Bearer\s+(.+)$/i);
  if (!match) { res.status(401).json({ error: "Bearer token required" }); return; }
  const platform = platformForToken(match[1] ?? "");
  if (!platform) { res.status(401).json({ error: "Invalid or unconfigured platform credential" }); return; }
  req.contextLinkPlatform = platform;
  next();
}
