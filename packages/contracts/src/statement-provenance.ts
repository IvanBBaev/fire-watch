// Snapshot readers need public attribution without loading the staff form's validation rules.
/** The longest source URL or capture reference the form accepts. */
export const SOURCE_REFERENCE_MAX_LENGTH = 2048;

/** An absolute http(s) URL with a host; nothing else is a link a reader can follow. */
export function isSourceUrl(value: string): boolean {
  if (value.length === 0 || value.length > SOURCE_REFERENCE_MAX_LENGTH) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Public quote attribution travels as a pair, without captures or staff details. */
export interface StatementProvenance {
  readonly sourceUrl: string;
  readonly statementTs: string;
}

export function statementProvenance(
  sourceUrl: unknown,
  statementTs: unknown,
): StatementProvenance | undefined {
  if (
    typeof sourceUrl !== 'string' ||
    !isSourceUrl(sourceUrl) ||
    typeof statementTs !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/u.test(
      statementTs,
    ) ||
    !Number.isFinite(Date.parse(statementTs))
  )
    return undefined;
  const url = new URL(sourceUrl);
  if (url.username || url.password) return undefined;
  return { sourceUrl: url.href, statementTs };
}
