// Unique violation, raised by users_email_lower_idx.
const PG_UNIQUE_VIOLATION = '23505';

// Makes %, _ and \ in user input match literally in LIKE patterns.
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

// Drizzle wraps driver errors in DrizzleQueryError, keeping the pg error as cause.
export function isUniqueViolation(error: unknown): boolean {
  const code = (e: unknown) =>
    typeof e === 'object' && e !== null && 'code' in e ? e.code : undefined;
  const cause =
    error instanceof Error && 'cause' in error ? error.cause : undefined;
  return (
    code(error) === PG_UNIQUE_VIOLATION || code(cause) === PG_UNIQUE_VIOLATION
  );
}
