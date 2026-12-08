import { z } from "zod";

const USER_ROLES = ["Staff", "Manager", "Viewer", "Admin"] as const;

export const createUserSchema = z.object({
  fullName: z.string().trim().min(1, "Enter a full name"),
  email: z.email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(USER_ROLES),
});
