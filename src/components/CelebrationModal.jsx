import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchTrainingReadiness } from "../utils/trainingReadiness";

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
 * Animated celebratory post-session popup with confetti, badge unlocked, and next-step CTA.
 */
export default function CelebrationModal({
  isOpen,
  onClose,
  title = "Congratulations!",
  subtitle = "Great job completing your training session!",
  score = null,
  passed = true,
  badge = null,
  milestoneText = null,
  primaryAction = null,
  secondaryLabel = "View Detailed Scorecard",
}) {
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handlePrimary = () => {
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
        @keyframes bpoConfettiFall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(360px) rotate(540deg); opacity: 0; }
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
        {/* Confetti Layer for passing / milestone sessions */}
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
          aria-label="Close celebration popup"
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
                : "bg-gradient-to-br from-blue-100 to-indigo-100 border-blue-200"
            }`}
          >
            {passed ? (badge?.icon || "🏆") : "👏"}
          </div>

          <span
            className={`inline-block px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider mb-2 ${
              passed
                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                : "bg-blue-100 text-blue-800 border border-blue-200"
            }`}
          >
            {passed ? "Milestone & Benchmark Met" : "Session Completed"}
          </span>

          <h2 className="text-2xl font-extrabold text-gray-900">{title}</h2>

          {score != null && (
            <div className="mt-3 inline-flex items-baseline gap-1 px-4 py-1.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span
                className={`text-3xl font-black ${
                  passed ? "text-emerald-600" : "text-blue-600"
                }`}
              >
                {Math.round(Number(score))}
              </span>
              <span className="text-xs font-bold text-gray-400">/ 100</span>
            </div>
          )}

          <p className="text-sm text-gray-600 mt-3 leading-relaxed">{subtitle}</p>

          {/* Achievement Badge Chip */}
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
          <div className="mt-6 w-full flex flex-col gap-2.5">
            {primaryAction && (
              <button
                type="button"
                onClick={handlePrimary}
                className={`w-full py-3 rounded-xl font-bold text-sm text-white shadow-md transition cursor-pointer ${
                  passed
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {primaryAction.label}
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
 * Builds celebration modal props for Easy, Medium, and Hard reading result pages.
 */
function buildReadingCelebrationProps({ level = "easy", score = 0, readiness = null }) {
  const numScore = Number(score || 0);
  const lvl = String(level || "easy").toLowerCase();
  const drillCount = readiness?.readingDrillCount || 0;
  const reqDrills = readiness?.requiredReadingDrills || 5;
  const justHitReadingMilestone = readiness?.readingCompleted && !readiness?.initialInterviewPassed;

  if (lvl === "easy") {
    const unlockedMedium = numScore >= 76;
    return {
      title: unlockedMedium ? "Congratulations! Medium Unlocked!" : "Great Effort on Easy Reading!",
      subtitle: unlockedMedium
        ? `You scored ${Math.round(numScore)}/100 and exceeded the 76% CEFR B2 benchmark — Medium Level is now open!`
        : `Session completed with ${Math.round(numScore)}/100. Keep practicing to reach 76% and unlock Medium Level!`,
      score: numScore,
      passed: unlockedMedium || justHitReadingMilestone,
      badge: unlockedMedium
        ? { icon: "🚀", name: "Level Up: Medium Track", description: "Reached ≥ 76% CEFR B2 reading clarity." }
        : justHitReadingMilestone
          ? { icon: "📖", name: "Fluency Builder", description: `Completed ${reqDrills} reading & drill sessions!` }
          : null,
      milestoneText: justHitReadingMilestone
        ? `🎯 Milestone Reached (${drillCount}/${reqDrills} drills)! You are now ready for the Initial Mock Interview!`
        : !readiness?.readingCompleted && drillCount > 0
          ? `📈 Progress toward Mock Interview: ${drillCount}/${reqDrills} reading & drill sessions completed.`
          : null,
      primaryAction: justHitReadingMilestone
        ? { label: "Start Initial Mock Interview →", to: "/MockInterview" }
        : unlockedMedium
          ? { label: "Proceed to Medium Level →", to: "/medium-level-paragraph-reading" }
          : { label: "Practice Again →", to: "/easy-level-paragraph-reading" },
    };
  }

  if (lvl === "medium") {
    const unlockedHard = numScore >= 90;
    const passedMedium = numScore >= 76;
    return {
      title: unlockedHard
        ? "Congratulations! Hard Level Unlocked!"
        : passedMedium
          ? "Congratulations! Strong Reading!"
          : "Good Practice Session!",
      subtitle: unlockedHard
        ? `Outstanding ${Math.round(numScore)}/100! You achieved CEFR C1 mastery and unlocked Hard Level!`
        : passedMedium
          ? `Well done! You scored ${Math.round(numScore)}/100 and met the BPO hiring benchmark.`
          : `You scored ${Math.round(numScore)}/100. Keep sharpening your fluency toward 76%+!`,
      score: numScore,
      passed: passedMedium || justHitReadingMilestone,
      badge: unlockedHard
        ? { icon: "🏆", name: "CEFR C1 Mastery", description: "Scored 90%+ and unlocked Hard Level!" }
        : justHitReadingMilestone
          ? { icon: "📖", name: "Fluency Builder", description: `Completed ${reqDrills} reading & drill sessions!` }
          : null,
      milestoneText: justHitReadingMilestone
        ? `🎯 Milestone Reached (${drillCount}/${reqDrills} drills)! You are now ready for the Initial Mock Interview!`
        : !readiness?.readingCompleted && drillCount > 0
          ? `📈 Progress toward Mock Interview: ${drillCount}/${reqDrills} reading & drill sessions completed.`
          : null,
      primaryAction: justHitReadingMilestone
        ? { label: "Start Initial Mock Interview →", to: "/MockInterview" }
        : unlockedHard
          ? { label: "Proceed to Hard Level →", to: "/hard-level-paragraph-reading" }
          : { label: "Practice Medium Again →", to: "/medium-level-paragraph-reading" },
    };
  }

  const passedHard = numScore >= 76;
  return {
    title: numScore >= 90 ? "Congratulations! CEFR C1 Voice!" : "Congratulations on Completing Hard Level!",
    subtitle:
      numScore >= 90
        ? `Exceptional ${Math.round(numScore)}/100 on the advanced escalation passage!`
        : `You completed the Hard Level challenge with ${Math.round(numScore)}/100.`,
    score: numScore,
    passed: passedHard || justHitReadingMilestone,
    badge:
      numScore >= 90
        ? { icon: "👑", name: "Advanced Voice Pro", description: "Scored 90%+ on Hard Level escalation reading." }
        : justHitReadingMilestone
          ? { icon: "📖", name: "Fluency Builder", description: `Completed ${reqDrills} reading & drill sessions!` }
          : null,
    milestoneText: justHitReadingMilestone
      ? `🎯 Milestone Reached (${drillCount}/${reqDrills} drills)! You are now ready for the Initial Mock Interview!`
      : null,
    primaryAction: justHitReadingMilestone
      ? { label: "Start Initial Mock Interview →", to: "/MockInterview" }
      : { label: "Go to Mock Interview Hub →", to: "/MockInterview" },
  };
}

/**
 * Shared self-contained celebration wrapper for Easy, Medium, and Hard reading result pages.
 */
export function ReadingCelebration({ isFresh, level, score }) {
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
  const props = buildReadingCelebrationProps({ level, score, readiness });
  return <CelebrationModal isOpen={isOpen} onClose={() => setIsOpen(false)} {...props} />;
}
