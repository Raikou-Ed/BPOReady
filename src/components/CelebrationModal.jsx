import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchTrainingReadiness } from "../utils/trainingReadiness";
import { buildReadingCelebrationProps } from "../utils/remediationHelper";

const CONFETTI_PIECES = [
  { left: "10%", delay: "0s", duration: "2.4s", color: "bg-blue-500" },
  { left: "22%", delay: "0.2s", duration: "2.7s", color: "bg-emerald-500" },
  { left: "36%", delay: "0.1s", duration: "2.3s", color: "bg-amber-400" },
  { left: "50%", delay: "0.15s", duration: "2.6s", color: "bg-indigo-500" },
  { left: "64%", delay: "0.05s", duration: "2.5s", color: "bg-emerald-400" },
  { left: "78%", delay: "0.25s", duration: "2.4s", color: "bg-blue-400" },
  { left: "90%", delay: "0.12s", duration: "2.7s", color: "bg-amber-500" },
];

/**
 * Compact, clean SVG Congratulations Modal shown ONLY when a candidate passes a benchmark
 * or unlocks a new milestone/tier. Fits comfortably inside standard laptop viewports.
 */
export default function CelebrationModal({
  isOpen,
  onClose,
  title = "Benchmark Achieved",
  subtitle = "Great performance! You met the passing threshold.",
  score = null,
  badgeName = null,
  milestoneText = null,
  primaryAction = null,
  secondaryLabel = "View Detailed Scorecard",
}) {
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handleAction = () => {
    if (onClose) onClose();
    if (primaryAction?.onClick) {
      primaryAction.onClick();
    } else if (primaryAction?.to) {
      navigate(primaryAction.to);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <style>{`
        @keyframes bpoConfettiDrop {
          0% { transform: translateY(-16px) rotate(0deg); opacity: 0.95; }
          100% { transform: translateY(310px) rotate(360deg); opacity: 0; }
        }
        @keyframes bpoModalEnter {
          0% { transform: scale(0.94); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "bpoModalEnter 0.2s ease-out forwards" }}
        className="relative overflow-hidden bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 text-center"
      >
        {/* Subtle confetti particles */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden">
          {CONFETTI_PIECES.map((c, idx) => (
            <span
              key={idx}
              className={`absolute top-0 w-2 h-2.5 rounded-xs ${c.color}`}
              style={{
                left: c.left,
                animation: `bpoConfettiDrop ${c.duration} ease-in ${c.delay} infinite`,
              }}
            />
          ))}
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close congratulations modal"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition cursor-pointer z-10"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="relative z-10 flex flex-col items-center">
          {/* Clean SVG Check/Trophy Emblem */}
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mb-3 shadow-2xs">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>

          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200 mb-2">
            Congratulations
          </span>

          <h2 className="text-xl font-extrabold text-gray-900">{title}</h2>

          {score != null && (
            <div className="mt-2.5 inline-flex items-baseline gap-1 px-3.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-2xl font-black text-emerald-600">
                {Math.round(Number(score))}
              </span>
              <span className="text-xs font-semibold text-gray-400">/ 100</span>
            </div>
          )}

          <p className="text-xs text-gray-600 mt-2.5 leading-relaxed">{subtitle}</p>

          {badgeName && (
            <div className="mt-3.5 w-full rounded-xl bg-blue-50/70 border border-blue-200 px-3.5 py-2.5 flex items-center justify-between text-left">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                Achievement Unlocked
              </span>
              <span className="text-xs font-extrabold text-blue-950">{badgeName}</span>
            </div>
          )}

          {milestoneText && (
            <div className="mt-2.5 w-full rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-[11px] font-semibold text-emerald-900 text-left">
              {milestoneText}
            </div>
          )}

          <div className="mt-5 w-full flex flex-col gap-2">
            {primaryAction && (
              <button
                type="button"
                onClick={handleAction}
                className="w-full py-2.5 rounded-xl font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition cursor-pointer"
              >
                {primaryAction.label}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl font-semibold text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 transition cursor-pointer"
            >
              {secondaryLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Celebration wrapper for Easy/Medium/Hard reading result pages.
 * Only opens the Congratulations modal when the candidate passed or hit a milestone.
 */
export function ReadingCelebration({ isFresh, level, score }) {
  const [dismissed, setDismissed] = useState(false);
  const [readiness, setReadiness] = useState(null);

  useEffect(() => {
    if (!isFresh) return;
    let active = true;
    fetchTrainingReadiness().then((res) => {
      if (active && res?.readiness) setReadiness(res.readiness);
    });
    return () => {
      active = false;
    };
  }, [isFresh]);

  if (!isFresh || dismissed) return null;
  const props = buildReadingCelebrationProps({ level, score, readiness });
  if (!props.shouldCelebrate) return null;

  return (
    <CelebrationModal
      isOpen
      onClose={() => setDismissed(true)}
      title={props.title}
      subtitle={props.subtitle}
      score={props.score}
      badgeName={props.badgeName}
      milestoneText={props.milestoneText}
      primaryAction={props.primaryAction}
    />
  );
}
