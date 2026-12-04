import { NextFunction, Request, Response } from "express";
import { JwtAuthPayload } from "../types/types.js";
import jwt from "jsonwebtoken";
import { ResponseResult } from "../types/types.js";

// Read the signed-in identity from the HTTP-only session cookie before protected handlers run.
export const verifyToken = (req: Request, res: Response<ResponseResult<null>>, next: NextFunction) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({
      message: "You are not authenticated. Please login to continue.",
      status: 401,
      success: false,
    });
  }

  let user: JwtAuthPayload;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as Omit<JwtAuthPayload, "role"> & {
      role: JwtAuthPayload["role"] | "SuperAdmin";
    };
    user = { ...decoded, role: decoded.role === "SuperAdmin" ? "DigitalTeam" : decoded.role };
  } catch (error) {
    console.error("JWT Verification Error:", error); // Log JWT verification errors
    return res.status(401).json({
      message: "You are not authenticated. Please login to continue.",
      status: 401,
      success: false,
    });
  }

  if (!user) {
    return res.status(401).json({
      message: "You are not authenticated. Please login to continue.",
      status: 401,
      success: false,
    });
  }

  req.user = user;
  next();
};
