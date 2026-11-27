// Lint self-test fixture: the roles module is the one place allowed to name roles (ST-5).
// This file must produce no farm/no-role-name-comparison error.
type Role = "manager" | "crew";
export const isManager = (role: Role): boolean => role === "manager";
