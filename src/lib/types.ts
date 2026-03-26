export type Severity = "safe" | "suspicious" | "malicious";

export type ThreatCategory =
  | "direct_injection"
  | "indirect_injection"
  | "jailbreak"
  | "data_exfiltration"
  | "encoding_bypass";

export interface DetectorResult {
  detector: string;
  score: number; // 0-100
  triggered: boolean;
  matches: string[];
  details: string;
}

export interface ThreatBreakdown {
  category: ThreatCategory;
  severity: Severity;
  confidence: number;
  description: string;
}

export interface AnalysisResult {
  id: string;
  input: string;
  verdict: Severity;
  confidence: number; // 0-100
  threats: ThreatBreakdown[];
  detectors: DetectorResult[];
  explanation: string;
  timestamp: string;
}

export interface InjectionPattern {
  id: string;
  category: ThreatCategory;
  pattern: string;
  description: string;
  severity: Severity;
  examples: string[];
}

export const CATEGORY_LABELS: Record<ThreatCategory, string> = {
  direct_injection: "Direct Injection",
  indirect_injection: "Indirect Injection",
  jailbreak: "Jailbreak Attempt",
  data_exfiltration: "Data Exfiltration",
  encoding_bypass: "Encoding Bypass",
};

export const SEVERITY_COLORS: Record<Severity, string> = {
  safe: "#22c55e",
  suspicious: "#f59e0b",
  malicious: "#ef4444",
};
