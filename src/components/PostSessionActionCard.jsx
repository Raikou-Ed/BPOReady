import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { diagnoseWeakestPillar, getCachedSessionAudioBlob } from "../utils/remediationHelper";

/**
 * Non-blocking post-session interactive panel placed inside Result pages:
 * - Voice recording playback ("Listen to Your Recording") when audioBlob or audioUrl is present
 * - Score comparison delta vs previous attempt
 * - Inline Gap-to-Goal & Weakest-Pillar coaching action when score is below targetScore
 */
export default function PostSessionActionCard({
  score = 0,
  targetScore = 76,
  targetLabel = "CEFR B2 Benchmark",
  criteria = [],
  moduleType = "reading",
  audioBlob = null,
  audioUrl = null,
  sessionKey = null,
  previousScore = null,
  retryPath = null,
  retryLabel = "Retry Session",
}) {
  const [objectUrl, setObjectUrl] = useState(null);
  const resolvedBlob =
    audioBlob instanceof Blob
      ? audioBlob
      : getCachedSessionAudioBlob(sessionKey);

  useEffect(() => {
    if (audioUrl || !resolvedBlob || !(resolvedBlob instanceof Blob)) {
      return undefined;
    }
    let active = true;
    const url = URL.createObjectURL(resolvedBlob);
    Promise.resolve().then(() => {
      if (active) {
        setObjectUrl(url);
      } else {
        URL.revokeObjectURL(url);
      }
    });
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [resolvedBlob, audioUrl]);

  const playableUrl = audioUrl || objectUrl;
  const numScore = Math.round(Number(score || 0));
  const targetVal = Math.round(Number(targetScore || 76));
  const passed = numScore >= targetVal;
  const gap = Math.max(0, targetVal - numScore);

  const prevVal = previousScore != null ? Math.round(Number(previousScore)) : null;
  const delta = prevVal != null ? numScore - prevVal : null;

  const diagnosis = !passed
    ? diagnoseWeakestPillar({ score: numScore, criteria, moduleType })
    : null;

  return (
    <div className="mb-8 space-y-4">
      {/* Row 1: Interactive Audio Playback & Score Delta Strip */}
      {(playableUrl || prevVal != null) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {playableUrl ? (
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <svg className="w-4 h-4 text-blue-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
                <span>Listen to Your Recording</span>
                <span className="text-[11px] font-medium text-slate-500">
                  (Review your pacing &amp; articulation)
                </span>
              </div>
              <audio controls preload="metadata" src={playableUrl} className="w-full h-9 rounded-lg" />
            </div>
          ) : (
            <div className="text-xs text-slate-600 font-medium">
              Session recorded against live institutional standards.
            </div>
          )}

          {delta != null && (
            <div className="shrink-0 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-left md:text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                vs Previous Attempt ({prevVal}%)
              </span>
              <span
                className={`text-sm font-extrabold ${
                  delta > 0
                    ? "text-emerald-600"
                    : delta < 0
                      ? "text-amber-600"
                      : "text-slate-700"
                }`}
              >
                {delta > 0 ? `+${delta} pts improved` : delta < 0 ? `${delta} pts` : "Same score (0 pts)"}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Row 2: Clean Inline Gap-to-Goal & Coaching Card (ONLY shown when score is below target) */}
      {!passed && diagnosis && (
        <div
          className={`rounded-2xl border p-5 space-y-4 ${
            diagnosis.isZeroScore
              ? "bg-rose-50/70 border-rose-200"
              : "bg-amber-50/60 border-amber-200"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span
                className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border mb-1.5 ${
                  diagnosis.isZeroScore
                    ? "bg-rose-100 text-rose-800 border-rose-200"
                    : "bg-amber-100 text-amber-800 border-amber-200"
                }`}
              >
                {diagnosis.headline}
              </span>
              <h4 className="text-sm font-extrabold text-gray-900">
                {diagnosis.isZeroScore
                  ? diagnosis.title
                  : `${gap} point${gap === 1 ? "" : "s"} needed to reach the ${targetVal}% ${targetLabel}`}
              </h4>
              <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">
                {diagnosis.description}
              </p>
            </div>

            {!diagnosis.isZeroScore && (
              <div className="shrink-0 text-left sm:text-right">
                <span className="text-xs font-bold text-amber-800">
                  {numScore}% / {targetVal}%
                </span>
              </div>
            )}
          </div>

          {!diagnosis.isZeroScore && (
            <div className="w-full h-2 bg-white/90 rounded-full overflow-hidden border border-amber-200">
              <div
                className="h-full bg-amber-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round((numScore / targetVal) * 100))}%` }}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {diagnosis.action && (
              <Link
                to={diagnosis.action.to}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-2xs transition"
              >
                {diagnosis.action.label}
              </Link>
            )}
            {retryPath && (
              <Link
                to={retryPath}
                className="px-4 py-2 bg-white hover:bg-gray-50 text-gray-800 font-bold text-xs rounded-xl border border-gray-300 transition"
              >
                {retryLabel}
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
