import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ApplicantSidebar from "./ApplicantSidebar";
import { getAssignedLevel } from "../utils/assessmentScoring";
import { computeTrainingReadiness, fetchTrainingReadiness } from "../utils/trainingReadiness";
import { getCurrentUser, getUserActivity } from "../utils/userData";

/**
 * Enforces strict gatekeeping for Initial and Final Mock Interview routes.
 * - stage="initial": requires Pre-Assessment + >=5 Reading/Exercise sessions
 * - stage="final": requires Initial HR Interview passed (>= 75%)
 */
export default function FinalInterviewGate({ stage = "final", children }) {
  const isInitial = stage === "initial";
  const [readiness, setReadiness] = useState(() =>
    computeTrainingReadiness({
      activities: getUserActivity() || [],
      assignedLevel: getAssignedLevel(),
      user: getCurrentUser(),
    })
  );

  const isUnlockedLocal = isInitial
    ? readiness.initialInterviewReady
    : readiness.finalInterviewUnlocked;
  const [checking, setChecking] = useState(!isUnlockedLocal);

  useEffect(() => {
    let active = true;
    fetchTrainingReadiness()
      .then((res) => {
        if (active && res?.readiness) setReadiness(res.readiness);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isUnlocked = isInitial
    ? readiness.initialInterviewReady
    : readiness.finalInterviewUnlocked;

  if (checking) {
    return (
      <div className="flex min-h-screen bg-gray-50 font-poppins">
        <ApplicantSidebar activeItem="Mock Interview" />
        <div className="flex-1 ml-64 flex items-center justify-center min-h-screen p-8">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center text-sm text-gray-500">
            {isInitial
              ? "Verifying Pre-Assessment and Reading prerequisites..."
              : "Verifying Initial Interview prerequisite..."}
          </div>
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    const reqDrills = readiness.requiredReadingDrills || 5;
    const primaryCta = isInitial
      ? !readiness.preAssessmentDone
        ? { label: "Take Pre-Assessment →", to: "/PreAssessment" }
        : { label: "Practice Reading / Drills →", to: "/ParagraphReading" }
      : { label: "Take Initial Interview →", to: "/InitialInterviewRecording" };

    return (
      <div className="flex min-h-screen bg-gray-50 font-poppins">
        <ApplicantSidebar activeItem="Mock Interview" />
        <div className="flex-1 ml-64 flex items-center justify-center min-h-screen p-8">
          <div className="bg-white rounded-2xl shadow-xl border border-rose-200 p-10 w-full max-w-xl text-center space-y-5">
            <div className="w-16 h-16 bg-rose-50 border border-rose-200 text-rose-600 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-800">
              {isInitial ? "Initial Interview Locked" : "Final Interview Locked"}
            </h2>
            {isInitial ? (
              <div className="text-sm text-gray-600 leading-relaxed space-y-2">
                <p>
                  Complete the readiness checklist before starting the{" "}
                  <strong>Initial HR Interview</strong>:
                </p>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className={readiness.preAssessmentDone ? "text-emerald-700 font-semibold" : "text-gray-700"}>
                      {readiness.preAssessmentDone ? "✓ Pre-Assessment completed" : "• Pre-Assessment not completed"}
                    </span>
                    {!readiness.preAssessmentDone && (
                      <Link to="/PreAssessment" className="text-blue-600 font-bold hover:underline">
                        Start →
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={readiness.readingCompleted ? "text-emerald-700 font-semibold" : "text-gray-700"}>
                      {readiness.readingCompleted
                        ? `✓ ${readiness.readingDrillCount}/${reqDrills} Reading / Exercise sessions completed`
                        : `• At least ${reqDrills} Reading / Exercise sessions (${readiness.readingDrillCount}/${reqDrills} done)`}
                    </span>
                    {!readiness.readingCompleted && (
                      <Link to="/ParagraphReading" className="text-blue-600 font-bold hover:underline">
                        Practice →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-600 leading-relaxed">
                To ensure you are ready for Account Manager escalation scenarios, you must first pass the{" "}
                <strong>Initial HR Interview</strong> with a score of <strong>75% or higher</strong>.
                {readiness.initialInterviewAttempts > 0
                  ? ` Your current best Initial Interview score is ${Math.round(readiness.bestInitialScore)}%.`
                  : ""}
              </p>
            )}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link to={primaryCta.to} className="flex-1">
                <button className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm transition cursor-pointer">
                  {primaryCta.label}
                </button>
              </Link>
              <Link to="/MockInterview" className="flex-1">
                <button className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-sm transition cursor-pointer">
                  ← Return to Mock Interview Hub
                </button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
