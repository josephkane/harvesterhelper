// Lint self-test fixture: comparing role names outside the roles module must be rejected (ST-5).
type Role = "manager" | "crew";
export function canTerminate(role: Role): boolean {
  if (role === "manager") return true;
  switch (role) {
    case "crew":
      return false;
  }
  return false;
}
