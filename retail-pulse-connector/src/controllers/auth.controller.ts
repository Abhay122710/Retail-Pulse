import { Request, Response } from 'express';
import {
  AuthenticatedRequest,
  checkLoginRateLimit,
  extractTokenFromRequest,
  issueSessionToken,
  revokeSessionToken,
  verifyCredentials,
  verifySessionToken
} from '../middleware/auth.middleware.js';

export class AuthController {
  public static handleLogin(req: Request, res: Response): void {
    const ip = (req.headers['x-forwarded-for'] as string) || req.socket?.remoteAddress || '127.0.0.1';
    const rateCheck = checkLoginRateLimit(ip);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec || 60));
      res.status(429).json({
        success: false,
        error_category: 'AUTH_RATE_LIMITED',
        message: 'Too many login attempts. Please retry later.'
      });
      return;
    }

    const { username, password } = req.body || {};
    if (!username || !password || typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({
        success: false,
        error_category: 'VALIDATION_ERROR',
        message: 'Username and password are required.'
      });
      return;
    }

    const user = verifyCredentials(username, password);
    if (!user) {
      res.status(401).json({
        success: false,
        error_category: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.'
      });
      return;
    }

    const session = issueSessionToken(user);
    res.cookie('rp_session', session.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000
    });

    res.status(200).json({
      success: true,
      token: session.token,
      user: session.user,
      issued_at: session.issued_at,
      expires_at: session.expires_at
    });
  }

  public static handleSession(req: AuthenticatedRequest, res: Response): void {
    const token = extractTokenFromRequest(req);
    const verified = token ? verifySessionToken(token) : null;
    res.status(200).json({
      success: true,
      authenticated: Boolean(verified),
      auth_required: process.env.REQUIRE_BACKEND_AUTH === 'true',
      protected_endpoints_enforced: true,
      user: verified
        ? {
            username: verified.username,
            role: verified.role,
            display_name: verified.display_name
          }
        : null
    });
  }

  public static handleLogout(req: Request, res: Response): void {
    const token = extractTokenFromRequest(req);
    if (token) {
      revokeSessionToken(token);
    }
    res.clearCookie('rp_session');
    res.status(200).json({
      success: true,
      message: 'Signed out and session token revoked.'
    });
  }
}
