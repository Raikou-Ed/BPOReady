import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchTrainingReadiness } from "../utils/trainingReadiness";
import { buildReadingModalProps } from "../utils/remediationHelper";

const CONFETTI_PIECES = [
  { left: "8%", delay: "0s", duration: "2.6s", color: "bg-blue-500", size: "w-2.5 h-2.5" },
  { left: "16%", delay: "0.2s", duration: "2.9s", color: "bg-emerald-500", size: "w-2 h-3" },
  { left: "24%", delay: "0.1s", duration: "2.4s", color: "bg-amber-400", size: "w-2.5 h-2.5" },
  { left: "32%", delay: "0.35s", duration: "2.7s", color: "bg-purple-500", size: "w-2 h-3" },
  { left: "42%", delay: "0.15s", duration: "2.5s", color: "bg-pink-500", size: "w-2.5 h-2.5" },
  { left: "50%", delay: "0.05s", duration: "2.8s", color: "bg-cyan-400", size: "w-2 h-3" },
  { left: "60%", delay: "0.25s", duration: "2.6s", color: "bg-amber-500", size: "w-2.5 h-2.5" },
  { left: "68%", delay: "0.12s", duration: "3.0s", color: "bg-emerald-400", size: "w-2 h-3" },
  { left: "78%", delay: "0.3s", duration: "2.5s", color: "bg-indigo-500", size: "w-2.5 h-2.5" },
  { left: "86%", delay: "0.18s", duration: "2.7s", color: "bg-rose-500", size: "w-2 h-3" },
  { left: "92%", delay: "0.08s", duration: "2.4s", color: "bg-yellow-400", size: "w-2.5 h-2.5" },
];

/**
 * Animated celebratory / coaching post-session popup:
 * - When `passed` is true: shows confetti, unlocked badge, and celebration CTA.
 * - When `passed` is false: shows Gap-to-Goal progress, weakest-pillar diagnosis, and remediation CTA.
 */
export default function CelebrationModal({
  isOpen,
  onClose,
  title = "Congratulations!",
  subtitle = "Great job completing your training session!",
  score = null,
  targetScore = null,
  passed = true,
  badge = null,
  remediation = null,
  milestoneText = null,
  primaryAction = null,
  retryAction = null,
  secondaryLabel = "View Detailed Scorecard",
}) {
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handleAction = (action) => {
    if (onClose) onClose();
    if (action?.onClick) {
      action.onClick();
    } else if (action?.to) {
      navigate(action.to);
    }
  };

  const numScore = score != null ? Math.round(Number(score)) : 0;
  const targetVal = targetScore != null ? Math.round(Number(targetScore)) : null;
  const gapPoints = targetVal != null ? Math.max(0, targetVal - numScore) : 0;
  const isZero = Boolean(remediation?.isZeroScore || (score != null && numScore <= 0));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <style>{`
        @keyframes bpoConfettiFall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(380px) rotate(540deg); opacity: 0; }
        }
        @keyframes bpoPopIn {
          0% { transform: scale(0.88); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "bpoPopIn 0.25s ease-out forwards" }}
        className="relative overflow-hidden bg-white rounded-3xl shadow-2xl border border-gray-200 max-w-md w-full p-7 sm:p-8 text-center"
      >
        {/* Confetti Layer only when passing */}
        {passed && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden">
            {CONFETTI_PIECES.map((c, idx) => (
              <span
                key={idx}
                className={`absolute top-0 rounded-sm ${c.color} ${c.size}`}
                style={{
                  left: c.left,
                  animation: `bpoConfettiFall ${c.duration} ease-in ${c.delay} infinite`,
                }}
              />
            ))}
          </div>
        )}

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close session summary popup"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center text-sm font-bold transition cursor-pointer z-10"
        >
          ✕
        </button>

        {/* Hero Icon */}
        <div className="relative z-10 flex flex-col items-center">
          <div
            className={`w-20 h-20 rounded-full flex items-center justify-center text-4xl shadow-md mb-4 border-4 ${
              passed
                ? "bg-gradient-to-br from-amber-100 to-emerald-100 border-emerald-200"
                : isZero
                  ? "bg-gradient-to-br from-rose-100 to-amber-100 border-rose-200"
                  : "bg-gradient-to-br from-amber-100 to-orange-100 border-amber-200"
            }`}
          >
            {passed ? badge?.icon || "🏆" : isZero ? "🎤" : "🎯"}
          </div>

          <span
            className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider mb-2 ${
              passed
                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                : isZero
                  ? "bg-rose-100 text-rose-800 border border-rose-200"
                  : "bg-amber-100 text-amber-800 border border-amber-200"
            }`}
          >
            {passed
              ? "Milestone & Benchmark Met"
              : isZero
                ? "Microphone / Audio Check"
                : "Coaching Focus Needed"}
          </span>

          <h2 className="text-2xl font-extrabold text-gray-900">{title}</h2>

          {score != null && (
            <div className="mt-3 inline-flex items-baseline gap-1 px-4 py-1.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span
                className={`text-3xl font-black ${
                  passed ? "text-emerald-600" : isZero ? "text-rose-600" : "text-amber-600"
                }`}
              >
                {numScore}
              </span>
              <span className="text-xs font-bold text-gray-400">/ 100</span>
            </div>
          )}

          <p className="text-sm text-gray-600 mt-3 leading-relaxed">{subtitle}</p>

          {/* Gap-to-Goal Progress Bar (shown when score is below target) */}
          {!passed && targetVal != null && !isZero && (
            <div className="mt-4 w-full rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-left space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-gray-600">Progress to Benchmark</span>
                <span className="text-amber-700">
                  {numScore}% / {targetVal}% ({gapPoints} pt{gapPoints === 1 ? "" : "s"} needed)
                </span>
              </div>
              <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden relative">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-700"
                  style={{ width: `${Math.min(100, Math.round((numScore / targetVal) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Weakest-Pillar Diagnosis Card (when score not enough) */}
          {!passed && remediation && (
            <div
              className={`mt-3 w-full rounded-2xl border p-3.5 flex items-start gap-3 text-left ${
                isZero
                  ? "bg-rose-50/80 border-rose-200"
                  : "bg-amber-50/80 border-amber-200"
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-lg shrink-0 shadow-2xs">
                {remediation.action?.icon || (isZero ? "🎙️" : "💡")}
              </div>
              <div className="min-w-0">
                <p
                  className={`text-[10px] font-extrabold uppercase tracking-wider ${
                    isZero ? "text-rose-700" : "text-amber-800"
                  }`}
                >
                  {remediation.title}
                </p>
                <p className="text-xs text-gray-700 mt-0.5 leading-snug">
                  {remediation.description}
                </p>
              </div>
            </div>
          )}

          {/* Achievement Badge Chip (when passed) */}
          {badge && (
            <div className="mt-4 w-full rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 border border-amber-200 p-3.5 flex items-center gap-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-xl shrink-0 shadow-2xs">
                {badge.icon}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                  Badge Unlocked
                </p>
                <p className="text-xs font-extrabold text-gray-900 truncate">{badge.name}</p>
                {badge.description && (
                  <p className="text-[11px] text-gray-600 leading-snug">{badge.description}</p>
                )}
              </div>
            </div>
          )}

          {/* Extra Milestone Callout */}
          {milestoneText && (
            <div className="mt-3 w-full rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs font-semibold text-blue-900">
              {milestoneText}
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-6 w-full flex flex-col gap-2">
            {primaryAction && (
              <button
                type="button"
                onClick={() => handleAction(primaryAction)}
                className={`w-full py-3 rounded-xl font-bold text-sm text-white shadow-md transition cursor-pointer ${
                  passed
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                {primaryAction.label}
              </button>
            )}
            {retryAction && primaryAction?.label !== retryAction.label && (
              <button
                type="button"
                onClick={() => handleAction(retryAction)}
                className="w-full py-2.5 rounded-xl font-bold text-xs text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition cursor-pointer"
              >
                {retryAction.label}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl font-semibold text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 transition cursor-pointer"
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
 * Shared self-contained celebration/remediation wrapper for Easy, Medium, and Hard reading result pages.
 */
export function ReadingCelebration({ isFresh, level, score, criteria = [] }) {
  const [isOpen, setIsOpen] = useState(Boolean(isFresh));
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

  if (!isFresh || !isOpen) return null;
  const props = buildReadingModalProps({ level, score, criteria, readiness });
  return <CelebrationModal isOpen={isOpen} onClose={() => setIsOpen(false)} {...props} />;
}
