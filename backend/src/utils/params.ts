/** Express 5 route params are typed `string | string[] | undefined`. */
export function readParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}
