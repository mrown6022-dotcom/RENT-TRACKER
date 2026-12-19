import type { ZodError } from 'zod';

/** Converts a ZodError into the `fields` map used by the standard error shape. */
export function zodIssuesToFields(error: ZodError): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
    const list = fields[key] ?? (fields[key] = []);
    list.push(issue.message);
  }
  return fields;
}
