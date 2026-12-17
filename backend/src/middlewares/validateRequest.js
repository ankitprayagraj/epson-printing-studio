import { ApiError } from '../utils/ApiError.js';

/**
 * Validate request params, query, and body against Zod schemas.
 * Stores parsed objects on req.validated so controllers receive clean typed payloads.
 * @param {{
 *   params?: import('zod').ZodTypeAny,
 *   query?: import('zod').ZodTypeAny,
 *   body?: import('zod').ZodTypeAny
 * }} schemas
 */
export function validateRequest(schemas) {
  return (req, _res, next) => {
    const validated = {};

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) {
        continue;
      }

      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        const issues = result.error.issues.map((issue) => ({
          field: `${part}${issue.path.length ? `.${issue.path.join('.')}` : ''}`,
          message: issue.message
        }));
        return next(
          new ApiError(400, 'validation_error', 'Request validation failed.', issues)
        );
      }
      validated[part] = result.data;
    }

    req.validated = {
      ...(req.validated || {}),
      ...validated
    };
    return next();
  };
}
