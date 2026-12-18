import crypto from 'node:crypto';
import { Router } from 'express';
import {
  canSelfRegisterRole,
  getDashboardPathForRole,
  validateLoginPortalMatch,
} from '../../../src/lib/rules.ts';
import type { UserRole } from '../../../src/types/domain.ts';
import { env, isSupabaseConfigured } from '../config/env.ts';
import { getSupabaseAdmin, getSupabasePublic } from '../integrations/supabase.ts';
import { authenticateRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { recordAuditLog } from '../services/auditService.ts';
import { getDemoState, resetDemoState } from '../services/demoStore.ts';
import {
  bootstrapAdminSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerCitizenSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../validators/schemas.ts';

export const authRouter = Router();

// Public Citizen-only Registration
authRouter.post('/register', async (req, res, next) => {
  try {
    const body = registerCitizenSchema.parse(req.body);

    // Explicitly block any attempt to self-register a privileged role
    if (body.role && !canSelfRegisterRole(body.role)) {
      throw new AppError(
        403,
        'Privileged roles (Responder, Government Official, System Administrator) cannot be created via public registration.',
        'PRIVILEGED_REGISTRATION_FORBIDDEN',
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      throw new AppError(
        503,
        'Supabase is not configured yet. Please configure SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY or explore Demo Mode.',
        'SUPABASE_NOT_CONFIGURED',
      );
    }

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: {
        full_name: body.fullName,
      },
    });

    if (createError || !created.user) {
      throw new AppError(400, createError?.message || 'Unable to register account.', 'REGISTRATION_FAILED');
    }

    const userId = created.user.id;
    const { error: profileError } = await supabaseAdmin.from('profiles').insert({
      id: userId,
      full_name: body.fullName,
      email: body.email,
      phone: body.phone || null,
      preferred_language: body.preferredLanguage,
      city: body.city ?? null,
      address: body.address ?? null,
      privacy_consent_at: new Date().toISOString(),
      is_active: true,
    });

    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new AppError(500, profileError.message, 'PROFILE_CREATE_FAILED');
    }

    const { error: roleError } = await supabaseAdmin.from('user_roles').insert({
      user_id: userId,
      role: 'citizen',
      is_active: true,
    });

    if (roleError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new AppError(500, roleError.message, 'ROLE_ASSIGN_FAILED');
    }

    await supabaseAdmin.from('user_notification_preferences').insert({ user_id: userId });

    await recordAuditLog({
      actorId: userId,
      actorRole: 'citizen',
      action: 'CITIZEN_REGISTERED',
      resourceType: 'profile',
      resourceId: userId,
      details: { email: body.email, phoneProvided: Boolean(body.phone), phoneVerified: false },
      ipAddress: req.ip,
      isDemo: false,
    });

    res.status(201).json({
      message: 'Citizen account registered successfully. You may now sign in via the Citizen Login portal.',
      user: {
        id: userId,
        email: body.email,
        fullName: body.fullName,
        phone: body.phone || undefined,
        phoneVerified: false,
        role: 'citizen',
      },
    });
  } catch (err) {
    next(err);
  }
});

// Login with Backend Role Verification against Selected Portal
authRouter.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const supabasePublic = getSupabasePublic();
    const supabaseAdmin = getSupabaseAdmin();

    if (!supabasePublic || !supabaseAdmin) {
      throw new AppError(
        503,
        'Supabase authentication is not connected yet. Configure Supabase environment secrets or use Demo Mode for college presentation.',
        'SUPABASE_NOT_CONFIGURED',
      );
    }

    const { data, error } = await supabasePublic.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });

    if (error || !data.session || !data.user) {
      throw new AppError(401, 'Invalid email address or password.', 'INVALID_CREDENTIALS');
    }

    const userId = data.user.id;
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
      throw new AppError(403, 'This account is suspended or deactivated. Contact your System Administrator.', 'ACCOUNT_SUSPENDED');
    }

    if (!roleRow || !roleRow.is_active) {
      throw new AppError(403, 'No active role assigned to this account.', 'NO_ACTIVE_ROLE');
    }

    const assignedRole = roleRow.role as UserRole;
    const portalCheck = validateLoginPortalMatch(body.selectedPortalRole, assignedRole);
    if (!portalCheck.allowed) {
      await recordAuditLog({
        actorId: userId,
        actorRole: assignedRole,
        action: 'LOGIN_PORTAL_MISMATCH',
        resourceType: 'auth',
        details: { selectedPortalRole: body.selectedPortalRole, assignedRole },
        ipAddress: req.ip,
        isDemo: false,
      });
      throw new AppError(403, portalCheck.message || 'Portal role mismatch.', 'PORTAL_ROLE_MISMATCH');
    }

    await recordAuditLog({
      actorId: userId,
      actorRole: assignedRole,
      action: 'USER_LOGIN',
      resourceType: 'auth',
      details: { portal: body.selectedPortalRole },
      ipAddress: req.ip,
      isDemo: false,
    });

    res.json({
      accessToken: data.session.access_token,
      expiresAt: data.session.expires_at,
      redirectTo: getDashboardPathForRole(assignedRole),
      user: {
        id: profileRow.id,
        fullName: profileRow.full_name,
        email: profileRow.email,
        phone: profileRow.phone ?? undefined,
        phoneVerified: false,
        preferredLanguage: profileRow.preferred_language,
        city: profileRow.city,
        address: profileRow.address,
        role: assignedRole,
        isActive: profileRow.is_active,
        isDemo: false,
        createdAt: profileRow.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Password Reset Request (Zero-cost email recovery link)
authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const body = forgotPasswordSchema.parse(req.body);
    const supabasePublic = getSupabasePublic();
    if (!supabasePublic) {
      throw new AppError(
        503,
        'Password reset emails require Supabase Authentication configuration.',
        'SUPABASE_NOT_CONFIGURED',
      );
    }
    const { error } = await supabasePublic.auth.resetPasswordForEmail(body.email, {
      redirectTo: `${env.appUrl}/reset-password`,
    });
    if (error) {
      throw new AppError(400, error.message, 'RESET_FAILED');
    }
    res.json({
      message: 'If an account matches that email, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
});

// Complete Password Reset using Supabase recovery access token
authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const body = resetPasswordSchema.parse(req.body);
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      throw new AppError(
        503,
        'Password reset requires Supabase Authentication configuration.',
        'SUPABASE_NOT_CONFIGURED',
      );
    }

    const { data: authData, error: tokenErr } = await supabaseAdmin.auth.getUser(body.accessToken);
    if (tokenErr || !authData?.user) {
      throw new AppError(
        401,
        'Password recovery link has expired or is invalid. Request a new reset link.',
        'INVALID_RECOVERY_TOKEN',
      );
    }

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(authData.user.id, {
      password: body.newPassword,
    });
    if (updateErr) {
      throw new AppError(400, updateErr.message, 'PASSWORD_RESET_FAILED');
    }

    await recordAuditLog({
      actorId: authData.user.id,
      action: 'PASSWORD_RESET_COMPLETED',
      resourceType: 'auth',
      resourceId: authData.user.id,
      ipAddress: req.ip,
      isDemo: false,
    });

    res.json({
      message: 'Your password has been updated. You can now sign in with your new password.',
    });
  } catch (err) {
    next(err);
  }
});

// Authenticated Password Change
authRouter.post('/change-password', authenticateRequest, async (req, res, next) => {
  try {
    const body = changePasswordSchema.parse(req.body);
    const user = req.user!;

    if (user.isDemo) {
      throw new AppError(
        400,
        'Demo Mode accounts use simulated sessions without passwords. Sign in with a live Supabase account to change passwords.',
        'DEMO_PASSWORD_IMMUTABLE',
      );
    }

    const supabasePublic = getSupabasePublic();
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabasePublic || !supabaseAdmin) {
      throw new AppError(503, 'Supabase Authentication is not configured.', 'SUPABASE_NOT_CONFIGURED');
    }

    const { error: verifyErr } = await supabasePublic.auth.signInWithPassword({
      email: user.email,
      password: body.currentPassword,
    });
    if (verifyErr) {
      throw new AppError(401, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
    }

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
      password: body.newPassword,
    });
    if (updateErr) {
      throw new AppError(400, updateErr.message, 'PASSWORD_CHANGE_FAILED');
    }

    await recordAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: 'USER_PASSWORD_CHANGED',
      resourceType: 'auth',
      resourceId: user.id,
      ipAddress: req.ip,
      isDemo: false,
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// First-Run Initial System Administrator Setup Status (No hardcoded credentials)
authRouter.get('/bootstrap-status', async (_req, res, next) => {
  try {
    if (!isSupabaseConfigured()) {
      res.json({
        supabaseConfigured: false,
        adminExists: false,
        bootstrapSecretConfigured: Boolean(env.adminBootstrapSecret),
      });
      return;
    }
    const admin = getSupabaseAdmin()!;
    const { count, error } = await admin
      .from('user_roles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'system_administrator')
      .eq('is_active', true);

    if (error) {
      res.json({
        supabaseConfigured: true,
        adminExists: false,
        bootstrapSecretConfigured: Boolean(env.adminBootstrapSecret),
        schemaPending: true,
      });
      return;
    }

    res.json({
      supabaseConfigured: true,
      adminExists: (count ?? 0) > 0,
      bootstrapSecretConfigured: Boolean(env.adminBootstrapSecret),
    });
  } catch (err) {
    next(err);
  }
});

// Secure Initial Administrator Bootstrap (Requires ADMIN_BOOTSTRAP_SECRET & locks once an admin exists)
authRouter.post('/bootstrap-admin', async (req, res, next) => {
  try {
    const body = bootstrapAdminSchema.parse(req.body);
    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      throw new AppError(503, 'Supabase must be configured before creating the initial administrator.', 'SUPABASE_NOT_CONFIGURED');
    }
    if (!env.adminBootstrapSecret) {
      throw new AppError(
        403,
        'ADMIN_BOOTSTRAP_SECRET is not set on the server. Set it in server environment secrets first.',
        'BOOTSTRAP_SECRET_MISSING',
      );
    }

    const expected = Buffer.from(env.adminBootstrapSecret);
    const provided = Buffer.from(body.bootstrapSecret);
    if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
      throw new AppError(403, 'Invalid administrator bootstrap secret.', 'INVALID_BOOTSTRAP_SECRET');
    }

    const { count } = await supabaseAdmin
      .from('user_roles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'system_administrator')
      .eq('is_active', true);

    if ((count ?? 0) > 0) {
      throw new AppError(
        409,
        'An initial System Administrator already exists. Use an existing administrator account to provision additional admins.',
        'ADMIN_ALREADY_EXISTS',
      );
    }

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: { full_name: body.fullName },
    });

    if (createError || !created.user) {
      throw new AppError(400, createError?.message || 'Failed to create initial administrator.', 'ADMIN_CREATE_FAILED');
    }

    const adminId = created.user.id;
    await supabaseAdmin.from('profiles').insert({
      id: adminId,
      full_name: body.fullName,
      email: body.email,
      preferred_language: 'en',
      privacy_consent_at: new Date().toISOString(),
      is_active: true,
    });

    await supabaseAdmin.from('user_roles').insert({
      user_id: adminId,
      role: 'system_administrator',
      assigned_by: adminId,
      is_active: true,
    });

    await recordAuditLog({
      actorId: adminId,
      actorRole: 'system_administrator',
      action: 'INITIAL_ADMIN_BOOTSTRAPPED',
      resourceType: 'user_roles',
      resourceId: adminId,
      ipAddress: req.ip,
      isDemo: false,
    });

    res.status(201).json({
      message: 'Initial System Administrator provisioned. You can now sign in via the System Administrator portal.',
    });
  } catch (err) {
    next(err);
  }
});

// Current authenticated user profile
authRouter.get('/me', authenticateRequest, (req, res) => {
  res.json({ user: req.user!.profile });
});

authRouter.patch('/profile', authenticateRequest, async (req, res, next) => {
  try {
    const body = updateProfileSchema.parse(req.body);
    if (req.user!.isDemo) {
      const target = getDemoState().users.find((u) => u.id === req.user!.id);
      if (target) {
        if (body.fullName !== undefined) target.fullName = body.fullName;
        if (body.phone !== undefined) target.phone = body.phone;
        if (body.preferredLanguage !== undefined) target.preferredLanguage = body.preferredLanguage;
        if (body.city !== undefined) target.city = body.city;
        if (body.address !== undefined) target.address = body.address;
      }
      res.json({ user: target });
      return;
    }

    const admin = getSupabaseAdmin()!;
    const { data, error } = await admin
      .from('profiles')
      .update({
        ...(body.fullName !== undefined ? { full_name: body.fullName } : {}),
        ...(body.phone !== undefined ? { phone: body.phone } : {}),
        ...(body.preferredLanguage !== undefined ? { preferred_language: body.preferredLanguage } : {}),
        ...(body.city !== undefined ? { city: body.city } : {}),
        ...(body.address !== undefined ? { address: body.address } : {}),
      })
      .eq('id', req.user!.id)
      .select('*')
      .single();

    if (error) throw new AppError(400, error.message, 'PROFILE_UPDATE_FAILED');
    res.json({
      user: {
        ...req.user!.profile,
        fullName: data.full_name,
        phone: data.phone,
        preferredLanguage: data.preferred_language,
        city: data.city,
        address: data.address,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Demo Mode Endpoints (Explicitly Isolated College Presentation Mode)
authRouter.get('/demo/accounts', (_req, res) => {
  const demoSetting = getDemoState().integrations.find((i) => i.key === 'demo_mode');
  res.json({
    enabled: demoSetting?.enabled ?? true,
    accounts: getDemoState().users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      city: u.city,
    })),
  });
});

authRouter.post('/demo/session', (req, res, next) => {
  try {
    const demoSetting = getDemoState().integrations.find((i) => i.key === 'demo_mode');
    if (demoSetting && !demoSetting.enabled) {
      throw new AppError(403, 'Demo Mode has been disabled by the System Administrator.', 'DEMO_DISABLED');
    }
    const role = (req.body?.role as UserRole | undefined) || 'citizen';
    const userId = req.body?.userId as string | undefined;
    const demoUser =
      (userId ? getDemoState().users.find((u) => u.id === userId) : undefined) ||
      getDemoState().users.find((u) => u.role === role);

    if (!demoUser || !demoUser.isActive) {
      throw new AppError(404, 'Demo profile not found or inactive.', 'DEMO_USER_NOT_FOUND');
    }

    res.json({
      accessToken: `demo:${demoUser.id}`,
      redirectTo: getDashboardPathForRole(demoUser.role),
      user: demoUser,
      isDemo: true,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/demo/reset', (_req, res) => {
  resetDemoState();
  res.json({ message: 'Demo mode dataset reset to clean initial presentation state.' });
});
