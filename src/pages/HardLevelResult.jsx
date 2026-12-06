import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatScore, getAssignedLevel, getScoreTieredFeedback, sanitizeReadingResult, getActiveEvaluationCriteria, syncInstitutionalStandards } from "../utils/assessmentScoring";
import { getUserData } from "../utils/userData";
import ApplicantSidebar from "../components/ApplicantSidebar";
import { SuggestedExerciseBadge } from "../utils/exerciseRecommender";
import PillarFormulaTooltip from "../components/PillarFormulaTooltip";
import { ReadingCriteriaChart } from "../components/PerformanceCharts";
import { ReadingCelebration } from "../components/CelebrationModal";
import PostSessionActionCard from "../components/PostSessionActionCard";
import { getPreviousModuleAttempt } from "../utils/remediationHelper";

const HardLevelResult = () => {
  const location = useLocation();
  const rawResult = location.state?.result || getUserData('bpoReadyLastParagraphResult') || getAssignedLevel();
  const result = sanitizeReadingResult(rawResult, 'hard');
  const numScore = Number(result?.score ?? 0);
  const tiered = getScoreTieredFeedback(numScore);

  const [activeCriteria, setActiveCriteria] = useState(() => getActiveEvaluationCriteria());

  useEffect(() => {
    syncInstitutionalStandards(true).then(() => {
      setActiveCriteria(getActiveEvaluationCriteria());
    });
    const handleUpdate = () => setActiveCriteria(getActiveEvaluationCriteria());
    window.addEventListener('bpo-scoring-standards-updated', handleUpdate);
    return () => window.removeEventListener('bpo-scoring-standards-updated', handleUpdate);
  }, []);

  const accWeight = Number(activeCriteria.find(c => (c.name || '').toLowerCase().includes('accura'))?.weight ?? 50);
  const fluWeight = Number(activeCriteria.find(c => (c.name || '').toLowerCase().includes('fluenc'))?.weight ?? 50);
  const prevAttempt = getPreviousModuleAttempt({ matchKeywords: ['hard', 'paragraph'], currentScore: numScore });
  const prevChartValues = Array.isArray(prevAttempt?.criteria) && prevAttempt.criteria.length >= 2
    ? [Number(prevAttempt.criteria[0]?.value ?? 0), Number(prevAttempt.criteria[1]?.value ?? 0), prevAttempt.score]
    : null;

  return (
    <div className="flex min-h-screen bg-gray-50 font-poppins">
      <ApplicantSidebar activeItem="Paragraph Reading" />

      {/* Main Content */}
      <div className="flex-1 ml-64">
        {/* Header */}
        <div className="bg-white shadow-sm sticky top-0 z-50">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-800">Hard Level - Paragraph Reading</h1>
            <button className="text-gray-600 hover:text-gray-800">
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 18L18 6M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        {/* Page Content */}
        <div className="container mx-auto px-4 py-12">
          {/* Speech Analysis Result Card */}
          <div className="max-w-3xl mx-auto bg-white rounded-lg shadow-lg p-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-8">Speech Analysis Result</h2>

            {result?.aiEvaluated && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-6">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Speech Analysis Complete
              </div>
            )}

            {result ? (
              <>
                <div className="mb-8">
                  <h3 className="text-lg font-semibold text-gray-700 mb-4">Reading Result</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                      <span className="text-gray-600">Score:</span>
                      <div className="flex items-center gap-2">
                        <span className={`font-bold text-xl ${numScore >= 90 ? 'text-emerald-700' : numScore >= 76 ? 'text-blue-700' : numScore >= 50 ? 'text-amber-600' : 'text-rose-600'}`}>
                          {formatScore(result.score)}/100
                        </span>
                        {numScore >= 90 ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            C1/C2 Advanced
                          </span>
                        ) : numScore >= 76 ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            B2 Standard
                          </span>
                        ) : numScore >= 50 ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            Developing
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            Needs Improvement
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                      <span className="text-gray-600">Assigned level:</span>
                      <span className="font-semibold text-gray-800 capitalize">{result.placedLevel}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Level rule:</span>
                      <span className="font-semibold text-gray-800">1–75 Easy · 76–89 Medium · 90–100 Hard</span>
                    </div>
                  </div>
                </div>

                <div className="mb-8 rounded-lg border border-gray-200 bg-gray-50 relative">
                  <div className="grid grid-cols-4 border-b border-gray-200 bg-white rounded-t-lg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-600">
                    <span>Factor</span>
                    <span>Result</span>
                    <span>Weight</span>
                    <span>Contribution</span>
                  </div>
                  {result.criteria?.map((criterion, idx, arr) => {
                    const factorName = criterion.name === 'Pronunciation' ? 'Accuracy' : criterion.name;
                    const isAccuracy = factorName.toLowerCase().includes('accura') || idx === 0;
                    const weight = isAccuracy ? accWeight : fluWeight;
                    const value = criterion.value != null ? Number(criterion.value) : null;
                    const contribution = value != null
                      ? Number(((value * weight) / 100).toFixed(2))
                      : 0;
                    return (
                      <div
                        key={criterion.name || idx}
                        className={`grid grid-cols-4 border-t border-gray-200 px-4 py-3 text-sm text-gray-700 ${
                          idx === arr.length - 1 ? 'rounded-b-lg' : ''
                        }`}
                      >
                        <span className="flex items-center">
                          {factorName}
                          <PillarFormulaTooltip pillarName={factorName} />
                        </span>
                        <span className="font-medium">
                          {value == null ? 'Not measured' : `${value}/100`}
                          {criterion.detail ? <span className="text-xs text-gray-400 font-normal"> ({criterion.detail})</span> : null}
                        </span>
                        <span className="font-semibold text-gray-700">{weight}%</span>
                        <span className={`font-semibold ${numScore >= 76 ? 'text-emerald-700' : numScore >= 50 ? 'text-amber-600' : 'text-rose-600'}`}>
                          {contribution.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="mb-8 space-y-6">
                  <PostSessionActionCard
                    score={numScore}
                    targetScore={76}
                    targetLabel="CEFR B2 Benchmark"
                    criteria={result.criteria || []}
                    moduleType="reading"
                    audioBlob={location.state?.audioBlob}
                    sessionKey={result?.completedAt}
                    previousScore={prevAttempt?.score ?? null}
                    retryPath="/hard-level-paragraph-reading"
                    retryLabel="Retry Hard Level"
                  />
                  <ReadingCriteriaChart
                    criteria={result.criteria || []}
                    compositeScore={numScore}
                    accWeight={accWeight}
                    fluWeight={fluWeight}
                    passingThreshold={76}
                    previousValues={prevChartValues}
                  />
                </div>

                {/* Speech Evaluation Feedback */}
                <div className="bg-blue-50 border-l-4 border-blue-600 p-5 mb-6 rounded-r-xl shadow-xs">
                  <h4 className="text-sm font-bold text-blue-900 mb-1">Speech Coach Feedback</h4>
                  <p className="text-gray-800 text-sm leading-relaxed">
                    {result.feedbackText || tiered.feedbackText}
                  </p>
                </div>

                {/* Suggestions for Improvement - Call To Action Card */}
                <div className="mb-8 rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-orange-50/60 to-yellow-50 p-6 shadow-sm">
                  <h3 className="text-base font-extrabold text-amber-950 mb-1">
                    Suggestions for Improvement:
                  </h3>
                  <p className="text-xs text-amber-800/80 mb-4 font-medium">
                    Focus on these recommended action steps in your next practice session:
                  </p>

                  <div className="space-y-2.5">
                    {(Array.isArray(result.suggestions) && result.suggestions.length > 0
                      ? result.suggestions
                      : tiered.suggestions
                    ).map((suggestion, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 bg-white rounded-xl border border-amber-200 shadow-2xs hover:border-amber-400 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold text-xs flex items-center justify-center mt-0.5 shadow-2xs">
                            {idx + 1}
                          </span>
                          <p className="text-sm font-semibold text-gray-800 leading-relaxed flex-1">
                            {suggestion}
                          </p>
                        </div>
                        <SuggestedExerciseBadge tipText={suggestion} />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="mb-10">
                  <h3 className="text-lg font-semibold text-gray-700 mb-4">Speech Analysis Summary:</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                      <span className="text-gray-600">Filler Words:</span>
                      <span className="font-semibold text-gray-800">None detected</span>
                    </div>
                    <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                      <span className="text-gray-600">Total Words:</span>
                      <span className="font-semibold text-gray-800">156</span>
                    </div>
                    <div className="flex justify-between items-center pb-3 border-b border-gray-200">
                      <span className="text-gray-600">Confidence:</span>
                      <span className="font-semibold text-gray-800">Excellent</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Pacing:</span>
                      <span className="font-semibold text-gray-800">Perfect</span>
                    </div>
                  </div>
                </div>

                <hr className="my-8" />

                <div className="mb-8 rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-orange-50/60 to-yellow-50 p-6 shadow-sm">
                  <h3 className="text-base font-extrabold text-amber-950 mb-1">
                    Suggestions for Improvement:
                  </h3>
                  <p className="text-xs text-amber-800/80 mb-4 font-medium">
                    Focus on these recommended action steps in your next practice session:
                  </p>

                  <div className="space-y-2.5">
                    {[
                      "Experiment with varied intonation for more expressive delivery",
                      "Add strategic pauses for emphasis and audience comprehension",
                      "Consider vocal dynamics to maintain audience engagement",
                      "Practice public speaking to further enhance presentation skills"
                    ].map((suggestion, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 bg-white rounded-xl border border-amber-200 shadow-2xs hover:border-amber-400 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold text-xs flex items-center justify-center mt-0.5 shadow-2xs">
                            {idx + 1}
                          </span>
                          <p className="text-sm font-semibold text-gray-800 leading-relaxed flex-1">
                            {suggestion}
                          </p>
                        </div>
                        <SuggestedExerciseBadge tipText={suggestion} />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-purple-50 border-l-4 border-purple-500 p-4 mb-10">
                  <p className="text-gray-800">
                    Outstanding performance! You have demonstrated exceptional communication skills at the hard level. Your delivery is flawless with no filler words, perfect pacing, and excellent confidence. Your pronunciation is crystal clear, and your intonation effectively conveys the meaning of the text. You have successfully completed all levels and shown remarkable improvement. Congratulations on mastering paragraph reading at the highest difficulty level!
                  </p>
                </div>
              </>
            )}

            <div className="flex gap-4 justify-center">
              <Link to="/hard-level-paragraph-reading">
                <button className="px-8 py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-colors shadow-md">
                  Retry Hard Level
                </button>
              </Link>
              <Link to="/ParagraphReading">
                <button className="px-8 py-3 bg-purple-600 text-white font-semibold rounded-lg hover:bg-purple-700 transition-colors shadow-md">
                  Back to Paragraph Reading
                </button>
              </Link>
            </div>
          </div>
        </div>
      </div>
      <ReadingCelebration
        isFresh={Boolean(location.state?.result)}
        level="hard"
        score={numScore}
        previousScore={prevAttempt?.score ?? null}
        criteria={result?.criteria || []}
        audioBlob={location.state?.audioBlob}
        sessionKey={result?.completedAt}
      />
    </div>
  );
};

export default HardLevelResult;
