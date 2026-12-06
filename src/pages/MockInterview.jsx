import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ApplicantSidebar from "../components/ApplicantSidebar";
import { getAssignedLevel } from "../utils/assessmentScoring";
import { computeTrainingReadiness, fetchTrainingReadiness } from "../utils/trainingReadiness";
import { getCurrentUser, getUserActivity } from "../utils/userData";

const MockInterview = () => {
  const [readiness, setReadiness] = useState(() =>
    computeTrainingReadiness({
      activities: getUserActivity() || [],
      assignedLevel: getAssignedLevel(),
      user: getCurrentUser(),
    })
  );
  const [checkingReadiness, setCheckingReadiness] = useState(true);

  useEffect(() => {
    let active = true;
    fetchTrainingReadiness()
      .then((res) => {
        if (active && res?.readiness) {
          setReadiness(res.readiness);
        }
      })
      .finally(() => {
        if (active) setCheckingReadiness(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const initialReady = readiness.initialInterviewReady;
  const finalUnlocked = readiness.finalInterviewUnlocked;

  return (
    <div className="flex min-h-screen bg-gray-50 font-poppins">
      <ApplicantSidebar activeItem="Mock Interview" />

      {/* Main Content */}
      <div className="flex-1 ml-64 p-8">
        <div className="max-w-4xl mx-auto py-6">
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Simulated Training Module</span>
            <h1 className="text-3xl font-extrabold text-gray-800 mt-2">Mock Interview Simulation</h1>
            <p className="text-gray-600 mt-2 max-w-2xl mx-auto text-sm leading-relaxed">
              Practice answering common BPO interview questions through structured sessions. Follow the readiness milestones below to know when to start each interview stage.
            </p>
          </div>

          {/* Readiness Milestones Checklist */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-100">
              <div>
                <h2 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider">
                  Mock Interview Readiness Checklist
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Know exactly when you are ready for Initial HR Screening and how to unlock the Final Interview.
                </p>
              </div>
              {checkingReadiness && (
                <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                  Syncing records...
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* When to take Initial Interview */}
              <div className={`rounded-xl p-4 border ${initialReady ? "bg-emerald-50/60 border-emerald-200" : "bg-slate-50 border-slate-200"}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-gray-900">
                    When to take Initial Interview (HR Screening)
                  </span>
                  <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${initialReady ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                    {initialReady ? "Unlocked ✓" : "Locked"}
                  </span>
                </div>

                <ul className="space-y-2 text-xs">
                  <li className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <span className={`mt-0.5 font-bold ${readiness.preAssessmentDone ? "text-emerald-600" : "text-gray-400"}`}>
                        {readiness.preAssessmentDone ? "✓" : "○"}
                      </span>
                      <span className={readiness.preAssessmentDone ? "text-gray-800 font-medium" : "text-gray-600"}>
                        Pre-Assessment completed
                        {readiness.preAssessmentDone && readiness.placedLevel ? ` (${readiness.placedLevel.toUpperCase()} level)` : ""}
                      </span>
                    </div>
                    {!readiness.preAssessmentDone && (
                      <Link to="/PreAssessment" className="text-[11px] font-bold text-blue-600 hover:underline shrink-0">
                        Start →
                      </Link>
                    )}
                  </li>

                  <li className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <span className={`mt-0.5 font-bold ${readiness.readingCompleted ? "text-emerald-600" : "text-gray-400"}`}>
                        {readiness.readingCompleted ? "✓" : "○"}
                      </span>
                      <span className={readiness.readingCompleted ? "text-gray-800 font-medium" : "text-gray-600"}>
                        At least {readiness.requiredReadingDrills || 5} Paragraph Reading / Exercise sessions completed — {readiness.readingDrillCount}/{readiness.requiredReadingDrills || 5} done
                        {readiness.bestReadingScore > 0 ? `, best ${Math.round(readiness.bestReadingScore)}%` : ""}
                      </span>
                    </div>
                    {!readiness.readingCompleted && (
                      <Link to="/ParagraphReading" className="text-[11px] font-bold text-blue-600 hover:underline shrink-0">
                        Practice →
                      </Link>
                    )}
                  </li>
                </ul>

                <p className="text-[11px] text-gray-500 mt-3 leading-relaxed">
                  {initialReady
                    ? "Checklist complete! You have unlocked the Initial HR Interview Simulation."
                    : `Strict gatekeeping is active: complete your Pre-Assessment and ${readiness.requiredReadingDrills || 5} reading/exercise sessions to unlock.`}
                </p>
              </div>

              {/* When to take Final Interview */}
              <div className={`rounded-xl p-4 border ${finalUnlocked ? "bg-emerald-50/60 border-emerald-200" : "bg-slate-50 border-slate-200"}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-gray-900">
                    When to take Final Interview (Account Manager)
                  </span>
                  <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${finalUnlocked ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                    {finalUnlocked ? "Unlocked ✓" : "Locked"}
                  </span>
                </div>

                <ul className="space-y-2 text-xs">
                  <li className="flex items-start gap-2">
                    <span className={`mt-0.5 font-bold ${finalUnlocked ? "text-emerald-600" : "text-rose-500"}`}>
                      {finalUnlocked ? "✓" : "○"}
                    </span>
                    <span className={finalUnlocked ? "text-gray-800 font-medium" : "text-gray-600"}>
                      Initial HR Interview completed with a passing score (≥ 75%)
                      {readiness.initialInterviewAttempts > 0
                        ? ` — current best: ${Math.round(readiness.bestInitialScore)}%`
                        : " — not taken yet"}
                    </span>
                  </li>
                </ul>

                <p className="text-[11px] text-gray-500 mt-3 leading-relaxed">
                  {finalUnlocked
                    ? "Prerequisite passed! You have unlocked the Final Behavioral & Escalation Interview."
                    : "Strict gatekeeping is active: pass the Initial Interview (≥ 75%) first to unlock the Final Interview."}
                </p>
              </div>
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Initial Interview */}
            <div className={`bg-white rounded-2xl border shadow-sm p-8 transition-all flex flex-col justify-between ${
              initialReady ? "border-gray-200 hover:shadow-md" : "border-gray-200 bg-gray-50/70"
            }`}>
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                    initialReady ? "bg-blue-100 text-blue-600" : "bg-gray-200 text-gray-400"
                  }`}>
                    <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {initialReady ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      )}
                    </svg>
                  </div>
                  <span className={`text-[11px] font-bold px-3 py-1 rounded-full border ${
                    readiness.initialInterviewPassed
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : initialReady
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "bg-rose-50 text-rose-700 border-rose-200"
                  }`}>
                    {readiness.initialInterviewPassed
                      ? `Passed (${Math.round(readiness.bestInitialScore)}%)`
                      : initialReady
                        ? "Unlocked · Ready"
                        : "Locked (Complete Checklist)"}
                  </span>
                </div>
                <h3 className={`text-xl font-bold mb-2 ${initialReady ? "text-gray-800" : "text-gray-500"}`}>
                  Initial Interview Simulation
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed mb-6">
                  Essential HR screening questions designed to test self-introduction, communication confidence, flexibility for shifting schedules, and motivation for the BPO industry.
                </p>
                <div className="space-y-1.5 text-xs text-gray-500 mb-6">
                  <p>✓ 5 standard screening questions</p>
                  <p>✓ Real audio recording & transcription</p>
                  <p>✓ Passing score (≥ 75%) unlocks Final Interview</p>
                </div>
              </div>

              {initialReady ? (
                <Link to="/InitialInterviewRecording">
                  <button className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-md transition-all text-sm cursor-pointer">
                    {readiness.initialInterviewPassed ? "Retake Initial Interview (5 Questions)" : "Start Initial Interview (5 Questions)"}
                  </button>
                </Link>
              ) : (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800 font-medium">
                    Complete <strong>Pre-Assessment</strong> and at least{" "}
                    <strong>{readiness.requiredReadingDrills || 5} Reading / Exercise sessions</strong>{" "}
                    ({readiness.readingDrillCount}/{readiness.requiredReadingDrills || 5}) to unlock Initial Interview.
                  </div>
                  <button
                    type="button"
                    disabled
                    className="w-full py-3.5 bg-gray-200 text-gray-500 font-semibold rounded-xl text-sm cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <span>Initial Interview Locked</span>
                  </button>
                </div>
              )}
            </div>

            {/* Final Interview */}
            <div className={`bg-white rounded-2xl border shadow-sm p-8 transition-all flex flex-col justify-between ${
              finalUnlocked ? "border-gray-200 hover:shadow-md" : "border-gray-200 bg-gray-50/70"
            }`}>
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                    finalUnlocked ? "bg-purple-100 text-purple-600" : "bg-gray-200 text-gray-400"
                  }`}>
                    <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {finalUnlocked ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      )}
                    </svg>
                  </div>
                  <span className={`text-[11px] font-bold px-3 py-1 rounded-full border ${
                    readiness.finalInterviewPassed
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : finalUnlocked
                        ? "bg-purple-50 text-purple-700 border-purple-200"
                        : "bg-rose-50 text-rose-700 border-rose-200"
                  }`}>
                    {readiness.finalInterviewPassed
                      ? `Passed (${Math.round(readiness.bestFinalScore)}%)`
                      : finalUnlocked
                        ? "Unlocked · Ready"
                        : "Locked (Need ≥ 75% Initial)"}
                  </span>
                </div>
                <h3 className={`text-xl font-bold mb-2 ${finalUnlocked ? "text-gray-800" : "text-gray-500"}`}>
                  Final Interview Simulation
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed mb-6">
                  Operations & Account Manager situational questions focusing on handling irate callers, resolving customer conflicts, staying composed under pressure, and long-term commitment.
                </p>
                <div className="space-y-1.5 text-xs text-gray-500 mb-6">
                  <p>✓ 5 behavioral & escalation scenarios</p>
                  <p>✓ Empathy and problem-solving evaluation</p>
                  <p>✓ In-depth AI scorecard and feedback</p>
                </div>
              </div>

              {finalUnlocked ? (
                <Link to="/FinalInterviewRecording">
                  <button className="w-full py-3.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl shadow-md transition-all text-sm cursor-pointer">
                    Start Final Interview (5 Questions)
                  </button>
                </Link>
              ) : (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800 font-medium">
                    Pass the <strong>Initial Interview</strong> with at least <strong>75%</strong> to unlock Final Interview.
                  </div>
                  <button
                    type="button"
                    disabled
                    className="w-full py-3.5 bg-gray-200 text-gray-500 font-semibold rounded-xl text-sm cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <span>Final Interview Locked</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MockInterview;
