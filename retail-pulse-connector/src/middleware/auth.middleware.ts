import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { AuthRole, AuthSession, AuthUser } from '../models/types.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser & { jti: string; exp: number };
}

interface StoredCredential {
  username: string;
  role: AuthRole;
  display_name: string;
  salt: string;
  hash: string;
}

const TOKEN_TTL_SECONDS = 8 * 60 * 60;
const REVOKED_TOKEN_JTIS = new Set<string>();
const LOGIN_ATTEMPTS = new Map<string, { count: number; resetAt: number }>();

function resolveAuthSecret(): string {
  const envSecret = process.env.AUTH_SECRET;
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: AUTH_SECRET environment variable (>= 32 chars) is required in production.');
  }
  // Ephemeral 256-bit secret per dev/test runtime when AUTH_SECRET is not provided
  return crypto.randomBytes(32).toString('hex');
}

const SIGNING_SECRET = resolveAuthSecret();

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function buildCredentialDirectory(): Map<string, StoredCredential> {
  const isProd = process.env.NODE_ENV === 'production';
  const specs: Array<{ username: string; pass: string | undefined; role: AuthRole; displayName: string }> = [
    {
      username: (process.env.RETAILPULSE_ADMIN_USER || 'admin').toLowerCase(),
      pass: process.env.RETAILPULSE_ADMIN_PASS || (isProd ? undefined : 'admin123'),
      role: 'admin',
      displayName: 'Platform Administrator'
    },
    {
      username: (process.env.RETAILPULSE_ANALYST_USER || 'analyst').toLowerCase(),
      pass: process.env.RETAILPULSE_ANALYST_PASS || (isProd ? undefined : 'analyst123'),
      role: 'analyst',
      displayName: 'Business Intelligence Analyst'
    },
    {
      username: (process.env.RETAILPULSE_VIEWER_USER || 'viewer').toLowerCase(),
      pass: process.env.RETAILPULSE_VIEWER_PASS || (isProd ? undefined : 'viewer123'),
      role: 'viewer',
      displayName: 'Stakeholder Viewer'
    }
  ];

  const dir = new Map<string, StoredCredential>();
  for (const s of specs) {
    if (!s.pass) continue;
    const salt = crypto.randomBytes(16).toString('hex');
    dir.set(s.username, {
      username: s.username,
      role: s.role,
      display_name: s.displayName,
      salt,
      hash: hashPassword(s.pass, salt)
    });
  }
  return dir;
}

const USER_DIRECTORY = buildCredentialDirectory();

function timingSafeCompareStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signTokenPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', SIGNING_SECRET).update(payloadB64).digest('base64url');
}

export function issueSessionToken(user: AuthUser): AuthSession {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + TOKEN_TTL_SECONDS;
  const payload = {
    sub: user.username,
    role: user.role,
    display_name: user.display_name,
    iat: nowSec,
    exp: expSec,
    jti: crypto.randomUUID()
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signTokenPayload(payloadB64);
  return {
    token: `rp1.${payloadB64}.${sig}`,
    user,
    issued_at: new Date(nowSec * 1000).toISOString(),
    expires_at: new Date(expSec * 1000).toISOString()
  };
}

export function verifyCredentials(username: string, password: string): AuthUser | null {
  const normalized = String(username || '').trim().toLowerCase();
  const entry = USER_DIRECTORY.get(normalized);
  if (!entry || typeof password !== 'string' || password.length === 0) {
    return null;
  }
  const computed = hashPassword(password, entry.salt);
  if (!timingSafeCompareStr(computed, entry.hash)) {
    return null;
  }
  return {
    username: entry.username,
    role: entry.role,
    display_name: entry.display_name
  };
}

export function verifySessionToken(token: string): (AuthUser & { jti: string; exp: number }) | null {
  if (!token || !token.startsWith('rp1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, payloadB64, sig] = parts;
  const expectedSig = signTokenPayload(payloadB64);
  if (!timingSafeCompareStr(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed.sub || !parsed.role || !parsed.jti || typeof parsed.exp !== 'number') return null;
    if (parsed.exp <= nowSec) return null;
    if (REVOKED_TOKEN_JTIS.has(parsed.jti)) return null;
    return {
      username: parsed.sub,
      role: parsed.role as AuthRole,
      display_name: parsed.display_name || parsed.sub,
      jti: parsed.jti,
      exp: parsed.exp
    };
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string): void {
  const verified = verifySessionToken(token);
  if (verified) {
    REVOKED_TOKEN_JTIS.add(verified.jti);
  }
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader === 'string') {
    const cookies = cookieHeader.split(';');
    for (const item of cookies) {
      const idx = item.indexOf('=');
      if (idx > 0) {
        const k = item.slice(0, idx).trim();
        const v = item.slice(idx + 1).trim();
        if (k === 'rp_session' && v) return decodeURIComponent(v);
      }
    }
  }
  return null;
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 20;
  const bucket = LOGIN_ATTEMPTS.get(ip);
  if (!bucket || now > bucket.resetAt) {
    LOGIN_ATTEMPTS.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  bucket.count += 1;
  if (bucket.count > maxAttempts) {
    return { allowed: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

/**
 * Validates token if provided cleanly; rejects malformed/tampered/revoked tokens with 401.
 * Allows anonymous access only on public read routes when REQUIRE_BACKEND_AUTH != 'true'.
 */
export function attachOptionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  if (!token) {
    if (process.env.REQUIRE_BACKEND_AUTH === 'true') {
      res.status(401).json({
        success: false,
        error_category: 'AUTH_REQUIRED',
        auth_required: true,
        message: 'Authentication required. Sign in at POST /api/auth/login.'
      });
      return;
    }
    next();
    return;
  }

  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({
      success: false,
      error_category: 'INVALID_TOKEN',
      auth_required: true,
      message: 'Invalid, expired, or revoked authentication token.'
    });
    return;
  }
  req.user = user;
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({
      success: false,
      error_category: 'AUTH_REQUIRED',
      auth_required: true,
      message: 'Authentication required for this protected endpoint.'
    });
    return;
  }
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({
      success: false,
      error_category: 'INVALID_TOKEN',
      auth_required: true,
      message: 'Invalid, expired, or revoked session token.'
    });
    return;
  }
  req.user = user;
  next();
}

export function requireRole(...allowedRoles: AuthRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error_category: 'AUTH_REQUIRED',
        auth_required: true,
        message: 'Authentication required.'
      });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error_category: 'FORBIDDEN',
        message: `Role "${req.user.role}" does not have permission for this operation.`
      });
      return;
    }
    next();
  };
}

/**
 * Enforces storefront ingestion API key (x-api-key) or authenticated analyst/admin token
 * when INGESTION_API_KEY is configured in environment variables.
 */
export function requireIngestionAccess(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const configuredKey = process.env.INGESTION_API_KEY;
  if (req.user && (req.user.role === 'admin' || req.user.role === 'analyst')) {
    next();
    return;
  }
  const suppliedKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'] : '';
  if (configuredKey) {
    if (!suppliedKey || !timingSafeCompareStr(suppliedKey, configuredKey)) {
      res.status(401).json({
        success: false,
        error_category: 'INVALID_INGESTION_KEY',
        message: 'Missing or invalid x-api-key for storefront telemetry ingestion.'
      });
      return;
    }
    next();
    return;
  }

  if (process.env.REQUIRE_BACKEND_AUTH === 'true') {
    res.status(401).json({
      success: false,
      error_category: 'AUTH_REQUIRED',
      auth_required: true,
      message: 'Ingestion requires authenticated operator session or configured x-api-key.'
    });
    return;
  }
  next();
}
