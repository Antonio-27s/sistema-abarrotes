import { Body, Controller, Get, HttpCode, Ip, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { AccessTokenGuard } from '../seguridad/guards/access-token.guard';
import { CurrentUser } from '../seguridad/decorators/current-user.decorator';
import type { AuthenticatedUser } from './auth.types';

const loginSchema = z.object({
  identifier: z.string().min(3).max(150),
  password: z.string().min(8).max(200),
});
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Ip() ip: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const input = loginSchema.parse(body);
    const result = await this.auth.login(input.identifier, input.password, ip, req.headers['user-agent']);
    this.setCookie(res, result.refreshToken);
    return { data: { accessToken: result.accessToken, expiresIn: result.expiresIn, user: result.user } };
  }
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Ip() ip: string, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.refresh(req.cookies?.refresh_token, ip, req.headers['user-agent']);
    this.setCookie(res, result.refreshToken);
    return { data: { accessToken: result.accessToken, expiresIn: result.expiresIn, user: result.user } };
  }
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.refresh_token);
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
  }
  @Get('me')
  @UseGuards(AccessTokenGuard)
  async me(@CurrentUser() user: AuthenticatedUser) {
    return { data: await this.auth.getProfile(user.id) };
  }
  private setCookie(res: Response, token: string) {
    res.cookie('refresh_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
}
