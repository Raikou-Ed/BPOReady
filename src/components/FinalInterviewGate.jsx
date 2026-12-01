import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ApplicantSidebar from "./ApplicantSidebar";
import { getAssignedLevel } from "../utils/assessmentScoring";
import { computeTrainingReadiness, fetchTrainingReadiness } from "../utils/trainingReadiness";
import { getCurrentUser, getUserActivity } from "../utils/userData";

/**
 * Enforces strict gatekeeping for Final Interview routes until Initial HR Interview is passed (>= 75%).
 */
export default function FinalInterviewGate({ children }) {
  const [readiness, setReadiness] = useState(() =>
    computeTrainingReadiness({
      activities: getUserActivity() || [],
      assignedLevel: getAssignedLevel(),
      user: getCurrentUser(),
    })
  );
  const [checking, setChecking] = useState(!readiness.finalInterviewUnlocked);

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

  if (checking) {
    return (
      <div className="flex min-h-screen bg-gray-50 font-poppins">
        <ApplicantSidebar activeItem="Mock Interview" />
        <div className="flex-1 ml-64 flex items-center justify-center min-h-screen p-8">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center text-sm text-gray-500">
            Verifying Initial Interview prerequisite...
          </div>
        </div>
      </div>
    );
  }

  if (!readiness.finalInterviewUnlocked) {
    return (
      <div className="flex min-h-screen bg-gray-50 font-poppins">
        <ApplicantSidebar activeItem="Mock Interview" />
        <div className="flex-1 ml-64 flex items-center justify-center min-h-screen p-8">
          <div className="bg-white rounded-2xl shadow-xl border border-rose-200 p-10 w-full max-w-xl text-center space-y-5">
            <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto text-2xl">
              🔒
            </div>
            <h2 className="text-2xl font-bold text-gray-800">Final Interview Locked</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              To ensure you are ready for Account Manager escalation scenarios, you must first pass the{" "}
              <strong>Initial HR Interview</strong> with a score of <strong>75% or higher</strong>.
              {readiness.initialInterviewAttempts > 0
                ? ` Your current best Initial Interview score is ${Math.round(readiness.bestInitialScore)}%.`
                : ""}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link to="/InitialInterviewRecording" className="flex-1">
                <button className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm transition cursor-pointer">
                  Take Initial Interview →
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
