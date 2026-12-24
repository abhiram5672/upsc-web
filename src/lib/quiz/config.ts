/**
 * Centralized publisher-specific patterns and parser configuration.
 * Keep all running-header/footer patterns, topic markers, and section markers
 * in this single config object so updating for a new publisher is trivial.
 */
export const QUIZ_PARSER_CONFIG = {
  /** Maximum upload file size in bytes (60 MB). */
  maxFileSizeBytes: 60 * 1024 * 1024,
  maxFileSizeLabel: '60 MB',

  /** Allowed file extensions for both drop zones. */
  allowedExtensions: ['.pdf', '.txt'] as const,

  /** PDF line extraction tuning. */
  yTolerance: 3,
  minRepeatedLinePages: 5,
  maxRepeatedLineLength: 80,

  /** Minimum matches required to select Format A ("N ANSWER X"). */
  formatAMinMatches: 10,

  /** Lookahead lines after "1." when verifying the start of a question paper. */
  paperStartLookaheadLines: 30,

  /**
   * Running header/footer and publisher-specific furniture patterns.
   * Any line matching one of these patterns is stripped before parsing.
   */
  furniturePatterns: [
    /fortuneiasacademy@gmail\.com/i,
    /www\.fortuneias\.com/i,
    /fortune\s*ias\s*academy/i,
    /f\s*o\s*r\s*t\s*u\s*n\s*e\s+i\s*a\s*s\s+a\s*c\s*a\s*d\s*e\s*m\s*y/i,
    /^\s*\d{1,3}\s*\/\s*\d{1,3}\s*$/,
    /^\s*Q\s*\d{1,3}\s*[–\-]\s*\d{1,3}\s*$/i,
    /^PTS\s+PRIME\s+\d{4}\s*[·•|]/i,
    /^_{5,}$/,
    /^[\-–—]{5,}$/,
    /^\s*Scan\s+the\s+QR\s+for\s+full\s+video\s+explanation\s*$/i,
    /^\s*page\s+\d+\s*(?:of\s+\d+)?\s*$/i,
    /^\s*\d{1,3}\s*$/,
    /^\s*\+\s*91\s*[-–]?\s*\d{10}/,
  ] as readonly RegExp[],

  /**
   * Publisher-specific topic/taxonomy markers (Format A & Format B).
   */
  topicMarkers: {
    formatATopicLine:
      /^(?:ECONOMY|POLITY|HISTORY|GEOGRAPHY|ENVIRONMENT|SCIENCE|CSAT|ETHICS|IR|INTERNAL\s+SECURITY|SOCIETY|GOVERNANCE|AGRICULTURE|MISCELLANEOUS|CURRENT\s+AFFAIRS)(?:[-–\s]*\d+)?\s+[A-Z]/,
    formatATopicSeparator: '›',
    formatAMetaTag:
      /^(?:F\d+\b|T\d+\b|AC\s+Applied\s+Content\b|BC\s+Basic\s+Content\b|CA\s+Current\s+Affairs\b)/i,
    formatBTopicHeader: /^Topic:\s*(.+)$/i,
    formatBMicrotopicPrefix: /Microtopic:\s*/i,
    formatBDifficultySuffix: /\s*Difficulty:\s*(?:Easy|Medium|Hard|Moderate)?\s*$/i,
  },

  /**
   * Publisher-specific section markers inside answer keys.
   */
  sectionMarkers: {
    /** Format A ("N ANSWER X") block header. */
    formatAHeader: /^(\d{1,3})\s+A\s?N\s?S\s?W\s?E\s?R\s+([A-D])\b(.*)$/,
    formatAHeaderGlobal: /(\d{1,3})\s+A\s?N\s?S\s?W\s?E\s?R\s+([A-D])\b/g,
    formatADifficultySuffix: /(?:^|\s+)(EASY|MEDIUM|HARD|MODERATE)\s*$/i,
    formatAPyq: /^PYQ\s+LINK\b\s*(.*)$/,
    formatAStrategy: /^STRATEGY\b\s*(.*)$/,
    formatABackground: /^BACKGROUND\b\s*(.*)$/,
    formatASources: /^S\s?O\s?U\s?R\s?C\s?E\s?S\b\s*(.*)$/,
    formatAAtAGlance: /A\s?N\s?S\s?W\s?E\s?R\s+K\s?E\s?Y\s+A\s?T\s+A\s+G\s?L\s?A\s?N\s?C\s?E/i,

    /** Format B ("Question No.: N") block header and sections. */
    formatBStart: /^\s*Question\s+No\.?\s*:\s*(\d{1,3})\b(.*)$/i,
    formatBAnswer: /^\s*Answer\s*:\s*\(([a-e])\)\s*$/i,
    formatBSolvingRoute: /^\s*Solving\s+Route\s*:\s*(.*)$/i,
    formatBDetailedStart: /^\s*Detailed\s+answer\s+key\s*:\s*(.*)$/i,
    formatBSource: /^\s*Source\s*:\s*(.*)$/i,

    /** Plain key section header (ordinary sentences starting with "answers" must NOT match). */
    keySectionHeader: /^(?:answer\s*key\b|answers\s*(?:[:\-]|$))\s*(.*)$/i,
    plainAnswerLine: /^\s*(?:Q\s*)?(\d{1,3})\s*[.):\-–]\s*\(?([a-eA-E])\)?\s*$/,
    inlineAnswerLine: /^\s*Answer\s*:\s*\(?([a-eA-E])\)?\s*$/i,
  },

  /**
   * Verdict labels and words inside explanations.
   */
  verdicts: {
    labelsPattern:
      '(?:Option\\s*\\([a-eA-E]\\)|Statement\\s*(?:\\d+|[IVX]+)|Item\\s*(?:\\d+|[IVX]+)|Pair\\s*(?:\\d+|[IVX]+)|Row\\s*(?:\\d+|[IVX]+)|Measure\\s*(?:\\d+|[IVX]+))',
    wordsPattern:
      '(?:CORRECTLY\\s+MATCHED|INCORRECTLY\\s+MATCHED|INCORRECT|CORRECT|UNLIKELY|LIKELY)',
  },
} as const

export const VERDICT_LINE_REGEX = new RegExp(
  `^[•\\-*✓✕✗×✔✘]?\\s*(${QUIZ_PARSER_CONFIG.verdicts.labelsPattern})\\s+(?:is\\s+|are\\s+)?(${QUIZ_PARSER_CONFIG.verdicts.wordsPattern})[.:\\s–—-]*(.*)$`,
  'i'
)
