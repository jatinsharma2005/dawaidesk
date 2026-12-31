/**
 * Role-based access control.
 *
 * owner  – the pharmacy owner / licence holder. Full access, including user
 *          management and marking records as verified against originals.
 * admin  – authorised administrator. Manages all pharmacy information but
 *          cannot verify records, manage users or reconfigure legal metadata.
 * staff  – counter staff. Can maintain inventory only.
 *
 * Nobody — including the owner — can modify or delete audit records through
 * the application; the AuditLog model rejects updates and deletes.
 */
export const ROLES = ['owner', 'admin', 'staff'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'pharmacy:write',
  'licence:write',
  'pharmacist:write',
  'verification:manage',
  'documents:read',
  'inventory:write',
  'inventory:import',
  'compliance:write',
  'compliance:configure',
  'audit:read',
  'qr:generate',
  'settings:write',
  'users:manage',
  'media:write',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  admin: [
    'pharmacy:write',
    'licence:write',
    'pharmacist:write',
    'documents:read',
    'inventory:write',
    'inventory:import',
    'compliance:write',
    'audit:read',
    'qr:generate',
    'settings:write',
    'media:write',
  ],
  staff: ['inventory:write', 'inventory:import', 'qr:generate'],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function permissionsFor(role: Role): Permission[] {
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}
