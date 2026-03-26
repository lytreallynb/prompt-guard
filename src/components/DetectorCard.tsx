"use client";

import { DetectorResult } from "../lib/types";

const DETECTOR_LABELS: Record<string, { name: string; description: string }> = {
  pattern: {
    name: "Pattern Matching",
    description: "Regex-based detection of known injection signatures",
  },
  semantic: {
    name: "Semantic Analysis",
    description: "Embedding similarity to known attack vectors",
  },
  structural: {
    name: "Structural Analysis",
    description: "Unicode obfuscation, encoding tricks, delimiter injection",
  },
};

function ScoreBar({ score }: { score: number }) {
  const color =
    score >= 65
      ? "bg-red-500"
      : score >= 35
        ? "bg-amber-500"
        : score > 0
          ? "bg-emerald-500"
          : "bg-zinc-700";

  return (
    <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-500 ${color}`}
        style={{ width: `${Math.max(score, 2)}%` }}
      />
    </div>
  );
}

export function DetectorCard({ result }: { result: DetectorResult }) {
  const label = DETECTOR_LABELS[result.detector] || {
    name: result.detector,
    description: "",
  };

  return (
    <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-zinc-200">{label.name}</h3>
        <span
          className={`text-sm font-mono ${
            result.score >= 65
              ? "text-red-400"
              : result.score >= 35
                ? "text-amber-400"
                : "text-zinc-500"
          }`}
        >
          {result.score}/100
        </span>
      </div>
      <p className="text-xs text-zinc-500 mb-3">{label.description}</p>
      <ScoreBar score={result.score} />
      <p className="text-xs text-zinc-400 mt-3">{result.details}</p>
      {result.matches.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {result.matches.map((match, i) => (
            <li
              key={i}
              className="text-xs text-zinc-400 bg-zinc-800/50 rounded-lg px-3 py-2 font-mono break-all"
            >
              {match}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
