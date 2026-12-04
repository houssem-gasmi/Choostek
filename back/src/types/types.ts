// src/types/types.ts

import { ChoosTekUserType } from "../models/ChoosTekUser.js";

// Shared backend contracts for authorization and consistent API responses.
export type Role = "SuperAdmin" | "DigitalTeam" | "Customer";

export type JwtAuthPayload = {
  id: string;
  email: string;
  role: Role;
};

type SuccessResponse<T> = {
  data: T;
  message: string;
  status: number;
  success: true;
};

type ErrorResponse = {
  message: string;
  status: number;
  success: false;
};

/** Wrap successful and failed API responses while preserving the success-data type. */
export type ResponseResult<T> = SuccessResponse<T> | ErrorResponse;

// New type for response with token

// Define a custom type that includes the token
export type ResponseWithToken = Omit<ChoosTekUserType, "password"> & { token: string };
