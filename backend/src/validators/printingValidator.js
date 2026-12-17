import { z } from 'zod';
import {
  CALLBACK_JOB_STATUSES,
  CALLBACK_PRINT_TYPES,
  CAPABILITY_MODES,
  COLOR_MODES,
  DOUBLE_SIDED_MODES,
  PAPER_SIZES,
  PAPER_SOURCES,
  PAPER_TYPES,
  PRINT_JOB_ACTIONS,
  PRINT_MODES,
  PRINT_QUALITIES
} from '../config/epsonConstants.js';

const fullPrintSettingsSchema = z
  .object({
    paperSize: z.enum(PAPER_SIZES),
    paperType: z.enum(PAPER_TYPES),
    borderless: z.boolean(),
    printQuality: z.enum(PRINT_QUALITIES),
    paperSource: z.enum(PAPER_SOURCES),
    colorMode: z.enum(COLOR_MODES),
    doubleSided: z.enum(DOUBLE_SIDED_MODES).optional(),
    reverseOrder: z.boolean().optional(),
    copies: z.number().int().min(1).max(99).optional(),
    collate: z.boolean().optional()
  })
  .strict();

const partialPrintSettingsSchema = fullPrintSettingsSchema.partial().strict();

function parseJsonObjectIfString(value) {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

export const capabilitiesQuerySchema = z
  .object({
    mode: z.enum(CAPABILITY_MODES).default('document')
  })
  .strict();

export const notificationsQuerySchema = z
  .object({
    includeEvents: z.enum(['true', 'false']).optional()
  })
  .strict();

export const updateNotificationSchema = z
  .object({
    notification: z.boolean(),
    callbackUri: z.string().trim().url().min(11).max(2048).optional()
  })
  .strict()
  .refine(
    (data) => !data.notification || Boolean(data.callbackUri),
    'callbackUri (11-2048 chars URL) is required when notification is true.'
  );

export const webhookNotificationSchema = z.object({
  Param: z.object({
    Type: z.enum(CALLBACK_PRINT_TYPES),
    JobId: z.string().trim().min(1),
    JobStatus: z.enum(CALLBACK_JOB_STATUSES),
    UpdateDate: z.string().trim().min(1)
  })
});

export const createJobSchema = z
  .object({
    jobName: z.string().trim().min(1).max(256),
    printMode: z.enum(PRINT_MODES),
    printSettings: fullPrintSettingsSchema.optional()
  })
  .strict();

export const copyJobSchema = z
  .object({
    fromJobId: z.string().trim().min(1),
    jobName: z.string().trim().min(1).max(256).optional(),
    printSettings: partialPrintSettingsSchema.optional()
  })
  .strict();

export const createOrCopyJobSchema = z.union([copyJobSchema, createJobSchema]);

export const jobIdParamsSchema = z
  .object({
    jobId: z.string().trim().min(1)
  })
  .strict();

export const uploadJobFileBodySchema = z
  .object({
    uploadUri: z.string().trim().url().optional()
  })
  .strict();

export const jobActionBodySchema = z
  .object({
    action: z.enum(PRINT_JOB_ACTIONS)
  })
  .strict();

export const oneShotPrintBodySchema = z
  .object({
    jobName: z.string().trim().min(1).max(256).optional(),
    printMode: z.enum(PRINT_MODES).default('document'),
    printSettings: z.preprocess(
      parseJsonObjectIfString,
      fullPrintSettingsSchema.optional()
    )
  })
  .strict();
