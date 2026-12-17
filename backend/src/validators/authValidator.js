import { z } from 'zod';

const booleanQueryFlag = z.enum(['true', 'false']).optional();

export const authorizeQuerySchema = z.object({
  state: z.string().trim().min(1).max(128).optional(),
  redirect_uri: z.string().trim().url().optional(),
  redirect: booleanQueryFlag
});

export const callbackQuerySchema = z.object({
  code: z.string().trim().min(1).optional(),
  state: z.string().trim().min(1).max(128).optional(),
  error: z.string().trim().min(1).optional(),
  error_description: z.string().trim().optional(),
  format: z.enum(['json', 'html']).optional()
});

export const tokenBodySchema = z.union([
  z
    .object({
      mode: z.literal('authorization_code'),
      code: z.string().trim().min(1, 'code is required'),
      redirectUri: z.string().trim().url().optional()
    })
    .strict(),
  z
    .object({
      mode: z.literal('refresh_token'),
      refreshToken: z.string().trim().min(1).optional()
    })
    .strict(),
  z
    .object({
      mode: z.literal('client_credentials')
    })
    .strict(),
  z
    .object({
      mode: z.literal('manual'),
      deviceToken: z.string().trim().min(1).optional(),
      refreshToken: z.string().trim().min(1).optional(),
      applicationToken: z.string().trim().min(1).optional(),
      expiresInSeconds: z.coerce.number().int().min(60).max(86400).optional()
    })
    .strict()
    .refine(
      (value) => Boolean(value.deviceToken || value.applicationToken),
      'Provide at least deviceToken or applicationToken when mode is manual.'
    )
]);

export const revokeBodySchema = z
  .object({
    token: z.string().trim().min(1).optional(),
    tokenTypeHint: z.enum(['access_token', 'refresh_token']).optional(),
    target: z.enum(['device', 'application', 'all']).default('all')
  })
  .strict();
