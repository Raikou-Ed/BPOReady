import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getUserActivity, getCurrentUser } from "../utils/userData";
import { getApplicantHistory } from "../api/adminApi";
import { getAssignedLevel, formatScore, saveAssessmentResult } from "../utils/assessmentScoring";
import { getUserPreAssessment, savePreAssessmentResult } from "../api/preAssessmentApi";
import { computeTrainingReadiness, extractActivityScore, mergeActivities } from "../utils/trainingReadiness";
import { VerticalBarChart } from "../components/PerformanceCharts";
import ApplicantSidebar from "../components/ApplicantSidebar";

const Dashboard = () => {
  const [user, setUser] = useState({ id: 19, name: "Applicant" });
  const [activities, setActivities] = useState([]);
  const [assignedLevel, setAssignedLevel] = useState(() => getAssignedLevel());

  useEffect(() => {
    const cur = getCurrentUser() || { id: 19, name: "Applicant" };
    setUser(cur);
    setAssignedLevel(getAssignedLevel());

    async function loadData() {
      const local = getUserActivity();
      try {
        const preData = await getUserPreAssessment(cur.id || 19);
        if (preData && preData.hasAssessment) {
          const placed = String(preData.placedLevel || 'easy').toLowerCase();
          const synced = {
            score: preData.score,
            placedLevel: placed,
          };
          setAssignedLevel(synced);
          saveAssessmentResult({ ...synced, isPreAssessment: true });
        } else {
          // Check local assessment before clearing
          const localAssigned = getAssignedLevel();
          if (localAssigned && Number(localAssigned.score) > 0) {
            setAssignedLevel(localAssigned);
            savePreAssessmentResult({
              applicant_id: cur.id || 19,
              score: Number(localAssigned.score),
              placed_level: localAssigned.placedLevel || 'easy',
              paragraph_id: 1,
            }).catch(e => console.warn("Background preassessment sync failed:", e));
          } else {
            setAssignedLevel(null);
          }
        }

        const remote = await getApplicantHistory(cur.id || 19);
        if (Array.isArray(remote) && remote.length > 0) {
          setActivities(mergeActivities(local, remote));
          return;
        }
      } catch (err) {
        console.warn("Using local activity cache:", err);
      }
      setActivities(mergeActivities(local, []));
    }

    loadData();
  }, []);

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const readiness = computeTrainingReadiness({ activities, assignedLevel, user });

  const roadmapSteps = [
    {
      num: 1,
      title: "Pre-Assessment",
      subtitle: readiness.preAssessmentDone
        ? `Level: ${(readiness.placedLevel || "easy").toUpperCase()}`
        : "Establish baseline level",
      done: readiness.preAssessmentDone,
      isCurrent: readiness.recommended.stepNumber === 1,
      path: "/PreAssessment",
    },
    {
      num: 2,
      title: "Reading & Drills",
      subtitle: readiness.readingCompleted
        ? `Best: ${Math.round(readiness.bestReadingScore)}% (${readiness.readingDrillCount} done)`
        : `${readiness.readingDrillCount}/${readiness.requiredReadingDrills || 5} sessions · Target ≥ 75%`,
      done: readiness.readingCompleted,
      isCurrent: readiness.recommended.stepNumber === 2,
      path: "/ParagraphReading",
    },
    {
      num: 3,
      title: "Mock Interviews",
      subtitle: readiness.mockStepDone
        ? `Initial ${Math.round(readiness.bestInitialScore)}% · Final ${Math.round(readiness.bestFinalScore)}%`
        : readiness.initialInterviewPassed
          ? "Initial ✓ → Final unlocked"
          : "Initial HR → Final Interview",
      done: readiness.mockStepDone,
      isCurrent: readiness.recommended.stepNumber === 3,
      path: "/MockInterview",
    },
    {
      num: 4,
      title: "Call Simulation",
      subtitle: readiness.callSimDone
        ? `${readiness.callSimCount} call(s) completed`
        : "Live customer QA roleplay",
      done: readiness.callSimDone,
      isCurrent: readiness.recommended.stepNumber === 4,
      path: "/call-simulation",
    },
    {
      num: 5,
      title: "Certification",
      subtitle: readiness.certified
        ? "Official BPO Certified"
        : "3-stage accreditation exam",
      done: readiness.certified,
      isCurrent: readiness.recommended.stepNumber === 5,
      path: "/apply-certification",
    },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50 font-poppins">
      <ApplicantSidebar activeItem="Dashboard" />

      {/* Main Content */}
      <div className="flex-1 ml-64 p-10">
        <div className="max-w-5xl mx-auto space-y-8">
          {isAdmin && (
            <div className="bg-indigo-900 text-white rounded-2xl p-4 px-6 flex items-center justify-between shadow-md">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🛡️</span>
                <div>
                  <p className="text-xs font-bold text-indigo-200 uppercase tracking-wider">
                    Administrative Account Detected ({user.role === 'super_admin' ? 'Super Admin' : 'Company Admin'})
                  </p>
                  <p className="text-xs text-white mt-0.5">
                    You are currently previewing the Applicant Dashboard. Access content management and metrics in the Admin Console.
                  </p>
                </div>
              </div>
              <Link
                to="/AdminDashboard"
                className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-xs rounded-xl shadow transition"
              >
                Go to Admin Console →
              </Link>
            </div>
          )}

          {/* Welcome Header */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-8 text-white shadow-lg">
            <span className="text-xs uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full font-semibold">
              {assignedLevel ? `✓ Pre-Assessment Completed • Level: ${(assignedLevel.placedLevel || 'easy').toUpperCase()} (${formatScore(assignedLevel.score)}/100)` : "BPO Readiness Platform"}
            </span>
            <h1 className="text-3xl font-extrabold mt-3">
              Welcome back, {user.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : (user.name || "Applicant")}!
            </h1>
            <p className="text-sm text-blue-100 mt-2 max-w-2xl leading-relaxed">
              Master the core verbal competencies required by top BPO recruiters: accent clarity, optimal conversational pacing, grammatical precision, and structured interview responses.
            </p>
            <div className="flex flex-wrap gap-4 mt-6">
              {assignedLevel ? (
                <Link
                  to={`/${(user.assigned_level || assignedLevel.placedLevel || 'easy').toLowerCase()}-level-paragraph-reading`}
                  className="px-5 py-2.5 bg-white text-blue-700 font-bold text-xs rounded-xl shadow hover:bg-blue-50 transition flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                  <span>Continue {(user.assigned_level || assignedLevel.placedLevel || 'Assigned').toUpperCase()} Reading Practice →</span>
                </Link>
              ) : (
                <Link
                  to="/PreAssessment"
                  className="px-5 py-2.5 bg-white text-blue-700 font-bold text-xs rounded-xl shadow hover:bg-blue-50 transition flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  <span>Start Pre-Assessment →</span>
                </Link>
              )}
              <Link
                to="/call-simulation"
                className="px-5 py-2.5 bg-blue-500/50 hover:bg-blue-500/70 border border-white/30 text-white font-bold text-xs rounded-xl transition flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                <span>Launch Call Simulator</span>
              </Link>
            </div>
          </div>

          {/* Training Roadmap & Recommended Next Step Banner */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
            {/* Recommended Next Step Highlight */}
            <div className="rounded-2xl bg-gradient-to-r from-indigo-50 via-blue-50 to-emerald-50 border border-blue-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-600 text-white">
                    Recommended Next Step · Step {readiness.recommended.stepNumber} of 5
                  </span>
                </div>
                <h2 className="text-base font-extrabold text-gray-900">
                  {readiness.recommended.title}
                </h2>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {readiness.recommended.message}
                </p>
              </div>
              <Link
                to={readiness.recommended.ctaPath}
                className="shrink-0 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition text-center"
              >
                {readiness.recommended.ctaLabel}
              </Link>
            </div>

            {/* 5-Step Progression Path */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Your BPO Readiness Training Roadmap
                </h3>
                <span className="text-[11px] font-semibold text-gray-500">
                  {[
                    readiness.preAssessmentDone,
                    readiness.readingCompleted,
                    readiness.mockStepDone,
                    readiness.callSimDone,
                    readiness.certified,
                  ].filter(Boolean).length}{" "}
                  of 5 milestones completed
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {roadmapSteps.map((step) => {
                  const cardStyle = step.done
                    ? "bg-emerald-50/70 border-emerald-200 hover:border-emerald-300"
                    : step.isCurrent
                      ? "bg-blue-50/80 border-blue-400 ring-2 ring-blue-100"
                      : "bg-gray-50 border-gray-200 hover:border-gray-300";

                  const badgeStyle = step.done
                    ? "bg-emerald-600 text-white"
                    : step.isCurrent
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200 text-gray-600";

                  return (
                    <Link
                      key={step.num}
                      to={step.path}
                      className={`p-3.5 rounded-xl border transition flex flex-col justify-between gap-2 ${cardStyle}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center ${badgeStyle}`}
                        >
                          {step.done ? "✓" : step.num}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            step.done
                              ? "bg-emerald-100 text-emerald-800"
                              : step.isCurrent
                                ? "bg-blue-100 text-blue-800"
                                : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {step.done ? "Done" : step.isCurrent ? "Next" : "Step " + step.num}
                        </span>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-900">
                          Step {step.num}: {step.title}
                        </p>
                        <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                          {step.subtitle}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Earned Achievement Badges */}
            <div className="pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Achievement Badges
                </h3>
                <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  {readiness.badges.filter((b) => b.earned).length} / {readiness.badges.length} Unlocked
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {readiness.badges.map((badge) => (
                  <div
                    key={badge.id}
                    title={badge.description}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs transition ${
                      badge.earned
                        ? "bg-amber-50/90 border-amber-200 text-gray-900 font-bold shadow-2xs"
                        : "bg-gray-50 border-gray-200 text-gray-400 font-medium opacity-70"
                    }`}
                  >
                    <span className={badge.earned ? "" : "grayscale"}>{badge.icon}</span>
                    <span>{badge.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Access Modules */}
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              <span>Training Modules</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Pre-Assessment Card */}
              <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center mb-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 100-6 3 3 0 000 6z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-sm text-gray-900 mb-1">Pre-Assessment</h3>
                  <p className="text-xs text-gray-500 leading-relaxed mb-4">
                    Initial speech evaluation to categorize your baseline proficiency into Easy, Medium, or Hard tiers.
                  </p>
                </div>
                {assignedLevel ? (
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg capitalize">
                      ✓ Completed ({assignedLevel.placedLevel})
                    </span>
                    <Link
                      to="/PreAssessment"
                      className="text-xs font-bold text-blue-600 hover:text-blue-700"
                    >
                      View Placement →
                    </Link>
                  </div>
                ) : (
                  <Link
                    to="/PreAssessment"
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    Take Assessment →
                  </Link>
                )}
              </div>

              {/* Mock Interview Card */}
              <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center mb-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-sm text-gray-900 mb-1">Mock Interview</h3>
                  <p className="text-xs text-gray-500 leading-relaxed mb-4">
                    Initial HR screening and situational Final Interview simulations with AI feedback.
                  </p>
                </div>
                <Link
                  to="/MockInterview"
                  className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1"
                >
                  Enter Interview Hub →
                </Link>
              </div>

              {/* Call Simulation Card */}
              <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-sm text-gray-900 mb-1">Call Simulator</h3>
                  <p className="text-xs text-gray-500 leading-relaxed mb-4">
                    Dynamic speech-to-speech customer phone calls with live audio playback and QA scorecards.
                  </p>
                </div>
                <Link
                  to="/call-simulation"
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                >
                  Start Call Studio →
                </Link>
              </div>
            </div>
          </div>

          {/* Recent Activity & Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Recent Activity Card */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h3 className="text-sm font-bold text-gray-900">Recent Activity</h3>
                </div>
                <Link to="/PracticeHistory" className="text-xs font-semibold text-blue-600 hover:underline">
                  View All
                </Link>
              </div>
              {activities.length > 0 ? (
                <div className="space-y-3">
                  {activities.slice(0, 4).map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                      <div>
                        <p className="text-xs font-semibold text-gray-800">{item.activity}</p>
                        <p className="text-[11px] text-gray-400 capitalize">{item.level || "Standard"}</p>
                      </div>
                      <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                        {item.result}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-400 text-xs">
                  No practice records logged yet. Start by taking your pre-assessment!
                </div>
              )}
            </div>

            {/* Performance Snapshot Card */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <h3 className="text-sm font-bold text-gray-900">Performance Snapshot</h3>
                </div>
                <p className="text-xs text-gray-500 mb-4">
                  {activities.length
                    ? `You have completed ${activities.length} practice session(s). Keep exercising daily to build confidence!`
                    : "Complete a mock interview or reading passage to generate your performance diagnostics."}
                </p>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-blue-50 p-3 rounded-xl text-center">
                    <p className="text-[10px] uppercase font-bold text-blue-600">Total Drills</p>
                    <p className="text-2xl font-extrabold text-blue-800 mt-1">{activities.length}</p>
                  </div>
                  <div className="bg-green-50 p-3 rounded-xl text-center">
                    <p className="text-[10px] uppercase font-bold text-green-600">Evaluation Engine</p>
                    <p className="text-xs font-bold text-green-800 mt-2">Speech AI Active</p>
                  </div>
                </div>

                <VerticalBarChart
                  title="Recent 7-Session Score Trend"
                  passingThreshold={75}
                  thresholdLabel="75% Target"
                  height={115}
                  emptyMessage="Complete a scored drill to display your recent bar chart."
                  data={activities
                    .map((a) => ({
                      score: extractActivityScore(a),
                      activity: a.activity || "Session",
                      date: a.date,
                    }))
                    .filter((item) => item.score > 0)
                    .slice(0, 7)
                    .reverse()
                    .map((item, idx) => ({
                      label: item.date
                        ? new Date(item.date).toLocaleDateString("en-US", { month: "numeric", day: "numeric" })
                        : `#${idx + 1}`,
                      value: item.score,
                      subLabel: item.activity.split(" ")[0],
                      barColor: item.score >= 75 ? "bg-emerald-500" : "bg-blue-500",
                      textColor: item.score >= 75 ? "text-emerald-700" : "text-blue-700",
                    }))}
                />
              </div>

              <Link
                to="/PerformanceSummary"
                className="mt-6 w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-xs rounded-xl text-center transition"
              >
                View Detailed Performance Summary →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;