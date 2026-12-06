import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AudioRecorder from '../components/AudioRecorder';
import preAssessment from '../data/preAssessment.json';
import {
  calculateAssessmentScore,
  clearAssessmentResult,
  saveAssessmentResult,
  getAssignedLevel,
  generatePreAssessmentCriteria,
  getActiveEvaluationCriteria,
  formatScore,
  hasMeaningfulSpeech,
  syncInstitutionalStandards,
} from '../utils/assessmentScoring';
import { submitPreAssessmentAudio, getUserPreAssessment, savePreAssessmentResult } from '../api/preAssessmentApi';
import { addUserActivity, getCurrentUser } from '../utils/userData';
import PillarFormulaTooltip from '../components/PillarFormulaTooltip';
import { ReadingCriteriaChart } from '../components/PerformanceCharts';
import CelebrationModal from '../components/CelebrationModal';
import PostSessionActionCard from '../components/PostSessionActionCard';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const levelLabels = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const scoreCriteria = new Set(['pronunciation', 'fluency', 'accuracy', 'speakingPace']);
const visibleCriteria = new Set(['pronunciation', 'fluency', 'accuracy']);

export default function PreAssessment() {
  const navigate = useNavigate();

  const [activeReadingCrit, setActiveReadingCrit] = useState(() => getActiveEvaluationCriteria());

  // Sync live institutional weights from backend on mount
  useEffect(() => {
    syncInstitutionalStandards(true).then(() => {
      setActiveReadingCrit(getActiveEvaluationCriteria());
    });
    const handleUpdate = () => setActiveReadingCrit(getActiveEvaluationCriteria());
    window.addEventListener('bpo-scoring-standards-updated', handleUpdate);
    return () => window.removeEventListener('bpo-scoring-standards-updated', handleUpdate);
  }, []);

  const accuracyWeight = Number(activeReadingCrit.find(c => c.name.toLowerCase().includes('accura'))?.weight ?? 50);
  const fluencyWeight = Number(activeReadingCrit.find(c => c.name.toLowerCase().includes('fluenc'))?.weight ?? 50);

  const existingAssessment = getAssignedLevel();
  const [result, setResult] = useState(
    existingAssessment && Number(existingAssessment.score) > 0 ? existingAssessment : null
  );
  const [isRetaking, setIsRetaking] = useState(false);
  const [recording, setRecording] = useState(null);
  const [error, setError] = useState('');
  const [showCelebration, setShowCelebration] = useState(false);

  const [activePassage, setActivePassage] = useState(() => {
    try {
      const custom = localStorage.getItem("bpo_preassessment_custom");
      if (custom) {
        const parsed = JSON.parse(custom);
        if (parsed?.content) {
          return {
            ...preAssessment,
            id: parsed.id || preAssessment.id,
            title: parsed.title || preAssessment.title,
            content: parsed.content,
          };
        }
      }
    } catch {}
    return preAssessment;
  });

  const wordCount = useMemo(() => activePassage.content.trim().split(/\s+/).length, [activePassage]);

  useEffect(() => {
    fetch(`${API_BASE}/api/paragraphs`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data)) {
          const preInDb = data.find((p) => p.difficulty?.toLowerCase() === "pre-assessment");
          if (preInDb && preInDb.content) {
            const updated = {
              ...preAssessment,
              id: preInDb.id,
              title: preInDb.title || preAssessment.title,
              content: preInDb.content,
            };
            setActivePassage(updated);
            localStorage.setItem(
              "bpo_preassessment_custom",
              JSON.stringify({
                id: preInDb.id,
                title: preInDb.title,
                content: preInDb.content,
              })
            );
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const cur = getCurrentUser();
    if (cur?.id) {
      getUserPreAssessment(cur.id).then(async data => {
        if (data && data.hasAssessment) {
          const scoreNum = Number(data.score ?? 0);
          if (scoreNum > 0) {
            const placed = String(data.placedLevel || 'easy').toLowerCase();
            const wpm = placed === 'hard' ? 145 : (placed === 'medium' ? 135 : 115);
            const synced = {
              score: scoreNum,
              placedLevel: placed,
              wordsPerMinute: wpm,
              criteria: generatePreAssessmentCriteria(scoreNum, placed, wpm),
              completedAt: data.taken_at,
              isPreAssessment: true,
            };
            setResult(synced);
            saveAssessmentResult(synced);
          }
        } else {
          const localAssigned = getAssignedLevel();
          if (localAssigned && Number(localAssigned.score) > 0) {
            setResult(localAssigned);
            savePreAssessmentResult({
              applicant_id: cur.id,
              score: Number(localAssigned.score),
              placed_level: localAssigned.placedLevel || 'easy',
              paragraph_id: 1,
            }).catch(() => { });
          } else {
            setResult(null);
          }
        }
      });
    }
  }, []);

  const handleRecording = (blob, durationSeconds, transcript, audioMetrics) => {
    setRecording({ blob, durationSeconds, transcript, audioMetrics });
    setError('');
  };

  const submitAssessment = async () => {
    if (!recording) {
      setError('Record your reading before submitting the assessment.');
      return;
    }

    const transcript = (recording.transcript || '').trim();
    const hasSpeech = hasMeaningfulSpeech({
      transcript,
      audioMetrics: recording.audioMetrics,
      durationSeconds: recording.durationSeconds,
    });

    if (!hasSpeech) {
      setError('No meaningful speech was detected (Score: 0). Silence or background noise cannot be scored.');
      setResult({
        score: 0,
        placedLevel: 'easy',
        isZeroScore: true,
      });
      return;
    }

    try {
      const apiResult = await submitPreAssessmentAudio({
        audio: recording.blob,
        expectedText: activePassage.content,
        durationSeconds: recording.durationSeconds,
        transcript: recording.transcript,
      });

      const localScore = calculateAssessmentScore({
        durationSeconds: recording.durationSeconds,
        wordCount,
        transcript: recording.transcript,
        expectedText: activePassage.content,
        audioMetrics: recording.audioMetrics,
      });

      const score = apiResult.fallback || !apiResult.criteria
        ? localScore
        : {
          score: Number(Object.entries(apiResult.criteria || {})
            .filter(([name]) => scoreCriteria.has(name))
            .reduce((total, [name, value]) => {
              const localMetricMap = {
                pronunciation: localScore.metrics.pronunciation,
                accuracy: localScore.metrics.accuracy,
                fluency: localScore.metrics.fluency,
                speakingPace: localScore.metrics.fluency,
              };
              const metricValue = value?.score ?? localMetricMap[name] ?? 0;
              const weight = (name === 'accuracy' || name === 'pronunciation') ? accuracyWeight : fluencyWeight;
              return total + ((Number(metricValue) * weight) / 100);
            }, 0).toFixed(2)),
          placedLevel: apiResult.placedLevel || localScore.placedLevel,
          wordsPerMinute: localScore.wordsPerMinute,
          metrics: {
            ...localScore.metrics,
            pronunciation: apiResult.criteria?.pronunciation?.score ?? localScore.metrics.pronunciation,
            accuracy: apiResult.criteria?.pronunciation?.score ?? localScore.metrics.accuracy,
            fluency: apiResult.criteria?.fluency?.score ?? localScore.metrics.fluency,
          },
          criteria: Object.entries(apiResult.criteria || {})
            .filter(([name]) => visibleCriteria.has(name))
            .map(([name, value]) => {
              const localMetricMap = {
                pronunciation: localScore.metrics.pronunciation,
                accuracy: localScore.metrics.accuracy,
                fluency: localScore.metrics.fluency,
              };
              const nameLabelMap = {
                accuracy: 'Accuracy',
                fluency: 'Fluency',
                pronunciation: 'Accuracy',
              };
              const pillarLabelMap = {
                accuracy: 'Acoustic Enunciation & Phonetic Clarity',
                fluency: 'Rhythm, Cadence & Pause Smoothness',
                pronunciation: 'Acoustic Enunciation & Phonetic Clarity',
              };
              const detailMap = {
                accuracy: 'Vowel & consonant articulation clarity',
                fluency: `${Math.round(localScore.wordsPerMinute)} WPM • Target: 115–145 WPM cadence`,
                pronunciation: 'Vowel & consonant articulation clarity',
              };
              const resolvedScore = value?.score ?? localMetricMap[name] ?? null;
              const resolvedWeight = (name === 'accuracy' || name === 'pronunciation') ? accuracyWeight : fluencyWeight;
              return {
                name: nameLabelMap[name] || name,
                pillar: pillarLabelMap[name] || nameLabelMap[name] || name,
                value: resolvedScore,
                weight: resolvedWeight,
                contribution: resolvedScore == null ? 0 : Number(((Number(resolvedScore) * resolvedWeight) / 100).toFixed(2)),
                detail: resolvedScore == null ? 'Not measured' : (detailMap[name] || ''),
              };
            }),
        };

      const finalScoreNum = Number(score.score || 0);

      // If score is 0, do not save to database as final result!
      if (finalScoreNum <= 0) {
        setError('No meaningful speech detected (Score: 0). Please speak aloud clearly to receive an official placement.');
        setResult({
          score: 0,
          placedLevel: 'easy',
          isZeroScore: true,
        });
        return;
      }

      // Valid score > 0: officially save to database and lock!
      const assessmentResult = {
        ...score,
        isPreAssessment: true,
        assessmentId: activePassage.id || preAssessment.id,
        completedAt: new Date().toISOString(),
      };
      saveAssessmentResult(assessmentResult);
      const curUser = getCurrentUser();
      if (curUser?.id) {
        await savePreAssessmentResult({
          applicant_id: Number(curUser.id),
          score: Number(assessmentResult.score),
          placed_level: assessmentResult.placedLevel,
          paragraph_id: activePassage.id || 1,
        });
      }
      addUserActivity({
        id: `pa_${Date.now()}`,
        activity: 'Pre-Assessment',
        level: `${assessmentResult.placedLevel ? assessmentResult.placedLevel.charAt(0).toUpperCase() + assessmentResult.placedLevel.slice(1) : 'Easy'} Level`,
        result: `${assessmentResult.score}/100`,
        score: assessmentResult.score,
        type: 'pre_assessment',
        criteria: assessmentResult.criteria,
        feedbackText: assessmentResult.feedbackText,
        suggestions: assessmentResult.suggestions,
        wordsPerMinute: assessmentResult.wordsPerMinute,
        passageTitle: activePassage?.title || 'Diagnostic Assessment',
        date: assessmentResult.completedAt || new Date().toISOString(),
      });
      setResult(assessmentResult);
      setIsRetaking(false);
      setError('');
      setShowCelebration(Number(assessmentResult.score) > 0);
    } catch (err) {
      const fallbackScore = calculateAssessmentScore({
        durationSeconds: recording.durationSeconds,
        wordCount,
        transcript: recording.transcript,
        expectedText: activePassage.content,
        audioMetrics: recording.audioMetrics,
      });

      const fallbackNum = Number(fallbackScore.score || 0);
      if (fallbackNum <= 0) {
        setError('No meaningful speech detected (Score: 0). Please speak aloud clearly to receive an official placement.');
        setResult({
          score: 0,
          placedLevel: 'easy',
          isZeroScore: true,
        });
        return;
      }

      const assessmentResult = {
        ...fallbackScore,
        isPreAssessment: true,
        assessmentId: activePassage.id || preAssessment.id,
        completedAt: new Date().toISOString(),
      };
      saveAssessmentResult(assessmentResult);
      const curUser = getCurrentUser();
      if (curUser?.id) {
        await savePreAssessmentResult({
          applicant_id: Number(curUser.id),
          score: Number(assessmentResult.score),
          placed_level: assessmentResult.placedLevel,
          paragraph_id: activePassage.id || 1,
        });
      }
      addUserActivity({
        id: `pa_${Date.now()}`,
        activity: 'Pre-Assessment',
        level: `${assessmentResult.placedLevel ? assessmentResult.placedLevel.charAt(0).toUpperCase() + assessmentResult.placedLevel.slice(1) : 'Easy'} Level`,
        result: `${assessmentResult.score}/100`,
        score: assessmentResult.score,
        type: 'pre_assessment',
        criteria: assessmentResult.criteria,
        feedbackText: assessmentResult.feedbackText,
        suggestions: assessmentResult.suggestions,
        wordsPerMinute: assessmentResult.wordsPerMinute,
        passageTitle: activePassage?.title || 'Diagnostic Assessment',
        date: assessmentResult.completedAt || new Date().toISOString(),
      });
      setResult(assessmentResult);
      setIsRetaking(false);
      setError('');
      setShowCelebration(Number(assessmentResult.score) > 0);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 font-poppins">
      <header className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/Dashboard" className="flex items-center gap-2.5 group">
            <img
              src="/logo-icon.png"
              alt="BPOReady Logo"
              className="w-8 h-8 object-contain drop-shadow-sm group-hover:scale-105 transition-transform"
            />
            <span className="font-extrabold text-gray-900 text-lg tracking-tight">
              BPO<span className="text-blue-600">Ready</span>
            </span>
          </Link>
          <Link to="/Dashboard" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
            ← Back to Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-10">
        {/* If user already has a completed Pre-Assessment and is NOT retaking */}
        {result && !isRetaking ? (
          Number(result.score) > 0 ? (
            /* Valid Result: PERMANENTLY LOCKED — NO RETAKE ALLOWED */
            <div className="space-y-6">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm">
                <div className="flex items-center justify-between pb-4 border-b border-emerald-200">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-lg">
                      ✓
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Diagnostic Placement Finalized &amp; Locked
                      </span>
                      <h1 className="text-xl font-bold text-gray-900 mt-0.5">
                        Your Assigned Level: {levelLabels[result.placedLevel] || result.placedLevel}
                      </h1>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] uppercase font-bold text-gray-400">Composite Score</span>
                    <p className="text-3xl font-extrabold text-emerald-700">
                      {formatScore(
                        Array.isArray(result.criteria) && result.criteria.length === 2
                          ? Number(
                              result.criteria.reduce((sum, c, idx) => {
                                const fName = c.name === 'Pronunciation' ? 'Accuracy' : (c.name || '');
                                const isAcc = fName.toLowerCase().includes('accura') || idx === 0;
                                const w = isAcc ? accuracyWeight : fluencyWeight;
                                const v = c.value != null ? Number(c.value) : 0;
                                return sum + (v * w) / 100;
                              }, 0).toFixed(2)
                            )
                          : result.score
                      )}/100
                    </p>
                  </div>
                </div>

                <div className="mt-4 text-xs text-gray-700 leading-relaxed">
                  You have completed your diagnostic pre-assessment. Based on your acoustic clarity, speech pacing ({result.wordsPerMinute || 135} WPM), and pronunciation accuracy, your baseline is officially locked into the <strong>{levelLabels[result.placedLevel] || result.placedLevel} Level</strong> paragraph reading track.
                </div>

                {/* Rubric Factor Breakdown */}
                {Array.isArray(result.criteria) && result.criteria.length > 0 && (
                  <>
                  <div className="mt-5 rounded-xl border border-emerald-200 bg-white shadow-sm relative">
                    <div className="grid grid-cols-4 border-b border-gray-200 bg-gray-50 rounded-t-xl px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-gray-600">
                      <span>Evaluation Factor</span>
                      <span>Result</span>
                      <span>Weight</span>
                      <span>Contribution</span>
                    </div>
                    {result.criteria?.map((criterion, idx, arr) => {
                      const factorName = criterion.name === 'Pronunciation' ? 'Accuracy' : criterion.name;
                      const isAccuracy = factorName.toLowerCase().includes('accura') || idx === 0;
                      const weight = isAccuracy ? accuracyWeight : fluencyWeight;
                      const value = criterion.value != null ? Number(criterion.value) : null;
                      const contribution = value != null
                        ? Number(((value * weight) / 100).toFixed(2))
                        : 0;
                      return (
                        <div
                          key={criterion.name || idx}
                          className={`grid grid-cols-4 border-t border-gray-100 px-4 py-3 text-xs text-gray-700 hover:bg-gray-50/60 transition ${
                            idx === arr.length - 1 ? 'rounded-b-xl' : ''
                          }`}
                        >
                          <div className="flex items-center">
                            <p className="font-semibold text-gray-900">{factorName}</p>
                            <PillarFormulaTooltip pillarName={factorName} />
                          </div>
                          <div className="flex flex-col justify-center">
                            <span className={value == null ? 'text-gray-400' : 'font-bold text-gray-900'}>
                              {value == null ? 'Not measured' : `${value}/100`}
                            </span>
                            {criterion.detail ? <span className="text-[10px] text-gray-400 font-normal">{criterion.detail}</span> : null}
                          </div>
                          <span className="flex items-center text-gray-500 font-semibold">{weight}%</span>
                          <span className="flex items-center font-bold text-emerald-700">{contribution.toFixed(2)}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-5 space-y-5">
                    <PostSessionActionCard
                      score={result.score}
                      targetScore={76}
                      targetLabel="Medium Level Threshold"
                      criteria={result.criteria}
                      moduleType="reading"
                      audioBlob={recording?.blob}
                    />
                    <ReadingCriteriaChart
                      criteria={result.criteria}
                      compositeScore={result.score}
                      accWeight={accuracyWeight}
                      fluWeight={fluencyWeight}
                      passingThreshold={76}
                    />
                  </div>
                  </>
                )}

                {/* Locked Placement Banner */}
                <div className="mt-5 flex items-center gap-2.5 p-3 rounded-xl bg-emerald-100/70 border border-emerald-300 text-xs text-emerald-900 font-semibold">
                  <svg className="w-4 h-4 text-emerald-700 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>Diagnostic Placement Locked: Pre-Assessment is finalized in the database and cannot be retaken. Please proceed to your assigned training module.</span>
                </div>

                {/* Actions: ONLY Proceed to Practice (No Retake Button) */}
                <div className="mt-6">
                  <button
                    onClick={() => {
                      const cur = getCurrentUser();
                      const targetLevel = (cur?.assigned_level || result.placedLevel || 'easy').toLowerCase();
                      navigate(`/${targetLevel}-level-paragraph-reading`);
                    }}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition shadow-sm text-center"
                  >
                    Start Assigned {levelLabels[(getCurrentUser()?.assigned_level || result.placedLevel || 'easy').toLowerCase()] || result.placedLevel} Reading Practice →
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* 0 Score / Failed Attempt: ALLOW RETAKE */
            <div className="space-y-6">
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-lg">
                    !
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                      No Meaningful Speech Detected (Score: 0)
                    </span>
                    <h1 className="text-xl font-bold text-gray-900 mt-0.5">
                      Pre-Assessment Incomplete — Placement Not Set
                    </h1>
                  </div>
                </div>

                <div className="text-xs text-amber-900 leading-relaxed">
                  Silence or background noise was detected resulting in a score of <strong>0/100</strong>. Because a valid speech sample is required to evaluate your diagnostic level, your result was not saved to the database. Please ensure your microphone is working and speak the passage aloud clearly to receive your official level placement.
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => {
                      setResult(null);
                      setRecording(null);
                      setIsRetaking(true);
                      setError('');
                    }}
                    className="w-full sm:w-auto px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition shadow-sm"
                  >
                    Retake Assessment Now →
                  </button>
                </div>
              </div>
            </div>
          )
        ) : (
          /* Normal / Retake Assessment Section */
          <div>
            <div className="mb-8">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                  {isRetaking ? 'Recalibration Mode' : 'Required First Step'}
                </span>
                {isRetaking && result && (
                  <button
                    onClick={() => setIsRetaking(false)}
                    className="text-xs text-gray-500 hover:text-gray-800 underline font-medium"
                  >
                    Cancel Retake (Keep Current Level)
                  </button>
                )}
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mt-2">Communication Pre-Assessment</h1>
              <p className="mt-2 text-xs text-gray-600 leading-relaxed">
                Read the spoken English diagnostic passage aloud. Calibrated against CEFR speech evaluation standards, the speech engine evaluates your Pronunciation, Fluency, and Pacing to determine your starting difficulty tier.
              </p>
            </div>

            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b">
                <h2 className="text-sm font-bold text-gray-800">{activePassage.title}</h2>
                <span className="text-xs text-gray-400">~{wordCount} words</span>
              </div>
              <p className="text-xs text-gray-500">{activePassage.instructions || preAssessment.instructions}</p>

              <div className="p-5 rounded-xl border border-blue-100 bg-blue-50/60 text-sm leading-relaxed text-gray-800 font-medium">
                "{activePassage.content}"
              </div>

              <div className="pt-2">
                <p className="text-xs text-gray-500 mb-2">
                  Click Start Recording and speak clearly into your microphone:
                </p>
                <AudioRecorder
                  expectedText={activePassage.content}
                  onRecordingComplete={(blob, duration, transcript, metrics) => handleRecording(blob, duration, transcript, metrics)}
                />
                {recording && (
                  <p className="mt-2 text-xs font-semibold text-emerald-700">
                    ✓ Audio captured ({recording.durationSeconds}s). Ready to submit.
                  </p>
                )}
              </div>

              {error && <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{error}</p>}

              <div className="pt-2">
                <button
                  onClick={submitAssessment}
                  disabled={!recording}
                  className="w-full py-3 rounded-xl bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs hover:bg-blue-700 transition shadow-sm"
                >
                  Submit Pre-Assessment &amp; Calculate Placement
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
      {result && Number(result.score) > 0 && (
        <CelebrationModal
          isOpen={showCelebration}
          onClose={() => setShowCelebration(false)}
          title="Placement Assessment Finalized"
          subtitle={`Your baseline speaking assessment is complete. You have been placed in the ${levelLabels[result.placedLevel] || result.placedLevel} Level reading track.`}
          score={result.score}
          criteria={result.criteria || []}
          audioBlob={recording?.blob}
          moduleLabel="Pre-Assessment"
          badgeName="First Step"
          unlockSteps={[
            { label: "Pre-Assessment", state: "done" },
            { label: `${levelLabels[result.placedLevel] || "Easy"} Reading`, state: "unlocked" },
            { label: "Mock Interview", state: "pending" },
            { label: "Certification", state: "pending" },
          ]}
          milestoneText="Next step: Complete 5 Paragraph Reading / Drill sessions to unlock Initial Mock Interview readiness."
          primaryAction={{
            label: `Start ${levelLabels[result.placedLevel] || result.placedLevel} Reading Practice`,
            to: `/${(result.placedLevel || 'easy').toLowerCase()}-level-paragraph-reading`,
          }}
        />
      )}
    </div>
  );
}
