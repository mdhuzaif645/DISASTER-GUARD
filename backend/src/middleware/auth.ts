import type { NextFunction, Request, Response } from 'express';
import { canRolePerformAction, type RbacAction } from '../../../src/lib/rules.ts';
import type { UserProfile, UserRole } from '../../../src/types/domain.ts';
import { getSupabaseAdmin } from '../integrations/supabase.ts';
import { getDemoState } from '../services/demoStore.ts';
import { AppError } from './errorHandler.ts';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isDemo: boolean;
  profile: UserProfile;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function resolveUserFromToken(token: string): Promise<AuthenticatedUser | null> {
  // Explicit Demo Mode session token (strictly isolated from Supabase production data)
  if (token.startsWith('demo:')) {
    const demoConfig = getDemoState().integrations.find((i) => i.key === 'demo_mode');
    if (demoConfig && !demoConfig.enabled) {
      throw new AppError(403, 'Demo mode is currently disabled by System Administrator.', 'DEMO_DISABLED');
    }
    const demoUserId = token.slice('demo:'.length).trim();
    const demoUser = getDemoState().users.find((u) => u.id === demoUserId && u.isActive);
    if (!demoUser) return null;
    return {
      id: demoUser.id,
      email: demoUser.email,
      fullName: demoUser.fullName,
      role: demoUser.role,
      isDemo: true,
      profile: demoUser,
    };
  }

  // Real Supabase Auth JWT validation + DB role lookup
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    throw new AppError(
      503,
      'Supabase authentication is not configured yet. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY or use Demo Mode.',
      'SUPABASE_NOT_CONFIGURED',
    );
  }

  const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !authData?.user) {
    return null;
  }

  const userId = authData.user.id;
  const { data: profileRow } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  const { data: roleRow } = await supabaseAdmin
    .from('user_roles')
    .select('role, is_active')
    .eq('user_id', userId)
    .maybeSingle();

  if (!profileRow || !profileRow.is_active) {
    throw new AppError(403, 'Account is suspended or profile missing.', 'ACCOUNT_INACTIVE');
  }

  if (!roleRow || !roleRow.is_active) {
    throw new AppError(403, 'No active role assigned to this account.', 'ROLE_MISSING');
  }

  const assignedRole = roleRow.role as UserRole;
  const profile: UserProfile = {
    id: profileRow.id,
    fullName: profileRow.full_name,
    email: profileRow.email,
    phone: profileRow.phone ?? undefined,
    phoneVerified: false,
    preferredLanguage: profileRow.preferred_language ?? 'en',
    city: profileRow.city ?? undefined,
    address: profileRow.address ?? undefined,
    role: assignedRole,
    isActive: profileRow.is_active,
    isDemo: false,
    createdAt: profileRow.created_at,
  };

  return {
    id: userId,
    email: profile.email,
    fullName: profile.fullName,
    role: assignedRole,
    isDemo: false,
    profile,
  };
}

export async function authenticateRequest(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required. Please log in.', 'UNAUTHORIZED');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'Missing bearer token.', 'UNAUTHORIZED');
    }
    const resolved = await resolveUserFromToken(token);
    if (!resolved) {
      throw new AppError(401, 'Session expired or invalid credentials.', 'INVALID_SESSION');
    }
    req.user = resolved;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        req.user = (await resolveUserFromToken(token)) ?? undefined;
      }
    }
    next();
  } catch {
    next();
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          `Access denied: requires one of [${allowedRoles.join(', ')}] role.`,
          'FORBIDDEN_ROLE',
        ),
      );
      return;
    }
    next();
  };
}

export function requireAction(action: RbacAction) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }
    if (!canRolePerformAction(req.user.role, action)) {
      next(
        new AppError(
          403,
          `Access denied: role "${req.user.role}" is not authorized to perform "${action}".`,
          'FORBIDDEN_ACTION',
        ),
      );
      return;
    }
    next();
  };
}
