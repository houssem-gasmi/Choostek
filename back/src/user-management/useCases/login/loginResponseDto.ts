import { Role } from "../../../types/types.js";

// Public login response shape; password and internal account flags are intentionally omitted.
export interface LoginResponseDto {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  role: Role;
}
