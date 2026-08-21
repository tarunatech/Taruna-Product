import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { setRefreshTokenCookie, clearRefreshTokenCookie, getRefreshTokenFromRequest } from '../../../common/auth/cookie';

export class AuthController {
  constructor(private authService: AuthService = new AuthService()) {}

  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.authService.register(req.body);
      return ApiResponse.created(res, result, 'User registered successfully');
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const metadata = {
        ipAddress: req.ip || req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
      };

      const result = await this.authService.login(req.body, metadata);

      // Set secure HttpOnly cookie for refresh token
      setRefreshTokenCookie(res, result.refreshToken);

      return ApiResponse.success(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
          token: result.accessToken, // Backward compatibility alias
        },
        'Login successful'
      );
    } catch (error) {
      next(error);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const refreshToken = getRefreshTokenFromRequest(req);
      const metadata = {
        ipAddress: req.ip || req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
      };

      const result = await this.authService.refresh(refreshToken || '', metadata);

      // Rotate HttpOnly cookie with new refresh token
      setRefreshTokenCookie(res, result.refreshToken);

      return ApiResponse.success(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
          token: result.accessToken,
        },
        'Token refreshed successfully'
      );
    } catch (error) {
      clearRefreshTokenCookie(res);
      next(error);
    }
  };

  getMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      if (!userId) {
        return ApiResponse.error(res, 'Authentication required', 401);
      }
      const user = await this.authService.getMe(userId);
      return ApiResponse.success(res, user, 'Profile retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const refreshToken = getRefreshTokenFromRequest(req);
      await this.authService.logout(refreshToken);
      clearRefreshTokenCookie(res);
      return ApiResponse.success(res, null, 'Logged out successfully');
    } catch (error) {
      clearRefreshTokenCookie(res);
      next(error);
    }
  };

  logoutAll = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      if (userId) {
        await this.authService.logoutAll(userId);
      }
      clearRefreshTokenCookie(res);
      return ApiResponse.success(res, null, 'Logged out from all sessions');
    } catch (error) {
      clearRefreshTokenCookie(res);
      next(error);
    }
  };

  changePassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      if (!userId) {
        return ApiResponse.error(res, 'Authentication required', 401);
      }
      await this.authService.changePassword(userId, req.body);
      clearRefreshTokenCookie(res);
      return ApiResponse.success(
        res,
        null,
        'Password changed successfully. Please log in with your new password.'
      );
    } catch (error) {
      next(error);
    }
  };
}
