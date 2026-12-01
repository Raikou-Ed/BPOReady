import { getApplicantHistory } from "../api/adminApi";
import { getUserPreAssessment } from "../api/preAssessmentApi";
import { getAssignedLevel } from "./assessmentScoring";
import { getCurrentUser, getUserActivity, getUserData } from "./userData";

/**
 * Extracts a numeric score (0-100) from an activity item's `score` or `result` string.
 */
export function extractActivityScore(item) {
  if (!item) return 0;
  if (item.score != null && !Number.isNaN(Number(item.score))) {
    return Number(item.score);
  }
  const match = String(item.result || "").match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : 0;
}

/**
 * Merges local and remote activity records without duplicating identical sessions.
 */
export function mergeActivities(localList = [], remoteList = []) {
  const map = new Map();
  (Array.isArray(remoteList) ? remoteList : []).forEach((r) => {
    const normalized = {
      ...r,
      activity: r.activity || r.activity_type || "Practice Session",
      level: r.level || "Standard",
      result: r.result || (r.score != null ? `${Math.round(Number(r.score))}/100` : "Completed"),
      date: r.date || r.created_at || new Date().toISOString(),
    };
    const key = String(normalized.id || `${normalized.type}_${normalized.date}`);
    map.set(key, normalized);
  });

  (Array.isArray(localList) ? localList : []).forEach((l) => {
    const key = String(l.id || `${l.type}_${l.activity}_${l.date}`);
    map.set(key, l);
  });

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
  );
}

/**
 * Classifies an activity record into one of the 5 training modules.
 */
function classifyActivity(item) {
  const act = String(item.activity || item.activity_type || "").toLowerCase();
  const lvl = String(item.level || "").toLowerCase();
  const typ = String(item.type || "").toLowerCase();

  if (typ === "pre_assessment" || act.includes("pre-assessment") || act.includes("preassessment")) {
    return "pre_assessment";
  }
  if (typ === "call_simulation" || act.includes("call") || act.includes("simulation")) {
    return "call_simulation";
  }
  if (typ === "mock_interview" || act.includes("interview")) {
    if (act.includes("final") || lvl.includes("final")) {
      return "final_interview";
    }
    return "initial_interview";
  }
  if (
    typ === "paragraph_reading" ||
    typ === "exercise" ||
    act.includes("paragraph") ||
    act.includes("reading") ||
    act.includes("exercise") ||
    act.includes("filler") ||
    act.includes("pacing") ||
    act.includes("grammar")
  ) {
    return "reading_drill";
  }
  return "other";
}

/**
 * Computes candidate progress across all 5 BPOReady training steps,
 * including Initial Mock Interview readiness and strict Final Interview gatekeeping.
 */
export function computeTrainingReadiness({
  activities = [],
  assignedLevel = null,
  user = null,
} = {}) {
  const preAssessments = [];
  const readingDrills = [];
  const initialInterviews = [];
  const finalInterviews = [];
  const callSimulations = [];

  (activities || []).forEach((item) => {
    const category = classifyActivity(item);
    if (category === "pre_assessment") preAssessments.push(item);
    else if (category === "reading_drill") readingDrills.push(item);
    else if (category === "initial_interview") initialInterviews.push(item);
    else if (category === "final_interview") finalInterviews.push(item);
    else if (category === "call_simulation") callSimulations.push(item);
  });

  const bestPreScore = preAssessments.reduce((m, a) => Math.max(m, extractActivityScore(a)), 0);
  const assignedScore = assignedLevel?.score != null ? Number(assignedLevel.score) : 0;
  const preAssessmentDone = Boolean(
    (assignedLevel && (assignedLevel.score != null || assignedLevel.placedLevel)) ||
      preAssessments.length > 0
  );
  const preAssessmentScore = Math.max(assignedScore, bestPreScore);

  const rawPlacedLevel =
    user?.assigned_level || assignedLevel?.placedLevel || (preAssessmentDone ? "easy" : null);
  const placedLevel = rawPlacedLevel ? String(rawPlacedLevel).toLowerCase() : null;

  const lastParagraph = getUserData("bpoReadyLastParagraphResult");
  const lastParagraphScore = lastParagraph?.score != null ? Number(lastParagraph.score) : 0;
  const readingDrillCount =
    readingDrills.length + (readingDrills.length === 0 && lastParagraph?.score != null ? 1 : 0);
  const bestReadingScore = Math.max(
    lastParagraphScore,
    readingDrills.reduce((m, a) => Math.max(m, extractActivityScore(a)), 0)
  );
  const readingBenchmarkMet =
    bestReadingScore >= 75 || placedLevel === "medium" || placedLevel === "hard";
  const requiredReadingDrills = 5;
  // Ready for Initial Interview once Pre-Assessment is done AND at least 5 reading/drill sessions are completed.
  const readingCompleted = readingDrillCount >= requiredReadingDrills;

  const bestInitialScore = initialInterviews.reduce(
    (m, a) => Math.max(m, extractActivityScore(a)),
    0
  );
  const initialInterviewPassed = bestInitialScore >= 75;

  const bestFinalScore = finalInterviews.reduce(
    (m, a) => Math.max(m, extractActivityScore(a)),
    0
  );
  const finalInterviewPassed = bestFinalScore >= 75;

  const bestCallSimScore = callSimulations.reduce(
    (m, a) => Math.max(m, extractActivityScore(a)),
    0
  );
  const callSimDone = callSimulations.length >= 1;

  const cert = getUserData("bpoReadyCertificate");
  const certified = Boolean(cert && cert.passed);

  const initialInterviewReady = preAssessmentDone && readingCompleted;
  const finalInterviewUnlocked = initialInterviewPassed;
  const mockStepDone = initialInterviewPassed && finalInterviewPassed;

  // Determine recommended next step cleanly
  let recommended;
  if (!preAssessmentDone) {
    recommended = {
      key: "pre_assessment",
      stepNumber: 1,
      title: "Start with Pre-Assessment",
      message:
        "Complete your quick diagnostic Pre-Assessment first to establish your baseline speaking level (Easy, Medium, or Hard).",
      ctaLabel: "Take Pre-Assessment →",
      ctaPath: "/PreAssessment",
    };
  } else if (!readingCompleted) {
    const scoreHint =
      bestReadingScore > 0 ? `, best: ${Math.round(bestReadingScore)}%` : "";
    recommended = {
      key: "reading_drills",
      stepNumber: 2,
      title: "Build Fluency in Paragraph Reading & Drills",
      message: `Complete at least ${requiredReadingDrills} Paragraph Reading or Exercise sessions (${readingDrillCount}/${requiredReadingDrills} done${scoreHint}) before starting your Mock Interviews.`,
      ctaLabel: "Go to Paragraph Reading →",
      ctaPath: "/ParagraphReading",
    };
  } else if (!initialInterviewPassed) {
    const reason =
      bestInitialScore > 0
        ? `Your best Initial Interview score is ${Math.round(bestInitialScore)}% — reach 75% or higher to unlock the Final Interview.`
        : bestReadingScore >= 75
          ? `You've completed your reading drills with ${Math.round(bestReadingScore)}% — you're ready for your Initial Mock Interview!`
          : `You've completed ${readingDrillCount} reading & drill session(s) — you're ready to start your Initial Mock Interview!`;
    recommended = {
      key: "initial_interview",
      stepNumber: 3,
      title:
        bestInitialScore > 0
          ? "Retake Initial HR Interview to Unlock Final"
          : "Ready for Initial Mock Interview!",
      message: reason,
      ctaLabel: "Go to Mock Interview →",
      ctaPath: "/MockInterview",
    };
  } else if (!finalInterviewPassed) {
    recommended = {
      key: "final_interview",
      stepNumber: 3,
      title: "Final Mock Interview Unlocked!",
      message: `You passed Initial HR Interview with ${Math.round(bestInitialScore)}% — proceed to the Final Behavioral Interview next.`,
      ctaLabel: "Take Final Interview →",
      ctaPath: "/MockInterview",
    };
  } else if (!callSimDone) {
    recommended = {
      key: "call_simulation",
      stepNumber: 4,
      title: "Advance to Call Simulation",
      message: `You passed both Initial (${Math.round(bestInitialScore)}%) and Final (${Math.round(bestFinalScore)}%) Mock Interviews! Test your live customer call handling next.`,
      ctaLabel: "Launch Call Simulator →",
      ctaPath: "/call-simulation",
    };
  } else if (!certified) {
    recommended = {
      key: "certification",
      stepNumber: 5,
      title: "Apply for BPO Certification",
      message:
        "You've trained across Pre-Assessment, Reading, Mock Interviews, and Call Simulation — check your certification readiness and take the accreditation exam!",
      ctaLabel: "Check Certification Eligibility →",
      ctaPath: "/apply-certification",
    };
  } else {
    recommended = {
      key: "completed",
      stepNumber: 5,
      title: "BPO Voice Readiness Certified!",
      message:
        "All 5 training milestones complete! Keep practicing anytime or download your official certificate.",
      ctaLabel: "View Certificate →",
      ctaPath: "/apply-certification",
    };
  }

  return {
    preAssessmentDone,
    preAssessmentScore,
    placedLevel,
    readingDrillCount,
    requiredReadingDrills,
    bestReadingScore,
    readingBenchmarkMet,
    readingCompleted,
    initialInterviewReady,
    initialInterviewAttempts: initialInterviews.length,
    bestInitialScore,
    initialInterviewPassed,
    finalInterviewAttempts: finalInterviews.length,
    bestFinalScore,
    finalInterviewPassed,
    finalInterviewUnlocked,
    mockStepDone,
    callSimCount: callSimulations.length,
    bestCallSimScore,
    callSimDone,
    certified,
    recommended,
    badges: [
      {
        id: "first_step",
        icon: "🎤",
        name: "First Step",
        description: "Pre-Assessment completed",
        earned: preAssessmentDone,
      },
      {
        id: "fluency_builder",
        icon: "📖",
        name: "Fluency Builder",
        description: `${requiredReadingDrills} Reading / Drill sessions done`,
        earned: readingCompleted,
      },
      {
        id: "level_up",
        icon: "🚀",
        name: "Level Up",
        description: "Medium or Hard track unlocked",
        earned: placedLevel === "medium" || placedLevel === "hard" || bestReadingScore >= 76,
      },
      {
        id: "hr_ready",
        icon: "💼",
        name: "HR Ready",
        description: "Initial Interview passed (≥ 75%)",
        earned: initialInterviewPassed,
      },
      {
        id: "escalation_pro",
        icon: "⚡",
        name: "Escalation Pro",
        description: "Final Interview passed (≥ 75%)",
        earned: finalInterviewPassed,
      },
      {
        id: "qa_specialist",
        icon: "📞",
        name: "QA Specialist",
        description: "Call Simulation passed (≥ 75%)",
        earned: bestCallSimScore >= 75,
      },
      {
        id: "bpo_certified",
        icon: "🎓",
        name: "BPO Certified",
        description: "Official certification earned",
        earned: certified,
      },
    ],
  };
}

/**
 * Fetches live backend + local activity/assessment records and returns merged activities + readiness state.
 */
export async function fetchTrainingReadiness(userOverride = null) {
  const user = userOverride || getCurrentUser() || { id: 19, name: "Applicant" };
  const localActivities = getUserActivity() || [];
  let assignedLevel = getAssignedLevel();
  let remoteActivities = [];

  try {
    const [preRes, histRes] = await Promise.allSettled([
      getUserPreAssessment(user.id || 19),
      getApplicantHistory(user.id || 19),
    ]);

    if (preRes.status === "fulfilled" && preRes.value?.hasAssessment) {
      assignedLevel = {
        ...(assignedLevel || {}),
        score: preRes.value.score,
        placedLevel: String(preRes.value.placedLevel || "easy").toLowerCase(),
      };
    }

    if (histRes.status === "fulfilled" && Array.isArray(histRes.value)) {
      remoteActivities = histRes.value;
    }
  } catch (err) {
    console.warn("Using local training readiness cache:", err);
  }

  const activities = mergeActivities(localActivities, remoteActivities);
  const readiness = computeTrainingReadiness({
    activities,
    assignedLevel,
    user,
  });

  return { activities, assignedLevel, readiness };
}
