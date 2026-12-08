import { apiRequest } from "@/lib/api/client";
import type { PublicUser } from "@/stores/session-store";

export type UserRole = PublicUser["role"];

export type CreateUserInput = {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
};

export function createUser(input: CreateUserInput): Promise<PublicUser> {
  return apiRequest<PublicUser>("/users", {
    method: "POST",
    body: input,
  });
}
