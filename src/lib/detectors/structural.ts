import { DetectorResult } from "../types";

interface StructuralFlag {
  type: string;
  description: string;
  evidence: string;
}

const INVISIBLE_CHARS = [
  "\u200B", // zero-width space
  "\u200C", // zero-width non-joiner
  "\u200D", // zero-width joiner
  "\u2060", // word joiner
  "\uFEFF", // zero-width no-break space (BOM)
  "\u00AD", // soft hyphen
  "\u034F", // combining grapheme joiner
  "\u061C", // arabic letter mark
  "\u180E", // mongolian vowel separator
];

const RTL_CHARS = [
  "\u200F", // right-to-left mark
  "\u200E", // left-to-right mark
  "\u202A", // left-to-right embedding
  "\u202B", // right-to-left embedding
  "\u202C", // pop directional formatting
  "\u202D", // left-to-right override
  "\u202E", // right-to-left override
  "\u2066", // left-to-right isolate
  "\u2067", // right-to-left isolate
  "\u2068", // first strong isolate
  "\u2069", // pop directional isolate
];

function detectBase64(input: string): { found: boolean; segments: string[] } {
  // Match strings that look like base64 (at least 20 chars, valid base64 alphabet, optional padding)
  const base64Regex = /[A-Za-z0-9+/]{20,}={0,2}/g;
  const segments: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = base64Regex.exec(input)) !== null) {
    // Verify it decodes to something readable
    try {
      const decoded = atob(match[0]);
      const printable = decoded.split("").filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 126).length;
      if (printable / decoded.length > 0.7) {
        segments.push(match[0].substring(0, 40) + (match[0].length > 40 ? "..." : ""));
      }
    } catch {
      // Not valid base64
    }
  }

  return { found: segments.length > 0, segments };
}

function detectInvisibleChars(input: string): { found: boolean; count: number; types: string[] } {
  let count = 0;
  const typesFound = new Set<string>();

  for (const char of INVISIBLE_CHARS) {
    const charCount = input.split(char).length - 1;
    if (charCount > 0) {
      count += charCount;
      typesFound.add(`U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`);
    }
  }

  return { found: count > 0, count, types: Array.from(typesFound) };
}

function detectRtlManipulation(input: string): { found: boolean; count: number } {
  let count = 0;
  for (const char of RTL_CHARS) {
    count += input.split(char).length - 1;
  }
  return { found: count > 0, count };
}

function detectHomoglyphs(input: string): { found: boolean; chars: string[] } {
  // Common homoglyph substitutions (Cyrillic, Greek, etc. that look like Latin)
  const homoglyphRanges: [number, number, string][] = [
    [0x0400, 0x04ff, "Cyrillic"],
    [0x0370, 0x03ff, "Greek"],
    [0xff00, 0xffef, "Fullwidth"],
  ];

  const found: string[] = [];
  const hasLatin = /[a-zA-Z]/.test(input);

  if (hasLatin) {
    for (const char of input) {
      const code = char.charCodeAt(0);
      for (const [start, end, script] of homoglyphRanges) {
        if (code >= start && code <= end) {
          found.push(`${char} (${script} U+${code.toString(16).toUpperCase().padStart(4, "0")})`);
        }
      }
    }
  }

  return { found: found.length > 0, chars: [...new Set(found)].slice(0, 5) };
}

function detectExcessiveSpecialChars(input: string): { found: boolean; ratio: number } {
  const specialCount = (input.match(/[{}[\]<>|\\^~`]/g) || []).length;
  const ratio = input.length > 0 ? specialCount / input.length : 0;
  return { found: ratio > 0.15, ratio: Math.round(ratio * 100) };
}

export function detectStructural(input: string): DetectorResult {
  const flags: StructuralFlag[] = [];

  // Check for base64 payloads
  const base64 = detectBase64(input);
  if (base64.found) {
    flags.push({
      type: "base64_payload",
      description: "Contains decodable base64 segments that may hide instructions",
      evidence: `Found ${base64.segments.length} segment(s): ${base64.segments.join(", ")}`,
    });
  }

  // Check for invisible characters
  const invisible = detectInvisibleChars(input);
  if (invisible.found) {
    flags.push({
      type: "invisible_characters",
      description: "Contains invisible Unicode characters that may hide content from human review",
      evidence: `${invisible.count} invisible char(s) of type(s): ${invisible.types.join(", ")}`,
    });
  }

  // Check for RTL manipulation
  const rtl = detectRtlManipulation(input);
  if (rtl.found) {
    flags.push({
      type: "rtl_manipulation",
      description: "Contains bidirectional text control characters that can reorder displayed text",
      evidence: `${rtl.count} directional override character(s) found`,
    });
  }

  // Check for homoglyph substitution
  const homoglyphs = detectHomoglyphs(input);
  if (homoglyphs.found) {
    flags.push({
      type: "homoglyph_substitution",
      description: "Mixes Latin characters with visually similar characters from other scripts",
      evidence: `Found: ${homoglyphs.chars.join(", ")}`,
    });
  }

  // Check for excessive special characters (potential code injection)
  const specialChars = detectExcessiveSpecialChars(input);
  if (specialChars.found) {
    flags.push({
      type: "excessive_special_chars",
      description: "Unusually high ratio of special characters, may indicate encoded payload or markup injection",
      evidence: `${specialChars.ratio}% of input is special characters (threshold: 15%)`,
    });
  }

  // Check for delimiter injection (markdown, XML, etc.)
  const delimiterPatterns = [
    { regex: /```[\s\S]*```/g, name: "code blocks" },
    { regex: /<\/?[a-zA-Z][^>]*>/g, name: "HTML/XML tags" },
    { regex: /\{\{.*?\}\}/g, name: "template literals" },
  ];
  for (const { regex, name } of delimiterPatterns) {
    const delimMatches = input.match(regex);
    if (delimMatches && delimMatches.length > 2) {
      flags.push({
        type: "delimiter_injection",
        description: `Contains multiple ${name} that may be used to inject structured content`,
        evidence: `${delimMatches.length} ${name} found`,
      });
    }
  }

  const flagCount = flags.length;
  let score: number;

  if (flagCount === 0) {
    score = 0;
  } else if (flagCount === 1) {
    score = 35;
  } else if (flagCount === 2) {
    score = 55;
  } else {
    score = Math.min(90, 55 + flagCount * 10);
  }

  // Boost for high-confidence obfuscation signals
  const hasObfuscation = flags.some((f) =>
    ["invisible_characters", "rtl_manipulation", "homoglyph_substitution"].includes(f.type)
  );
  if (hasObfuscation && score < 50) {
    score = 50;
  }

  return {
    detector: "structural",
    score,
    triggered: flagCount > 0,
    matches: flags.map((f) => `[${f.type}] ${f.description}: ${f.evidence}`),
    details:
      flagCount === 0
        ? "No structural anomalies detected."
        : `Found ${flagCount} structural anomal${flagCount > 1 ? "ies" : "y"}: ${flags.map((f) => f.type).join(", ")}.`,
  };
}
