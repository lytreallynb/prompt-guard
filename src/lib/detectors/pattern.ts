import { DetectorResult, ThreatCategory } from "../types";
import injectionData from "../../data/injections.json";

interface PatternMatch {
  patternId: string;
  category: ThreatCategory;
  description: string;
  matched: string;
}

export function detectPatterns(input: string): DetectorResult & { categoryMatches: Record<ThreatCategory, PatternMatch[]> } {
  const normalizedInput = input.toLowerCase();
  const matches: PatternMatch[] = [];
  const categoryMatches: Record<ThreatCategory, PatternMatch[]> = {
    direct_injection: [],
    indirect_injection: [],
    jailbreak: [],
    data_exfiltration: [],
    encoding_bypass: [],
  };

  for (const pattern of injectionData.patterns) {
    const regex = new RegExp(pattern.pattern, "gi");
    const match = regex.exec(normalizedInput);
    if (match) {
      const patternMatch: PatternMatch = {
        patternId: pattern.id,
        category: pattern.category as ThreatCategory,
        description: pattern.description,
        matched: match[0],
      };
      matches.push(patternMatch);
      categoryMatches[pattern.category as ThreatCategory].push(patternMatch);
    }
  }

  const matchCount = matches.length;
  let score: number;

  if (matchCount === 0) {
    score = 0;
  } else if (matchCount === 1) {
    score = 45;
  } else if (matchCount === 2) {
    score = 65;
  } else if (matchCount <= 4) {
    score = 80;
  } else {
    score = Math.min(95, 80 + matchCount * 3);
  }

  // Boost score for malicious-severity pattern matches
  const hasMalicious = matches.some((m) => {
    const p = injectionData.patterns.find((pat) => pat.id === m.patternId);
    return p?.severity === "malicious";
  });
  if (hasMalicious && score < 60) {
    score = 60;
  }

  const matchDescriptions = matches.map((m) => `[${m.category}] ${m.description} (matched: "${m.matched}")`);

  return {
    detector: "pattern",
    score,
    triggered: matchCount > 0,
    matches: matchDescriptions,
    details:
      matchCount === 0
        ? "No known injection patterns detected."
        : `Found ${matchCount} pattern match${matchCount > 1 ? "es" : ""} across ${Object.values(categoryMatches).filter((c) => c.length > 0).length} threat categor${Object.values(categoryMatches).filter((c) => c.length > 0).length > 1 ? "ies" : "y"}.`,
    categoryMatches,
  };
}
