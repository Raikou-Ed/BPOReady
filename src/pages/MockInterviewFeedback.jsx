import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ApplicantSidebar from "../components/ApplicantSidebar";
import { SuggestedExerciseBadge } from "../utils/exerciseRecommender";
import PillarFormulaTooltip from "../components/PillarFormulaTooltip";
import { VerticalBarChart } from "../components/PerformanceCharts";
import CelebrationModal from "../components/CelebrationModal";
import { diagnoseWeakestPillar } from "../utils/remediationHelper";
import { getActiveMockInterviewCriteria } from "../utils/assessmentScoring";

const MockInterviewFeedback = () => {
  const location = useLocation();
  const state = location.state || {};
  const interviewType = state.interviewType || "Mock Interview";
  const result = state.result || {};
  const feedback = result.feedback || {};
  const stats = result.stats || {};
  const answers = state.answers || [];
  const [showCelebration, setShowCelebration] = useState(Boolean(state.result));

  const overallScore = Number(result.overall_score ?? feedback.clarity_score ?? 0);
  const fillerCount = Number(feedback.filler_word_count ?? stats.filler_count ?? 0);
  const fillerWords = feedback.filler_words || {};
  const clarity = Number(feedback.clarity_score ?? 0);
  const confidence = Number(feedback.confidence_score ?? 0);
  const pacing = Number(feedback.pacing_score ?? 0);
  const grammar = Number(feedback.grammar_score ?? 0);
  const answerQuality = Number(feedback.answer_quality_score ?? 0);

  // CEFR Table 3 5-Dimension Competencies (Balanced 20% each)
  const accuracy = Number(feedback.accuracy_score ?? clarity ?? 0);
  const fluency = Number(feedback.fluency_score ?? pacing ?? 0);
  const range = Number(feedback.range_score ?? Math.max(10, 100 - (fillerCount * 8)));
  const interaction = Number(feedback.interaction_score ?? confidence ?? 0);
  const coherence = Number(feedback.coherence_score ?? answerQuality ?? 0);

  const feedbackText = feedback.feedback_text ||
    (overallScore < 50
      ? "The responses provided in this mock interview were very brief, hesitant, or lacked sufficient substance. Multiple disfluencies or incomplete answers were detected. Practice delivering structured answers before retrying."
      : "Thank you for completing the mock interview session. Overall, you expressed your ideas clearly, maintained good responsiveness, and addressed the situational demands well.");

  const rawSuggestions = feedback.suggestions ||
    (overallScore < 50
      ? "• Provide complete explanations instead of single-phrase answers.\n• Use the STAR method to structure behavioral answers.\n• Pause silently for 2 seconds to formulate your thoughts instead of using filler sounds."
      : "• Practice pausing silently instead of using hesitation sounds like 'um' or 'ah'.\n• Structure behavioral answers with the STAR framework.\n• Keep your speaking pace steady around 130 words per minute.");

  const suggestionsList = typeof rawSuggestions === "string"
    ? rawSuggestions.split("\n").filter(s => s.trim().length > 0).map(s => s.replace(/^[•\-\*]\s*/, ""))
    : ["Reduce filler words by pausing", "Maintain even speaking tempo", "Structure answers clearly"];

  // Helper helpers for metric badges
  const getMetricTier = (val) => {
    if (val >= 75) return { color: "text-emerald-600 bg-emerald-50 border-emerald-200", label: "Proficient" };
    if (val >= 50) return { color: "text-amber-600 bg-amber-50 border-amber-200", label: "Developing" };
    return { color: "text-rose-600 bg-rose-50 border-rose-200", label: "Needs Work" };
  };

  const getFillerTier = (count) => {
    if (overallScore === 0) return { color: "text-gray-500 bg-gray-100 border-gray-200", label: "No Speech" };
    if (count === 0) return { color: "text-emerald-600 bg-emerald-50 border-emerald-200", label: "Zero Fillers" };
    if (count <= 3) return { color: "text-blue-600 bg-blue-50 border-blue-200", label: "Controlled" };
    if (count <= 6) return { color: "text-amber-600 bg-amber-50 border-amber-200", label: "Frequent" };
    return { color: "text-rose-600 bg-rose-50 border-rose-200", label: "Excessive" };
  };

  const clarityTier = overallScore === 0 ? { color: "text-gray-400", label: "Silent / Inaudible" } : (clarity >= 75 ? { color: "text-emerald-600", label: "Articulate" } : (clarity >= 50 ? { color: "text-amber-600", label: "Fair Clarity" } : { color: "text-rose-600", label: "Needs Clarity" }));
  const confidenceTier = overallScore === 0 ? { color: "text-gray-400", label: "Silent / Inaudible" } : (confidence >= 75 ? { color: "text-blue-600", label: "Composed" } : (confidence >= 50 ? { color: "text-amber-600", label: "Hesitant" } : { color: "text-rose-600", label: "Low Confidence" }));
  const pacingTier = overallScore === 0 ? { color: "text-gray-400", label: "No Tempo" } : (pacing >= 75 ? { color: "text-purple-600", label: "Steady" } : (pacing >= 50 ? { color: "text-amber-600", label: "Uneven Pace" } : { color: "text-rose-600", label: "Erratic Pace" }));
  const qualityTier = overallScore === 0 ? { color: "text-gray-400", label: "No Answer Given" } : (answerQuality >= 75 ? { color: "text-indigo-600", label: "BPO Aligned" } : (answerQuality >= 50 ? { color: "text-amber-600", label: "Basic Answers" } : { color: "text-rose-600", label: "Needs Substance" }));
  const fillerTier = getFillerTier(fillerCount);

  const readinessTier = overallScore >= 75
    ? { box: "bg-emerald-50 border-emerald-200", text: "text-emerald-700", label: "BPO Benchmark Met" }
    : (overallScore >= 50
      ? { box: "bg-amber-50 border-amber-200", text: "text-amber-700", label: "Developmental Needed" }
      : (overallScore === 0
        ? { box: "bg-rose-50 border-rose-200", text: "text-rose-700", label: "No Speech Detected" }
        : { box: "bg-rose-50 border-rose-200", text: "text-rose-700", label: "Remedial Coaching Required" }));

  return (
    <div className="flex min-h-screen bg-gray-50 font-poppins">
      <ApplicantSidebar activeItem="Mock Interview" />

      {/* Main Content */}
      <div className="flex-1 ml-64 p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              {result.aiEvaluated !== false && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Interview Evaluation Complete
                </div>
              )}
              <div>
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">Evaluation Scorecard</span>
                <h1 className="text-2xl font-bold text-gray-800 mt-1">{interviewType} Feedback</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Automated speech and response evaluation across recorded interview questions.
                </p>
              </div>
            </div>

            <div className={`flex items-center gap-4 px-6 py-4 rounded-2xl border flex-shrink-0 ${readinessTier.box} relative`}>
              <div className="text-center">
                <div className="flex items-center justify-center gap-1">
                  <p className="text-xs font-semibold uppercase tracking-wider">{readinessTier.label}</p>
                  <PillarFormulaTooltip pillarName="MockInterview" align="right" placement="bottom" />
                </div>
                <p className={`text-4xl font-extrabold ${readinessTier.text}`}>{Math.round(overallScore)}<span className="text-lg font-medium text-gray-400">/100</span></p>
              </div>
            </div>
          </div>

          {/* Dynamic Mock Interview Evaluation Criteria Grid */}
          {(() => {
            const activeInterviewCriteria = getActiveMockInterviewCriteria();
            const metricMap = {
              accuracy: { score: accuracy, tier: clarityTier, defaultLabel: "Clarity & Grammar" },
              pronunciation: { score: accuracy, tier: clarityTier, defaultLabel: "Clarity & Grammar" },
              fluency: { score: fluency, tier: pacingTier, defaultLabel: "120–150 WPM Tempo" },
              range: { score: range, tier: fillerTier, defaultLabel: "Crutch Suppression" },
              interaction: { score: interaction, tier: confidenceTier, defaultLabel: "Composure & Tone" },
              coherence: { score: coherence, tier: qualityTier, defaultLabel: "STAR Method Flow" },
            };

            return (
              <div className="space-y-4">
              <div
                className={`grid gap-3 ${
                  activeInterviewCriteria.length === 5
                    ? "grid-cols-2 md:grid-cols-5"
                    : activeInterviewCriteria.length === 4
                    ? "grid-cols-2 md:grid-cols-4"
                    : activeInterviewCriteria.length === 3
                    ? "grid-cols-1 md:grid-cols-3"
                    : "grid-cols-2"
                }`}
              >
                {activeInterviewCriteria.map((c, idx) => {
                  const key = (c.name || "").toLowerCase().replace(/[^a-z]/g, "");
                  const item = metricMap[key] || {
                    score: Math.round(overallScore),
                    tier: getMetricTier(overallScore),
                    defaultLabel: c.detail ? c.detail.slice(0, 25) : "Competency Focus",
                  };
                  return (
                    <div
                      key={c.name || idx}
                      className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm text-center"
                    >
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <p className="text-xs text-gray-500 font-semibold">{c.name}</p>
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                          {c.weight}%
                        </span>
                      </div>
                      <p className="text-2xl font-bold text-gray-800">{Math.round(item.score)}%</p>
                      <span className={`text-[11px] font-semibold ${item.tier.color}`}>{item.tier.label}</span>
                      <p className="text-[10px] text-gray-400 mt-0.5 truncate">{c.detail ? c.detail.slice(0, 25) : item.defaultLabel}</p>
                    </div>
                  );
                })}
              </div>

              <VerticalBarChart
                title="Interview Criteria Breakdown Chart"
                subtitle="Spoken interview pillars vs 75% BPO passing benchmark"
                passingThreshold={75}
                thresholdLabel="Passing Std"
                height={165}
                data={activeInterviewCriteria.map((c) => {
                  const key = (c.name || "").toLowerCase().replace(/[^a-z]/g, "");
                  const item = metricMap[key] || { score: Math.round(overallScore) };
                  return {
                    label: c.name,
                    value: Math.round(item.score),
                    subLabel: `Weight: ${c.weight}%`,
                  };
                })}
              />
              </div>
            );
          })()}

          {/* Filler Word Breakdown & AI Commentary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border-2 border-blue-200 bg-gradient-to-br from-blue-50/80 via-indigo-50/40 to-slate-50 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center font-bold text-sm">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-blue-950">
                      AI Interview Coaching Summary
                    </h3>
                    <p className="text-xs text-blue-800/70 font-medium">Evaluation based on professional BPO communication benchmarks</p>
                  </div>
                </div>
                <p className="text-sm text-gray-700 leading-relaxed mb-4">{feedbackText}</p>
              </div>

              {Object.keys(fillerWords).length > 0 && (
                <div className="pt-3 border-t border-blue-100/90 mt-2">
                  <p className="text-xs font-semibold text-blue-900 mb-2">Detected Hesitations:</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(fillerWords).map(([word, count]) => (
                      <span key={word} className="px-2.5 py-1 bg-white border border-blue-200 text-blue-700 text-xs rounded-full font-medium shadow-2xs">
                        "{word}" ({count}x)
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-orange-50/70 to-yellow-50 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="mb-3">
                  <h3 className="text-base font-extrabold text-amber-950 mb-1">
                    Targeted Improvement Tips
                  </h3>
                  <p className="text-xs text-amber-800/80 font-medium">
                    Focus on these recommended action steps in your next practice session:
                  </p>
                </div>

                <div className="space-y-2.5">
                  {suggestionsList.map((tip, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-white rounded-xl border border-amber-200 shadow-2xs hover:border-amber-400 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold text-xs flex items-center justify-center mt-0.5 shadow-2xs">
                          {idx + 1}
                        </span>
                        <p className="text-sm font-semibold text-gray-800 leading-relaxed flex-1">
                          {tip}
                        </p>
                      </div>
                      <SuggestedExerciseBadge tipText={tip} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Answer Review Section */}
          {answers.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <h3 className="text-base font-bold text-gray-800 mb-4">Question & Response Transcripts</h3>
              <div className="space-y-4">
                {answers.map((item, idx) => (
                  <div key={idx} className="p-4 bg-gray-50 rounded-lg border border-gray-200 text-sm">
                    <p className="font-semibold text-gray-800 mb-1">Q{idx + 1}: {item.question_text}</p>
                    <p className="text-gray-600 italic">"{item.answer_text}"</p>
                    <span className="text-xs text-gray-400 mt-2 block">Duration: {item.duration_seconds}s</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 pt-4">
            <Link to="/MockInterview" className="flex-1">
              <button className="w-full py-3.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 shadow-md transition-all">
                Practice Another Mock Interview
              </button>
            </Link>
            <Link to="/communication-exercises" className="flex-1">
              <button className="w-full py-3.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-all">
                Go to Recommended Exercises →
              </button>
            </Link>
          </div>
        </div>
      </div>
      {(() => {
        const isInitial = interviewType.toLowerCase().includes("initial");
        const passed = overallScore >= 75;
        const targetScore = 75;
        const gap = Math.max(1, Math.ceil(targetScore - overallScore));
        const remediation = !passed
          ? diagnoseWeakestPillar({
              score: overallScore,
              criteria: [
                { name: "Accuracy", value: accuracy },
                { name: "Fluency", value: fluency },
                { name: "Range", value: range },
                { name: "Interaction", value: interaction },
                { name: "Coherence", value: coherence },
              ],
            })
          : null;
        return (
          <CelebrationModal
            isOpen={showCelebration}
            onClose={() => setShowCelebration(false)}
            title={
              passed
                ? isInitial
                  ? "Congratulations! Final Interview Unlocked!"
                  : "Congratulations! Final Interview Passed!"
                : remediation?.isZeroScore
                  ? "Check Your Microphone"
                  : isInitial
                    ? "Almost There! Final Interview Still Locked"
                    : "Coaching Focus Needed"
            }
            subtitle={
              passed
                ? isInitial
                  ? `Awesome job scoring ${Math.round(overallScore)}/100 in Initial HR Screening! You have unlocked the Final Behavioral Interview.`
                  : `Impressive ${Math.round(overallScore)}/100 on the Final Interview! You're ready for live Call Simulations.`
                : remediation?.isZeroScore
                  ? "No audible interview speech was detected on this attempt."
                  : isInitial
                    ? `You scored ${Math.round(overallScore)}/100 — just ${gap} point${gap === 1 ? "" : "s"} away from 75% to unlock the Final Interview.`
                    : `You scored ${Math.round(overallScore)}/100 — ${gap} point${gap === 1 ? "" : "s"} below the 75% passing benchmark.`
            }
            score={overallScore}
            targetScore={!passed ? targetScore : null}
            passed={passed}
            remediation={remediation}
            badge={
              passed
                ? isInitial
                  ? { icon: "💼", name: "HR Ready", description: "Passed Initial HR Interview (≥ 75%)." }
                  : { icon: "⚡", name: "Escalation Pro", description: "Passed Final Behavioral Interview (≥ 75%)." }
                : null
            }
            milestoneText={
              passed && isInitial
                ? "🔓 Gatekeeping Unlocked: You can now access the Final Interview Simulation!"
                : null
            }
            primaryAction={
              passed
                ? isInitial
                  ? { label: "Start Final Interview Now →", to: "/FinalInterviewRecording" }
                  : { label: "Advance to Call Simulation →", to: "/call-simulation" }
                : remediation?.action || {
                    label: isInitial ? "Retake Initial Interview →" : "Retake Final Interview →",
                    to: isInitial ? "/InitialInterviewRecording" : "/FinalInterviewRecording",
                  }
            }
            retryAction={
              !passed
                ? {
                    label: isInitial ? "Retake Initial Interview" : "Retake Final Interview",
                    to: isInitial ? "/InitialInterviewRecording" : "/FinalInterviewRecording",
                  }
                : null
            }
          />
        );
      })()}
    </div>
  );
};

export default MockInterviewFeedback;