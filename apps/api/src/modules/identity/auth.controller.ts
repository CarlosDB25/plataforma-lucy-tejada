import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { clearAuthCookies, setAuthCookies } from './auth.cookies';
import { CurrentUser, Public } from './auth.decorators';
import {
  ChangePasswordBodySchema,
  ForgotPasswordBodySchema,
  LoginBodySchema,
  MfaDisableBodySchema,
  MfaEnableBodySchema,
  MfaVerifyBodySchema,
  ResetPasswordBodySchema,
  type ChangePasswordBody,
  type ForgotPasswordBody,
  type LoginBody,
  type MfaDisableBody,
  type MfaEnableBody,
  type MfaVerifyBody,
  type ResetPasswordBody,
} from './auth.schemas';
import { ConsentsService } from '../legal/consents.service';
import { AuthService } from './auth.service';
import {
  REFRESH_COOKIE,
  type AuthenticatedUser,
  type RequestWithUser,
} from './auth.types';

function meta(request: RequestWithUser) {
  return {
    ipAddress: request.ip ?? null,
    userAgent: request.headers['user-agent'] ?? null,
  };
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly consents: ConsentsService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Iniciar sesión con correo y contraseña' })
  async login(
    @Body(new ZodValidationPipe(LoginBodySchema)) body: LoginBody,
    @Req() request: RequestWithUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const outcome = await this.auth.login(body.email, body.password, meta(request));
    if (outcome.tokens) setAuthCookies(reply, outcome.tokens);
    return {
      status: outcome.status,
      challengeToken: outcome.challengeToken,
      user: outcome.user,
    };
  }

  @Public()
  @Post('mfa/verify')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verificar el código TOTP y completar el inicio de sesión' })
  async verifyMfa(
    @Body(new ZodValidationPipe(MfaVerifyBodySchema)) body: MfaVerifyBody,
    @Req() request: RequestWithUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const outcome = await this.auth.verifyMfa(
      body.challengeToken,
      body.code,
      meta(request),
    );
    if (outcome.tokens) setAuthCookies(reply, outcome.tokens);
    return {
      status: outcome.status,
      user: outcome.user,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotar el refresh token y renovar el acceso' })
  async refresh(
    @Req() request: RequestWithUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const refreshToken = request.cookies?.[REFRESH_COOKIE];
    if (!refreshToken) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'No hay una sesión activa.',
      });
    }

    const result = await this.auth.refresh(refreshToken, meta(request));
    setAuthCookies(reply, result);
    return { status: 'AUTHENTICATED', user: result.user };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cerrar la sesión actual' })
  async logout(
    @Req() request: RequestWithUser,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.auth.logout(request.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(reply);
    return { status: 'OK' };
  }

  @Get('me')
  @ApiOperation({ summary: 'Datos del usuario autenticado' })
  async me(@CurrentUser() user: AuthenticatedUser) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: user.roles,
      permissions: user.permissions,
      mfaEnabled: user.mfaEnabled,
      mustChangePassword: user.mustChangePassword,
      consents: await this.consents.status(user.id, user.personId),
    };
  }

  @Post('change-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cambiar la contraseña del usuario autenticado' })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(ChangePasswordBodySchema)) body: ChangePasswordBody,
    @Req() request: RequestWithUser,
  ) {
    await this.auth.changePassword(
      user.id,
      body.currentPassword,
      body.newPassword,
      meta(request),
    );
    return { status: 'OK', message: 'Contraseña actualizada.' };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Solicitar un enlace de recuperación de contraseña' })
  async forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordBodySchema)) body: ForgotPasswordBody,
    @Req() request: RequestWithUser,
  ) {
    await this.auth.requestPasswordReset(body.email, meta(request));
    return {
      message: 'Si el correo está registrado, enviamos un enlace de recuperación.',
    };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restablecer la contraseña con un token de recuperación' })
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordBodySchema)) body: ResetPasswordBody,
    @Req() request: RequestWithUser,
  ) {
    await this.auth.resetPassword(body.token, body.newPassword, meta(request));
    return { message: 'Contraseña restablecida. Inicia sesión.' };
  }

  @Post('mfa/setup')
  @HttpCode(200)
  @ApiOperation({ summary: 'Generar el secreto TOTP para configurar MFA' })
  setupMfa(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.setupMfa(user.id);
  }

  @Post('mfa/enable')
  @HttpCode(200)
  @ApiOperation({ summary: 'Activar MFA verificando un código TOTP' })
  async enableMfa(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(MfaEnableBodySchema)) body: MfaEnableBody,
    @Req() request: RequestWithUser,
  ) {
    return this.auth.enableMfa(user.id, body.code, meta(request));
  }

  @Post('mfa/disable')
  @HttpCode(200)
  @ApiOperation({ summary: 'Desactivar MFA confirmando la contraseña' })
  async disableMfa(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(MfaDisableBodySchema)) body: MfaDisableBody,
    @Req() request: RequestWithUser,
  ) {
    await this.auth.disableMfa(user.id, body.password, meta(request));
    return { status: 'OK' };
  }
}
