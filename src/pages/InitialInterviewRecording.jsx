import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import AudioRecorder from "../components/AudioRecorder";
import { getMockInterviewQuestions, submitMockInterview } from "../api/adminApi";
import { addUserActivity, getCurrentUser } from "../utils/userData";
import { getActiveMockInterviewCriteria } from "../utils/assessmentScoring";
import ApplicantSidebar from "../components/ApplicantSidebar";
import FinalInterviewGate from "../components/FinalInterviewGate";

const defaultQuestions = [
  { id: 1, question_text: "Tell me about yourself and why you chose to pursue an entry-level career in the BPO industry." },
  { id: 2, question_text: "What are your top strengths, and how will they help you provide outstanding customer service?" },
  { id: 3, question_text: "How do you handle shifting schedules, rotating days off, and working during night shifts or holidays?" },
  { id: 4, question_text: "Can you share an experience where you received constructive feedback, and how did you use it to improve?" },
  { id: 5, question_text: "Why should our company hire you, and what makes you a dependable team player?" },
];

const isSelfIntroQuestion = (q) => {
  const text = (q.question_text || q.question || "").toLowerCase();
  return (
    text.includes("tell me about yourself") ||
    text.includes("tell us about yourself") ||
    text.includes("about yourself") ||
    text.includes("introduce yourself") ||
    text.includes("introduction") ||
    text.includes("walk me through")
  );
};

const prioritizeIntroQuestion = (list) => {
  if (!Array.isArray(list) || list.length === 0) return list;
  const copy = [...list];
  const introIndex = copy.findIndex(isSelfIntroQuestion);
  if (introIndex > 0) {
    const [introQ] = copy.splice(introIndex, 1);
    return [introQ, ...copy];
  }
  return copy;
};

const InitialInterviewRecording = () => {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState(() => {
    let deletedIds = [];
    try {
      deletedIds = JSON.parse(localStorage.getItem("bpo_deleted_question_ids") || "[]");
    } catch {}

    const filterValid = (arr) =>
      arr.filter(
        (q) =>
          q.is_active !== false &&
          !deletedIds.includes(q.id) &&
          !deletedIds.includes(String(q.id)) &&
          !deletedIds.includes(Number(q.id))
      );

    try {
      const raw = localStorage.getItem("bpo_custom_questions");
      if (raw) {
        const custom = JSON.parse(raw);
        const initialCustom = filterValid(
          custom.filter((q) => (q.interview_type || q.question_type) === "initial")
        );
        if (initialCustom.length > 0) {
          return prioritizeIntroQuestion(initialCustom);
        }
      }
    } catch {}

    return prioritizeIntroQuestion(filterValid(defaultQuestions));
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [currentRecording, setCurrentRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const currentUser = getCurrentUser() || { id: 19, name: "Applicant" };

  useEffect(() => {
    let deletedIds = [];
    try {
      deletedIds = JSON.parse(localStorage.getItem("bpo_deleted_question_ids") || "[]");
    } catch {}

    const filterValid = (arr) =>
      arr.filter(
        (q) =>
          q.is_active !== false &&
          !deletedIds.includes(q.id) &&
          !deletedIds.includes(String(q.id)) &&
          !deletedIds.includes(Number(q.id))
      );

    getMockInterviewQuestions("initial")
      .then((list) => {
        let validList = Array.isArray(list) ? filterValid(list) : [];
        try {
          const raw = localStorage.getItem("bpo_custom_questions");
          if (raw) {
            const custom = JSON.parse(raw);
            const initialCustom = filterValid(
              custom.filter((q) => (q.interview_type || q.question_type) === "initial")
            );
            if (initialCustom.length > 0) {
              const map = new Map();
              validList.forEach((q) => map.set(String(q.id), q));
              initialCustom.forEach((q) => map.set(String(q.id), q));
              validList = Array.from(map.values());
            }
          }
        } catch {}
        if (validList.length > 0) {
          setQuestions(prioritizeIntroQuestion(validList));
        } else {
          setQuestions(prioritizeIntroQuestion(filterValid(defaultQuestions)));
        }
      })
      .catch(() => {
        setQuestions(prioritizeIntroQuestion(filterValid(defaultQuestions)));
      });
  }, []);

  const currentQ = questions[currentIndex] || defaultQuestions[0];

  const handleRecorded = (blob, durationSeconds, transcript, audioMetrics) => {
    const cleanTranscript = (transcript || "").trim();
    setCurrentRecording({
      blob,
      durationSeconds: Math.max(1, durationSeconds),
      transcript: cleanTranscript,
      audioMetrics,
    });
    setError("");
  };

  const handleNextOrSubmit = async () => {
    if (!currentRecording) {
      setError("Please record your spoken answer before proceeding.");
      return;
    }

    const cleanAnswer = (currentRecording.transcript || "").trim();

    const currentAnswerObj = {
      question_id: currentQ.id,
      question_order: currentIndex + 1,
      question_text: currentQ.question_text,
      answer_text: cleanAnswer || "[No verbal response recorded / Silence]",
      duration_seconds: currentRecording.durationSeconds,
    };

    const updatedAnswers = [...answers, currentAnswerObj];
    setAnswers(updatedAnswers);
    setCurrentRecording(null);
    setError("");

    // If more questions exist
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      // Submit complete session to backend API
      setSubmitting(true);
      setError("");
      try {
        const payload = {
          applicant_id: currentUser.id || 19,
          interview_type: "initial",
          answers: updatedAnswers,
        };

        const result = await submitMockInterview(payload);
        
        // Record in user activity
        addUserActivity({
          activity: "Initial Mock Interview",
          level: "Initial Interview",
          result: `${result.overall_score ?? 0}/100`,
          type: "mock_interview",
        });

        navigate("/MockInterviewFeedback", {
          state: {
            interviewType: "Initial Interview",
            result: result,
            answers: updatedAnswers,
          },
        });
      } catch (err) {
        console.warn("API submit failed, falling back to local result calculation:", err);
        let totalWords = 0;
        let totalDuration = 0;
        let fillerCount = 0;
        const fillerMap = {};
        updatedAnswers.forEach((ans) => {
          const text = (ans.answer_text || '').toLowerCase();
          if (text.includes('[no verbal response') || text.trim() === '') {
            return;
          }
          const words = text.match(/[a-z']+/g) || [];
          totalWords += words.length;
          totalDuration += (ans.duration_seconds || 0);
          const matches = text.match(/\b(um|uh|uhm|ah|like|you know|actually|basically)\b/g) || [];
          matches.forEach((f) => {
            fillerCount++;
            fillerMap[f] = (fillerMap[f] || 0) + 1;
          });
        });

        let overallScore = 0;
        let clarityScore = 0;
        let confidenceScore = 0;
        let pacingScore = 0;
        let grammarScore = 0;
        let answerQuality = 0;
        let feedbackText = "";
        let suggestions = "";
        let wpm = 0;

        if (totalWords < 5) {
          overallScore = 0;
          clarityScore = 0;
          confidenceScore = 0;
          pacingScore = 0;
          grammarScore = 0;
          answerQuality = 0;
          feedbackText = "No audible speech or verbal responses were detected across your recorded answers for this initial interview (Recording was silent or under the required speaking duration). To receive a valid BPO interview score, please check your microphone settings, ensure you grant audio permissions, and speak your answers clearly.";
          suggestions = "• Test your microphone settings and verify permissions in your browser.\n• Speak clearly and directly into your headset or microphone for at least 30 to 45 seconds per question.\n• Deliver complete, structured answers addressing each interview question directly.";
        } else {
          const avgWords = updatedAnswers.length > 0 ? (totalWords / updatedAnswers.length) : 0;
          wpm = totalDuration > 0 ? Math.round((totalWords / totalDuration) * 60) : 120;
          pacingScore = Math.max(20, Math.min(100, Math.round(100 - Math.abs(wpm - 135) * 1.5)));
          const fillerCleanliness = Math.max(10, Math.min(100, Math.round(100 - (fillerCount * 8))));
          const depthScore = Math.min(100, Math.max(15, Math.round((avgWords / 35) * 85)));
          clarityScore = Math.max(15, Math.min(95, Math.round((pacingScore * 0.4) + (fillerCleanliness * 0.3) + (depthScore * 0.3))));
          confidenceScore = Math.max(10, Math.min(95, Math.round((depthScore * 0.5) + (fillerCleanliness * 0.3) + (pacingScore * 0.2))));
          grammarScore = Math.max(20, Math.min(95, Math.round(85 - (fillerCount * 3))));
          answerQuality = Math.max(10, Math.min(95, Math.round((depthScore * 0.6) + (clarityScore * 0.4))));

          // CEFR Table 3 Balanced 20% Scoring Model across 5 Spoken Language Dimensions
          const accuracyScore = Math.max(10, Math.min(100, Math.round((clarityScore * 0.5) + (grammarScore * 0.5))));
          const fluencyScore = pacingScore;
          const rangeScore = fillerCleanliness;
          const interactionScore = confidenceScore;
          const coherenceScore = answerQuality;

          const activeInterviewCrit = getActiveMockInterviewCriteria();
          const wAcc = (activeInterviewCrit.find(c => c.name.toLowerCase().includes('accura'))?.weight ?? 20) / 100;
          const wFlu = (activeInterviewCrit.find(c => c.name.toLowerCase().includes('fluenc'))?.weight ?? 20) / 100;
          const wRan = (activeInterviewCrit.find(c => c.name.toLowerCase().includes('range'))?.weight ?? 20) / 100;
          const wInt = (activeInterviewCrit.find(c => c.name.toLowerCase().includes('interact'))?.weight ?? 20) / 100;
          const wCoh = (activeInterviewCrit.find(c => c.name.toLowerCase().includes('coher'))?.weight ?? 20) / 100;

          overallScore = Math.round(
            (accuracyScore * wAcc) +
            (fluencyScore * wFlu) +
            (rangeScore * wRan) +
            (interactionScore * wInt) +
            (coherenceScore * wCoh)
          );

          if (overallScore < 50) {
            feedbackText = "The responses provided in this initial interview were very brief, hesitant, or lacked sufficient substance for a professional BPO evaluation. Multiple disfluencies or incomplete answers were detected. Practice delivering structured 3 to 4 sentence answers per question.";
            suggestions = "• Provide complete, detailed explanations instead of single-phrase or dismissive answers.\n• Structure answers using the STAR method (Situation, Task, Action, Result).\n• Pause silently for 2 seconds to formulate your thoughts instead of using filler sounds like 'um' or 'like'.";
          } else if (overallScore < 75) {
            feedbackText = "Foundational attempt at the initial mock interview. You addressed the questions, but your responses need greater depth, more professional customer-centric terminology, and reduced hesitation words.";
            suggestions = "• Expand on concrete examples from your past experience or customer service scenarios.\n• Practice replacing filler words with short silent pauses.\n• Project greater vocal confidence and enthusiasm for the BPO role.";
          } else {
            feedbackText = "Well-structured initial interview responses. You communicated clearly and addressed the situational demands well.";
            suggestions = "• Practice keeping answers concise under 90 seconds\n• Reduce filler words by pausing briefly\n• Emphasize your customer service mindset";
          }
        }

        const fallbackResult = {
          overall_score: overallScore,
          feedback: {
            filler_word_count: fillerCount,
            filler_words: fillerMap,
            // CEFR Table 3 5 Dimensions (Balanced 20% each)
            accuracy_score: accuracyScore,
            fluency_score: fluencyScore,
            range_score: rangeScore,
            interaction_score: interactionScore,
            coherence_score: coherenceScore,
            // Backward-compatible aliases
            clarity_score: accuracyScore,
            confidence_score: interactionScore,
            pacing_score: fluencyScore,
            grammar_score: grammarScore,
            answer_quality_score: coherenceScore,
            feedback_text: feedbackText,
            suggestions: suggestions,
          },
          stats: { wpm, filler_count: fillerCount },
        };

        addUserActivity({
          activity: "Initial Mock Interview",
          level: "Initial Interview",
          result: `${overallScore}/100`,
          type: "mock_interview",
        });

        navigate("/MockInterviewFeedback", {
          state: {
            interviewType: "Initial Interview",
            result: fallbackResult,
            answers: updatedAnswers,
          },
        });
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <FinalInterviewGate stage="initial">
    <div className="flex min-h-screen bg-gray-50 font-poppins">
      <ApplicantSidebar activeItem="Mock Interview" />

      {/* Main Content */}
      <div className="flex-1 ml-64 flex items-center justify-center min-h-screen p-8">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-8 w-full max-w-2xl">
          {/* Progress bar */}
          <div className="mb-6">
            <div className="flex justify-between items-center text-sm font-semibold text-gray-600 mb-2">
              <span className="text-blue-600 uppercase tracking-wide">Initial Interview Session</span>
              <span>Question {currentIndex + 1} of {questions.length}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
              ></div>
            </div>
          </div>

          {/* Question Box */}
          <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-6 text-center mb-8">
            <p className="text-xs uppercase tracking-wider text-blue-600 font-bold mb-2">Interviewer Asks:</p>
            <h3 className="text-xl font-bold text-gray-800 leading-snug">
              "{currentQ.question_text || currentQ.question}"
            </h3>
            <p className="text-xs text-gray-500 mt-3">
              Press record, answer clearly and concisely, then press stop before continuing.
            </p>
          </div>

          {/* Audio Recorder with Live Volume & Real-time Transcription */}
          <div className="mb-6">
            <AudioRecorder
              key={currentIndex}
              onStateChange={setIsRecording}
              onRecorded={handleRecorded}
            />
          </div>

          {error && (
            <div className="mb-5 text-sm text-red-600 text-center font-medium bg-red-50 p-2.5 rounded-lg border border-red-200">
              {error}
            </div>
          )}

          {/* Next / Submit Button */}
          <button
            onClick={handleNextOrSubmit}
            disabled={submitting || isRecording}
            className="w-full py-3.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 shadow-md transition-all disabled:opacity-50 text-base flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Analyzing Responses...
              </>
            ) : currentIndex < questions.length - 1 ? (
              "Next Question →"
            ) : (
              "Submit Interview for Evaluation"
            )}
          </button>
        </div>
      </div>
    </div>
    </FinalInterviewGate>
  );
};

export default InitialInterviewRecording;