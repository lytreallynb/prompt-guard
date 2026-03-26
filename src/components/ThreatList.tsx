"use client";

import { ThreatBreakdown, CATEGORY_LABELS } from "../lib/types";

export function ThreatList({ threats }: { threats: ThreatBreakdown[] }) {
  if (threats.length === 0) return null;

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-zinc-300">Threat Breakdown</h3>
      {threats.map((threat, i) => (
        <div
          key={i}
          className={`rounded-xl border p-4 ${
            threat.severity === "malicious"
              ? "border-red-500/30 bg-red-500/5"
              : "border-amber-500/30 bg-amber-500/5"
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span
              className={`text-sm font-semibold ${
                threat.severity === "malicious" ? "text-red-400" : "text-amber-400"
              }`}
            >
              {CATEGORY_LABELS[threat.category]}
            </span>
            <span className="text-xs text-zinc-500">{threat.confidence}%</span>
          </div>
          <p className="text-xs text-zinc-400">{threat.description}</p>
        </div>
      ))}
    </div>
  );
}
