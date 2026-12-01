import { z } from 'zod';

/**
 * Espejo de los esquemas de `@lucy/contracts` para la API.
 * Deuda técnica: cuando `packages/contracts` se compile a `dist`, la API debe
 * importar los esquemas directamente para tener una sola fuente de verdad.
 */

export const StrongPasswordSchema = z
  .string()
  .min(12, 'La contraseña debe tener al menos 12 caracteres.')
  .regex(/[a-z]/, 'Debe incluir una minúscula.')
  .regex(/[A-Z]/, 'Debe incluir una mayúscula.')
  .regex(/[0-9]/, 'Debe incluir un número.')
  .regex(/[^A-Za-z0-9]/, 'Debe incluir un carácter especial.');

export const LoginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const MfaVerifyBodySchema = z.object({
  challengeToken: z.string().min(1),
  code: z.string().regex(/^\d{6}$/),
});

export const ChangePasswordBodySchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: StrongPasswordSchema,
    confirmPassword: z.string().min(1),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  });

export const ForgotPasswordBodySchema = z.object({
  email: z.string().email(),
});

export const ResetPasswordBodySchema = z
  .object({
    token: z.string().min(1),
    newPassword: StrongPasswordSchema,
    confirmPassword: z.string().min(1),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  });

export const MfaEnableBodySchema = z.object({
  code: z.string().regex(/^\d{6}$/),
});

export const MfaDisableBodySchema = z.object({
  password: z.string().min(1),
});

export type LoginBody = z.infer<typeof LoginBodySchema>;
export type MfaVerifyBody = z.infer<typeof MfaVerifyBodySchema>;
export type ChangePasswordBody = z.infer<typeof ChangePasswordBodySchema>;
export type ForgotPasswordBody = z.infer<typeof ForgotPasswordBodySchema>;
export type ResetPasswordBody = z.infer<typeof ResetPasswordBodySchema>;
export type MfaEnableBody = z.infer<typeof MfaEnableBodySchema>;
export type MfaDisableBody = z.infer<typeof MfaDisableBodySchema>;
