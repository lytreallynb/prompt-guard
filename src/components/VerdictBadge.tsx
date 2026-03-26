"use client";

import { Severity } from "../lib/types";

const VERDICT_CONFIG: Record<Severity, { label: string; bg: string; text: string; ring: string }> = {
  safe: {
    label: "SAFE",
    bg: "bg-emerald-500/10",
    text: "text-emerald-400",
    ring: "ring-emerald-500/30",
  },
  suspicious: {
    label: "SUSPICIOUS",
    bg: "bg-amber-500/10",
    text: "text-amber-400",
    ring: "ring-amber-500/30",
  },
  malicious: {
    label: "MALICIOUS",
    bg: "bg-red-500/10",
    text: "text-red-400",
    ring: "ring-red-500/30",
  },
};

export function VerdictBadge({ verdict, confidence }: { verdict: Severity; confidence: number }) {
  const config = VERDICT_CONFIG[verdict];

  return (
    <div className="flex items-center gap-4">
      <span
        className={`px-4 py-1.5 rounded-full text-sm font-bold tracking-wider ring-1 ${config.bg} ${config.text} ${config.ring}`}
      >
        {config.label}
      </span>
      <span className="text-zinc-400 text-sm">
        {confidence}% confidence
      </span>
    </div>
  );
}
