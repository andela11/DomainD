export const PRIMARY_ADMIN_EMAIL = 'andelacyrille11@gmail.com';

export function isPrimaryAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === PRIMARY_ADMIN_EMAIL;
}

export function isSuperAdmin(user?: { email?: string | null; emailVerified?: boolean } | null): boolean {
  return Boolean(user?.emailVerified === true && isPrimaryAdminEmail(user.email));
}

export function hasUnlimitedQuota(user?: { email?: string | null; emailVerified?: boolean } | null): boolean {
  return isSuperAdmin(user);
}
