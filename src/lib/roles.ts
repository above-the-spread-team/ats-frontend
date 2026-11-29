/**
 * Roles mirror `Role` in ats-backend/app/core/permissions.py. The backend is what enforces
 * them — this only decides which controls are worth showing.
 */
const MODERATOR_ROLES = new Set(["admin", "manager"]);

/** Admins and managers can remove other people's posts and comments. */
export function canModerate(
  user: { role?: string | null } | null | undefined,
): boolean {
  return !!user?.role && MODERATOR_ROLES.has(user.role);
}
