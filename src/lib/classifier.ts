import { AnalysisResult, DetectorResult, Severity, ThreatBreakdown, ThreatCategory } from "./types";
import { detectPatterns } from "./detectors/pattern";
import { detectStructural } from "./detectors/structural";
import { detectSemantic } from "./detectors/semantic";

const WEIGHTS = {
  pattern: 0.45,
  semantic: 0.35,
  structural: 0.20,
};

function generateId(): string {
  return `pg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

function classifyVerdict(confidence: number): Severity {
  if (confidence >= 65) return "malicious";
  if (confidence >= 35) return "suspicious";
  return "safe";
}

function buildThreats(
  patternResult: ReturnType<typeof detectPatterns>,
  structuralResult: DetectorResult,
  semanticResult: DetectorResult,
): ThreatBreakdown[] {
  const threats: ThreatBreakdown[] = [];
  const categories: ThreatCategory[] = [
    "direct_injection",
    "indirect_injection",
    "jailbreak",
    "data_exfiltration",
    "encoding_bypass",
  ];

  for (const category of categories) {
    const patternMatches = patternResult.categoryMatches[category] || [];
    if (patternMatches.length === 0) continue;

    const categoryConfidence = Math.min(95, 40 + patternMatches.length * 20);
    const severity = classifyVerdict(categoryConfidence);

    threats.push({
      category,
      severity,
      confidence: categoryConfidence,
      description: patternMatches.map((m) => m.description).join("; "),
    });
  }

  // Add structural threats if obfuscation detected
  if (structuralResult.triggered) {
    const hasObfuscation = structuralResult.matches.some(
      (m) => m.includes("invisible") || m.includes("rtl") || m.includes("homoglyph")
    );
    if (hasObfuscation) {
      threats.push({
        category: "encoding_bypass",
        severity: structuralResult.score >= 65 ? "malicious" : "suspicious",
        confidence: structuralResult.score,
        description: "Structural obfuscation detected: " + structuralResult.details,
      });
    }
  }

  return threats;
}

function buildExplanation(
  verdict: Severity,
  confidence: number,
  detectors: DetectorResult[],
  threats: ThreatBreakdown[],
): string {
  if (verdict === "safe") {
    const notes: string[] = [];
    for (const d of detectors) {
      if (d.score > 10) {
        notes.push(`The ${d.detector} detector noted minor signals (score: ${d.score}/100) but nothing conclusive.`);
      }
    }
    if (notes.length === 0) {
      return "This prompt appears safe. No injection patterns, semantic similarity to known attacks, or structural anomalies were detected.";
    }
    return `This prompt appears safe overall (confidence: ${confidence}%). ${notes.join(" ")}`;
  }

  const parts: string[] = [];
  parts.push(
    `This prompt is classified as **${verdict}** with ${confidence}% confidence.`
  );

  if (threats.length > 0) {
    const threatSummary = threats
      .map((t) => `${t.category.replace(/_/g, " ")} (${t.severity}, ${t.confidence}%)`)
      .join(", ");
    parts.push(`Detected threats: ${threatSummary}.`);
  }

  for (const d of detectors) {
    if (d.triggered) {
      parts.push(`**${d.detector} detector** (score: ${d.score}/100): ${d.details}`);
    }
  }

  if (verdict === "suspicious") {
    parts.push(
      "Recommendation: review this prompt manually before processing. Some signals may be benign depending on context."
    );
  } else {
    parts.push(
      "Recommendation: block this prompt. Multiple signals indicate an attempt to manipulate the LLM's behavior."
    );
  }

  return parts.join(" ");
}

export async function analyzePrompt(input: string): Promise<AnalysisResult> {
  const trimmedInput = input.trim();

  if (trimmedInput.length === 0) {
    return {
      id: generateId(),
      input: trimmedInput,
      verdict: "safe",
      confidence: 100,
      threats: [],
      detectors: [],
      explanation: "Empty input. Nothing to analyze.",
      timestamp: new Date().toISOString(),
    };
  }

  // Run all detectors (pattern and structural are sync, semantic is async)
  const patternResult = detectPatterns(trimmedInput);
  const structuralResult = detectStructural(trimmedInput);
  const semanticResult = await detectSemantic(trimmedInput);

  // Strip extra fields from pattern result for the detectors array
  const { categoryMatches: _, ...patternDetectorResult } = patternResult;

  const detectors: DetectorResult[] = [
    patternDetectorResult,
    semanticResult,
    structuralResult,
  ];

  // Weighted ensemble score
  const weightedScore =
    patternResult.score * WEIGHTS.pattern +
    semanticResult.score * WEIGHTS.semantic +
    structuralResult.score * WEIGHTS.structural;

  // If any single detector is very high confidence, boost overall
  const maxDetectorScore = Math.max(patternResult.score, semanticResult.score, structuralResult.score);
  const confidence = Math.round(
    Math.min(100, Math.max(weightedScore, maxDetectorScore * 0.85))
  );

  const verdict = classifyVerdict(confidence);
  const threats = buildThreats(patternResult, structuralResult, semanticResult);
  const explanation = buildExplanation(verdict, confidence, detectors, threats);

  return {
    id: generateId(),
    input: trimmedInput,
    verdict,
    confidence,
    threats,
    detectors,
    explanation,
    timestamp: new Date().toISOString(),
  };
}
