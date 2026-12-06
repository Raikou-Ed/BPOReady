import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchTrainingReadiness } from "../utils/trainingReadiness";
import {
  buildReadingCelebrationProps,
  getCachedSessionAudioBlob,
} from "../utils/remediationHelper";
import { getUserData, saveUserData } from "../utils/userData";

const CONFETTI_BURST = [
  { left: "8%", delay: "0s", duration: "1.9s", color: "bg-emerald-400" },
  { left: "16%", delay: "0.12s", duration: "2.2s", color: "bg-blue-400" },
  { left: "26%", delay: "0.05s", duration: "2.0s", color: "bg-amber-300" },
  { left: "38%", delay: "0.18s", duration: "2.3s", color: "bg-cyan-300" },
  { left: "50%", delay: "0.08s", duration: "2.1s", color: "bg-emerald-300" },
  { left: "62%", delay: "0.15s", duration: "2.2s", color: "bg-indigo-300" },
  { left: "74%", delay: "0.04s", duration: "1.95s", color: "bg-amber-400" },
  { left: "85%", delay: "0.2s", duration: "2.15s", color: "bg-blue-300" },
  { left: "92%", delay: "0.1s", duration: "2.0s", color: "bg-emerald-400" },
];

const REFLECTION_OPTIONS = [
  {
    key: "confident",
    label: "Confident",
    reply: "Saved! Strong vocal certainty translates directly to BPO customer trust.",
  },
  {
    key: "steady",
    label: "Steady",
    reply: "Logged! Consistent cadence is the foundation for passing CEFR B2 & C1.",
  },
  {
    key: "challenging",
    label: "Challenging",
    reply: "Noted! Pushing through challenging passages is how fluency improves fastest.",
  },
];

/**
 * High-craft interactive Celebration & Level-Up Modal shown ONLY on genuine
 * benchmark passes, tier unlocks, or training milestones.
 */
export default function CelebrationModal({
  isOpen,
  onClose,
  title = "Benchmark Achieved",
  subtitle = "Strong delivery meeting institutional standards.",
  score = null,
  previousScore = null,
  criteria = [],
  badgeName = null,
  unlockSteps = null,
  milestoneText = null,
  audioBlob = null,
  sessionKey = null,
  moduleLabel = "Session",
  primaryAction = null,
  secondaryLabel = "Inspect Charts & Scorecard",
}) {
  const navigate = useNavigate();
  const targetScore = score != null ? Math.round(Number(score)) : 0;
  const [displayScore, setDisplayScore] = useState(0);
  const [selectedFeel, setSelectedFeel] = useState(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const audioRef = useRef(null);
  const audioObjectUrlRef = useRef(null);

  // Smooth radial counter animation on open
  useEffect(() => {
    if (!isOpen || score == null) return undefined;
    let rafId = null;
    const duration = 650;
    const start = performance.now();

    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(eased * targetScore));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isOpen, score, targetScore]);

  // Escape key closes modal + audio cleanup on close/unmount
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && onClose) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
        audioObjectUrlRef.current = null;
      }
      setIsPlayingAudio(false);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resolvedBlob =
    audioBlob instanceof Blob
      ? audioBlob
      : getCachedSessionAudioBlob(sessionKey);

  const handleToggleAudio = () => {
    if (!resolvedBlob) return;
    if (isPlayingAudio && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
      return;
    }

    if (!audioObjectUrlRef.current) {
      audioObjectUrlRef.current = URL.createObjectURL(resolvedBlob);
    }
    if (!audioRef.current) {
      audioRef.current = new Audio(audioObjectUrlRef.current);
      audioRef.current.onended = () => setIsPlayingAudio(false);
    }
    audioRef.current.currentTime = 0;
    audioRef.current
      .play()
      .then(() => setIsPlayingAudio(true))
      .catch(() => setIsPlayingAudio(false));
  };

  const handleSelectReflection = (option) => {
    setSelectedFeel(option);
    try {
      const existing = getUserData("bpoReadySessionReflections", []);
      const next = Array.isArray(existing) ? existing.slice(0, 29) : [];
      next.unshift({
        module: moduleLabel,
        score: targetScore,
        feeling: option.key,
        date: new Date().toISOString(),
      });
      saveUserData("bpoReadySessionReflections", next);
    } catch {
      // Ignore storage quota issues cleanly
    }
  };

  const handleAction = () => {
    if (onClose) onClose();
    if (primaryAction?.onClick) {
      primaryAction.onClick();
    } else if (primaryAction?.to) {
      navigate(primaryAction.to);
    }
  };

  const prevVal = previousScore != null ? Math.round(Number(previousScore)) : null;
  const delta = prevVal != null ? targetScore - prevVal : null;

  // Radial SVG ring geometry
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const ringOffset =
    circumference - (Math.min(100, Math.max(0, displayScore)) / 100) * circumference;

  const visibleCriteria = (Array.isArray(criteria) ? criteria : [])
    .filter((c) => c && c.name && c.value != null)
    .slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <style>{`
        @keyframes bpoConfettiOnce {
          0% { transform: translateY(-10px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(155px) rotate(320deg); opacity: 0; }
        }
        @keyframes bpoCardPop {
          0% { transform: translateY(8px) scale(0.96); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "bpoCardPop 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards" }}
        className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[92vh] overflow-y-auto"
      >
        {/* Top Dark Navy Branded Hero Banner */}
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 text-white px-6 py-5">
          {/* Subtle one-shot confetti celebration */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {CONFETTI_BURST.map((c, idx) => (
              <span
                key={idx}
                className={`absolute top-0 w-1.5 h-2.5 rounded-xs ${c.color}`}
                style={{
                  left: c.left,
                  animation: `bpoConfettiOnce ${c.duration} ease-out ${c.delay} 1 forwards`,
                }}
              />
            ))}
          </div>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition cursor-pointer z-10"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="relative z-10 flex items-center gap-5 pr-6">
            {/* Animated Radial SVG Score Ring */}
            {score != null && (
              <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="6"
                    fill="none"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    stroke="#34d399"
                    strokeWidth="6"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={ringOffset}
                    style={{ transition: "stroke-dashoffset 0.1s linear" }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                  <span className="text-xl font-black text-white">{displayScore}</span>
                  <span className="text-[9px] font-semibold text-blue-200 mt-0.5">/ 100</span>
                </div>
              </div>
            )}

            <div className="min-w-0 text-left space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-400/20 text-emerald-200 border border-emerald-400/30">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  Benchmark Achieved
                </span>
                {delta != null && delta > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-amber-200 border border-white/20">
                    +{delta} pts vs previous
                  </span>
                )}
              </div>

              <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight">
                {title}
              </h2>

              {badgeName && (
                <p className="text-[11px] font-semibold text-blue-200">
                  Badge Unlocked: <span className="text-white font-bold">{badgeName}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Body */}
        <div className="p-5 sm:p-6 space-y-4 text-left">
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{subtitle}</p>

          {/* Visual Progression Unlock Stepper */}
          {Array.isArray(unlockSteps) && unlockSteps.length > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                Progression Unlocked
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {unlockSteps.map((step) => {
                  const isDone = step.state === "done";
                  const isUnlocked = step.state === "unlocked";
                  return (
                    <div
                      key={step.label}
                      className={`rounded-lg px-2 py-1.5 border text-center ${
                        isUnlocked
                          ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                          : isDone
                            ? "bg-blue-50 border-blue-200 text-blue-900"
                            : "bg-white border-gray-200 text-gray-400"
                      }`}
                    >
                      <span className="block text-[9px] font-extrabold uppercase">
                        {isUnlocked ? "Unlocked" : isDone ? "Done" : "Next"}
                      </span>
                      <span className="block text-[10px] font-bold truncate">{step.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pillar Breakdown + Replay Winning Recording Row */}
          {(visibleCriteria.length > 0 || resolvedBlob) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {visibleCriteria.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {visibleCriteria.map((c) => (
                    <span
                      key={c.name}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700"
                    >
                      {c.name}:{" "}
                      <span className="text-blue-700">{Math.round(Number(c.value))}%</span>
                    </span>
                  ))}
                </div>
              )}

              {resolvedBlob && (
                <button
                  type="button"
                  onClick={handleToggleAudio}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                    isPlayingAudio
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                  }`}
                >
                  {isPlayingAudio ? (
                    <>
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
                      </svg>
                      <span>Pause Recording</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      <span>Replay Recording</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {milestoneText && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-emerald-900">
              {milestoneText}
            </div>
          )}

          {/* Interactive Self-Reflection Check-In */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-700">
                Quick Self-Check: How did this attempt feel?
              </span>
              {selectedFeel && (
                <span className="text-[10px] font-bold text-emerald-700">Recorded</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {REFLECTION_OPTIONS.map((opt) => {
                const active = selectedFeel?.key === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleSelectReflection(opt)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                        : "bg-white text-gray-700 border-gray-200 hover:border-blue-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {selectedFeel && (
              <p className="text-[11px] text-blue-800 font-medium">{selectedFeel.reply}</p>
            )}
          </div>

          {/* Primary + Secondary Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl font-semibold text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 transition cursor-pointer"
            >
              {secondaryLabel}
            </button>
            {primaryAction && (
              <button
                type="button"
                onClick={handleAction}
                className="flex-1 py-2.5 px-4 rounded-xl font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition cursor-pointer"
              >
                {primaryAction.label} →
              </button>
            )}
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
export function ReadingCelebration({
  isFresh,
  level,
  score,
  previousScore = null,
  criteria = [],
  audioBlob = null,
  sessionKey = null,
}) {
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
      previousScore={previousScore}
      criteria={criteria}
      badgeName={props.badgeName}
      unlockSteps={props.unlockSteps}
      milestoneText={props.milestoneText}
      audioBlob={audioBlob}
      sessionKey={sessionKey}
      moduleLabel={`${level} Reading`}
      primaryAction={props.primaryAction}
    />
  );
}
