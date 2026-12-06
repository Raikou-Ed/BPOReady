import { extractActivityScore } from "./trainingReadiness";
import { getUserActivity } from "./userData";

let latestSessionAudio = { key: null, blob: null };

export function cacheSessionAudioBlob(sessionKey, blob) {
  if (!blob || !(blob instanceof Blob)) return;
  latestSessionAudio = { key: String(sessionKey || "latest"), blob };
}

export function getCachedSessionAudioBlob(sessionKey) {
  if (!latestSessionAudio.blob) return null;
  if (!sessionKey || latestSessionAudio.key === String(sessionKey)) {
    return latestSessionAudio.blob;
  }
  return null;
}

/**
 * Diagnoses the lowest-scoring speech pillar using module-accurate guidance
 * (so Paragraph Reading won't recommend Grammar Drills for a word-matching score).
 */
export function diagnoseWeakestPillar({
  score = 0,
  criteria = [],
  moduleType = "reading",
} = {}) {
  const numScore = Math.round(Number(score || 0));

  if (numScore <= 0) {
    return {
      isZeroScore: true,
      pillarName: "Microphone & Speech Detection",
      pillarValue: 0,
      headline: "No Clear Speech Detected",
      title: "Check Microphone & Audio Input",
      description:
        "Ensure microphone access is enabled, speak closer to your mic, and read the displayed prompt clearly.",
      action: null,
    };
  }

  const validCriteria = (Array.isArray(criteria) ? criteria : []).filter(
    (c) => c && c.name && c.value != null && !Number.isNaN(Number(c.value))
  );

  if (validCriteria.length === 0) {
    return {
      isZeroScore: false,
      pillarName: "Speech Delivery",
      pillarValue: numScore,
      headline: "Focus Area: Steady Pacing & Clarity",
      title: "Recommended Practice Drill",
      description:
        "Work on steady conversational pacing (115–145 WPM) and crisp articulation before retaking.",
      action: {
        label: "Practice Speech Pacing →",
        to: "/speech-pacing-exercise",
      },
    };
  }

  const weakest = validCriteria.reduce((min, cur) =>
    Number(cur.value) < Number(min.value) ? cur : min
  );
  const name = String(weakest.name || "");
  const key = name.toLowerCase();
  const val = Math.round(Number(weakest.value));

  if (key.includes("fluenc") || key.includes("pacing") || key.includes("cadence")) {
    return {
      isZeroScore: false,
      pillarName: name,
      pillarValue: val,
      headline: `Focus Area: ${name} (${val}%)`,
      title: `Lowest Pillar: ${name} (${val}%)`,
      description:
        "Speaking speed or pause smoothness lowered your score. Target a steady 115–145 WPM cadence.",
      action: {
        label: "Practice Speech Pacing →",
        to: "/speech-pacing-exercise",
      },
    };
  }

  if (key.includes("range") || key.includes("filler")) {
    return {
      isZeroScore: false,
      pillarName: name,
      pillarValue: val,
      headline: `Focus Area: ${name} (${val}%)`,
      title: `Lowest Pillar: ${name} (${val}%)`,
      description:
        'Frequent hesitation words ("um", "uh", "like") reduced vocal polish. Try short silent pauses instead.',
      action: {
        label: "Practice Filler Reduction →",
        to: "/filler-word-exercise",
      },
    };
  }

  if (key.includes("accura") || key.includes("pronun") || key.includes("grammar")) {
    if (moduleType === "reading") {
      return {
        isZeroScore: false,
        pillarName: name,
        pillarValue: val,
        headline: `Focus Area: Word ${name} (${val}%)`,
        title: `Lowest Pillar: ${name} (${val}%)`,
        description:
          "Read each word cleanly at a steady pace and match every phrase in the passage without skipping.",
        action: {
          label: "Practice Speech Pacing →",
          to: "/speech-pacing-exercise",
        },
      };
    }

    return {
      isZeroScore: false,
      pillarName: name,
      pillarValue: val,
      headline: `Focus Area: ${name} (${val}%)`,
      title: `Lowest Pillar: ${name} (${val}%)`,
      description:
        "Sentence precision and grammatical phrasing pulled down your score. Review phrasing structure before retaking.",
      action: {
        label: "Practice Grammar Drill →",
        to: "/grammar-exercise",
      },
    };
  }

  return {
    isZeroScore: false,
    pillarName: name,
    pillarValue: val,
    headline: `Focus Area: ${name} (${val}%)`,
    title: `Lowest Pillar: ${name} (${val}%)`,
    description:
      "Focus on structured customer-first phrasing and composure before your next attempt.",
    action: {
      label: "Explore Communication Drills →",
      to: "/communication-exercises",
    },
  };
}

/**
 * Finds the previous scored attempt in local activity history for delta comparisons.
 * Skips the most recent item if `skipLatestMatch` matches current score & timestamp.
 */
export function getPreviousModuleAttempt({
  matchKeywords = [],
  currentScore = null,
} = {}) {
  const activities = getUserActivity() || [];
  const matches = activities
    .filter((a) => {
      const text = `${a.activity || ""} ${a.level || ""} ${a.type || ""}`.toLowerCase();
      return matchKeywords.some((kw) => text.includes(kw.toLowerCase()));
    })
    .map((a) => ({
      score: Math.round(extractActivityScore(a)),
      date: a.date || "",
      criteria: a.criteria || null,
    }))
    .filter((a) => a.score > 0);

  if (matches.length >= 2) {
    // Index 0 is usually the just-saved session when navigated right after submit
    if (
      currentScore != null &&
      Math.round(Number(currentScore)) === matches[0].score
    ) {
      return matches[1];
    }
    return matches[0];
  }
  return null;
}

/**
 * Builds Congratulations-only modal props for Easy, Medium, and Hard reading result pages.
 * Returns `shouldCelebrate: false` when below benchmark so the user sees the clean inline coaching card instead.
 */
export function buildReadingCelebrationProps({
  level = "easy",
  score = 0,
  readiness = null,
}) {
  const numScore = Math.round(Number(score || 0));
  const lvl = String(level || "easy").toLowerCase();
  const drillCount = readiness?.readingDrillCount || 0;
  const reqDrills = readiness?.requiredReadingDrills || 5;
  const justHitReadingMilestone =
    Boolean(readiness?.readingCompleted) && !readiness?.initialInterviewPassed;

  if (lvl === "easy") {
    const unlockedMedium = numScore >= 76;
    const scorePhrase = numScore > 76 ? "exceeded" : "achieved";
    return {
      shouldCelebrate: unlockedMedium || justHitReadingMilestone,
      title: unlockedMedium
        ? "Medium Level Unlocked"
        : "Mock Interview Readiness Reached",
      subtitle: unlockedMedium
        ? `You scored ${numScore}/100 and ${scorePhrase} the 76% CEFR B2 hiring benchmark. Medium Level passages are now unlocked.`
        : `You have completed ${drillCount}/${reqDrills} reading & drill sessions and unlocked Initial Mock Interview readiness.`,
      score: numScore,
      badgeName: unlockedMedium ? "Level Up: Medium Track" : "Fluency Builder (5/5)",
      unlockSteps: [
        { label: "Pre-Assessment", state: "done" },
        { label: "Easy Reading", state: "done" },
        { label: "Medium Level", state: unlockedMedium ? "unlocked" : "pending" },
        { label: "Hard Level", state: "pending" },
      ],
      milestoneText:
        unlockedMedium && justHitReadingMilestone
          ? `Readiness Milestone: ${drillCount}/${reqDrills} drills complete — you are ready for Initial Mock Interview.`
          : !unlockedMedium && drillCount > 0
            ? `${drillCount}/${reqDrills} reading & drill sessions completed.`
            : null,
      primaryAction: justHitReadingMilestone
        ? { label: "Start Initial Mock Interview", to: "/MockInterview" }
        : { label: "Proceed to Medium Level", to: "/medium-level-paragraph-reading" },
    };
  }

  if (lvl === "medium") {
    const unlockedHard = numScore >= 90;
    const passedMedium = numScore >= 76;
    return {
      shouldCelebrate: passedMedium || justHitReadingMilestone,
      title: unlockedHard
        ? "Hard Level Unlocked"
        : passedMedium
          ? "BPO Hiring Standard Achieved"
          : "Mock Interview Readiness Reached",
      subtitle: unlockedHard
        ? `Exceptional ${numScore}/100 score. You reached CEFR C1 mastery and unlocked Hard Level passages.`
        : passedMedium
          ? `Strong reading control with ${numScore}/100 — meeting the CEFR B2 hiring standard.`
          : `You have completed ${drillCount}/${reqDrills} reading & drill sessions and unlocked Initial Mock Interview readiness.`,
      score: numScore,
      badgeName: unlockedHard
        ? "CEFR C1 Mastery"
        : passedMedium
          ? "CEFR B2 Benchmark Met"
          : "Fluency Builder (5/5)",
      unlockSteps: [
        { label: "Easy", state: "done" },
        { label: "Medium", state: "done" },
        { label: "Hard Level", state: unlockedHard ? "unlocked" : "pending" },
        { label: "Mock Interview", state: justHitReadingMilestone ? "unlocked" : "pending" },
      ],
      milestoneText:
        justHitReadingMilestone
          ? `Readiness Milestone: ${drillCount}/${reqDrills} drills complete — ready for Initial Mock Interview.`
          : null,
      primaryAction: justHitReadingMilestone
        ? { label: "Start Initial Mock Interview", to: "/MockInterview" }
        : unlockedHard
          ? { label: "Proceed to Hard Level", to: "/hard-level-paragraph-reading" }
          : { label: "Go to Mock Interview Hub", to: "/MockInterview" },
    };
  }

  const passedHard = numScore >= 76;
  return {
    shouldCelebrate: passedHard || justHitReadingMilestone,
    title:
      numScore >= 90
        ? "CEFR C1 Advanced Voice Mastery"
        : passedHard
          ? "Hard Level Benchmark Met"
          : "Mock Interview Readiness Reached",
    subtitle:
      numScore >= 90
        ? `Outstanding ${numScore}/100 on the advanced escalation passage.`
        : passedHard
          ? `Solid ${numScore}/100 on the Hard Level challenge.`
          : `You have completed ${drillCount}/${reqDrills} reading & drill sessions.`,
    score: numScore,
    badgeName: numScore >= 90 ? "Advanced Voice Pro" : "Fluency Builder",
    unlockSteps: [
      { label: "Easy", state: "done" },
      { label: "Medium", state: "done" },
      { label: "Hard Level", state: "done" },
      { label: "Mock Interview", state: "unlocked" },
    ],
    milestoneText: justHitReadingMilestone
      ? `Readiness Milestone: ${drillCount}/${reqDrills} drills complete — ready for Initial Mock Interview.`
      : null,
    primaryAction: { label: "Go to Mock Interview Hub", to: "/MockInterview" },
  };
}
