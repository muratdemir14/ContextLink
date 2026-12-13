import type { Request, Response, NextFunction } from "express";
import { platformForToken, type Platform } from "../config.js";

declare global {
  namespace Express { interface Request { contextLinkPlatform?: Platform } }
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const authorization = req.header("authorization");
  const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) {
    res.setHeader("WWW-Authenticate", 'Bearer realm="ContextLink"');
    res.status(401).json({ error: "A valid bearer credential is required." });
    return;
  }

  const platform = platformForToken(match[1] ?? "");
  if (!platform) {
    res.setHeader("WWW-Authenticate", 'Bearer realm="ContextLink", error="invalid_token"');
    res.status(401).json({ error: "Invalid or unconfigured platform credential." });
    return;
  }

  req.contextLinkPlatform = platform;
  next();
}
