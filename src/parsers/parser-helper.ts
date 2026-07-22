import type { DateParser, FoundDate } from "@/types/timestamp";
import { Iso8601Parser } from "@/parsers/formats/iso8601.parser";
import { UtcLabelledParser } from "@/parsers/formats/utc-labelled.parser";
import { SqlDateParser } from "@/parsers/formats/sql-date.parser";
import { Rfc2822Parser } from "@/parsers/formats/rfc2822.parser";
import { UnixSecondsParser } from "@/parsers/formats/unix-seconds.parser";
import { UnixMillisecondsParser } from "@/parsers/formats/unix-milliseconds.parser";
import { CommonLogParser } from "@/parsers/formats/common-log.parser";
import { NaturalLanguageParser } from "@/parsers/formats/natural-language.parser";
import { UnixDefaultParser } from "@/parsers/formats/unix-default.parser";
import { ShortCompactParser } from "@/parsers/formats/short-compact.parser";
import { Logger } from "@/utils/logger";

/**
 * Single entry point for timestamp detection. Designed so adding a future
 * format is a one-line change: implement DateParser, push it into
 * `PARSERS`. Nothing else in the codebase needs to know about formats.
 */
export class ParserHelper {
  private static readonly PARSERS: DateParser[] = [
    new Iso8601Parser(),
    new UtcLabelledParser(),
    new Rfc2822Parser(),
    new CommonLogParser(),
    new SqlDateParser(),
    new UnixMillisecondsParser(),
    new UnixSecondsParser(),
    new NaturalLanguageParser(),
    new UnixDefaultParser(),
    new ShortCompactParser(),
  ];

  /** A small in-memory cache so re-scanning identical strings (common in
   *  tables with repeated log lines) doesn't re-run every regex. Bounded so
   *  it can never grow into a real memory leak on very long-lived pages. */
  private static readonly cache = new Map<string, FoundDate[]>();
  private static readonly MAX_CACHE_ENTRIES = 2000;

  static findAllDates(text: string): FoundDate[] {
    if (!text || text.length < 6) {
      return [];
    }

    const cached = ParserHelper.cache.get(text);
    if (cached) {
      return cached;
    }

    const candidates: FoundDate[] = [];

    for (const parser of ParserHelper.PARSERS) {
      parser.regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      // eslint-disable-next-line no-cond-assign
      while ((match = parser.regex.exec(text)) !== null) {
        try {
          const parsed = parser.parse(match);
          if (parsed) {
            candidates.push({
              raw: match[0],
              index: match.index,
              length: match[0].length,
              date: parsed.date,
              format: parsed.format,
            });
          }
        } catch (error) {
          Logger.warn("Parser threw on match, skipping.", error);
        }
        // Guard against zero-length matches causing an infinite loop.
        if (match[0].length === 0) {
          parser.regex.lastIndex += 1;
        }
      }
    }

    const result = ParserHelper.resolveOverlaps(candidates);

    if (ParserHelper.cache.size >= ParserHelper.MAX_CACHE_ENTRIES) {
      ParserHelper.cache.clear();
    }
    ParserHelper.cache.set(text, result);

    return result;
  }

  /**
   * When two parsers match overlapping ranges (e.g. SqlDateParser matching
   * the first part of a UtcLabelledParser match), keep the longer, more
   * specific match and drop the rest. Returns matches in document order.
   */
  private static resolveOverlaps(candidates: FoundDate[]): FoundDate[] {
    const byLengthDesc = [...candidates].sort((a, b) => b.length - a.length || a.index - b.index);
    const accepted: FoundDate[] = [];

    for (const candidate of byLengthDesc) {
      const candidateEnd = candidate.index + candidate.length;
      const overlaps = accepted.some((existing) => {
        const existingEnd = existing.index + existing.length;
        return candidate.index < existingEnd && existingEnd > existing.index && existing.index < candidateEnd;
      });
      if (!overlaps) {
        accepted.push(candidate);
      }
    }

    return accepted.sort((a, b) => a.index - b.index);
  }
}
