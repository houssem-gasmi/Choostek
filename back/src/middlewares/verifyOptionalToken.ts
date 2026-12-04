import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { JwtAuthPayload, ResponseResult } from "../types/types.js";

// Attach a verified account when a visitor has a session, while allowing guests through.
export const verifyOptionalToken = (req: Request, res: Response<ResponseResult<null>>, next: NextFunction) => {
  const token = req.cookies?.token;
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as Omit<JwtAuthPayload, "role"> & {
      role: JwtAuthPayload["role"] | "SuperAdmin";
    };
    req.user = { ...decoded, role: decoded.role === "SuperAdmin" ? "DigitalTeam" : decoded.role };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      status: 401,
      message: "Votre session a expiré. Reconnectez-vous ou envoyez le signalement en tant que visiteur.",
    });
  }
};
