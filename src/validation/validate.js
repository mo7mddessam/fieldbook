import { englishIssue } from './common.js';

export function validate(schemas = {}) {
  const entries = Object.entries(schemas).filter(([, schema]) => Boolean(schema));

  return function validateRequest(req, res, next) {
    const details = [];

    for (const [source, schema] of entries) {
      const raw = source === 'body' ? req.body ?? {} : source === 'params' ? req.params ?? {} : req.query ?? {};
      const result = schema.safeParse(raw);

      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({
            field: [source === 'body' ? null : source, ...issue.path].filter(Boolean).join('.'),
            message: englishIssue(issue),
          });
        }
        continue;
      }

      if (source === 'query') req.validatedQuery = result.data;
      else req[source] = result.data;
    }

    if (details.length === 0) return next();

    const err = new Error(details[0].message);
    err.status = 400;
    err.details = details;
    return next(err);
  };
}

export default validate;
