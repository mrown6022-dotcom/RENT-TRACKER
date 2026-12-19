interface MongoDuplicateError {
  code?: number;
}

export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as MongoDuplicateError).code === 11_000
  );
}
