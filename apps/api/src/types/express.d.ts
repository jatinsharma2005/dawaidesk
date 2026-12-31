import type { Role } from '../config/permissions';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  pharmacyId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
