export enum TimestampFormat {
  ISO8601 = "ISO 8601",
  ISO8601_OFFSET = "ISO 8601 (offset)",
  UTC_LABELLED = "UTC label",
  SQL_DATE = "SQL date",
  RFC2822 = "RFC 2822",
  UNIX_SECONDS = "Unix timestamp (s)",
  UNIX_MILLISECONDS = "Unix timestamp (ms)",
  COMMON_LOG = "Common log format",
  NATURAL_LANGUAGE = "Natural language",
  UNIX_DEFAULT = "Unix default",
  SHORT_COMPACT = "Short compact",
}

/** Result of successfully parsing a single date match inside a run of text. */
export interface FoundDate {
  /** The exact substring that was matched, e.g. "2026-07-20T10:15:30Z". */
  raw: string;
  /** Character offset of `raw` inside the scanned text. */
  index: number;
  /** raw.length, kept as its own field to make overlap math read clearly. */
  length: number;
  /** The parsed instant in time. */
  date: Date;
  format: TimestampFormat;
}

export interface ParsedMatch {
  date: Date;
  format: TimestampFormat;
}

/**
 * A single timestamp format recognizer. Each parser owns one global regex
 * and knows how to turn a regex match into a concrete Date.
 */
export interface DateParser {
  regex: RegExp;
  parse(match: RegExpExecArray): ParsedMatch | null;
}
