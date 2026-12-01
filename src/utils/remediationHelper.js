/**
 * Diagnoses the lowest-scoring speech pillar and maps it to the targeted remediation drill.
 */
export function diagnoseWeakestPillar({ score = 0, criteria = [] } = {}) {
  const numScore = Number(score || 0);

  if (numScore <= 0) {
    return {
      isZeroScore: true,
      pillarName: "Audio & Speech Detection",
      pillarValue: 0,
      title: "No Clear Speech Detected",
      description:
        "Ensure microphone permissions are allowed, speak clearly closer to your mic, and read the full prompt aloud.",
      action: null,
    };
  }

  const validCriteria = (Array.isArray(criteria) ? criteria : []).filter(
    (c) => c && c.name && c.value != null && !Number.isNaN(Number(c.value))
  );

  if (validCriteria.length === 0) {
    return {
      isZeroScore: false,
      pillarName: "Overall Fluency & Clarity",
      pillarValue: Math.round(numScore),
      title: "Recommended Warm-Up Drill",
      description:
        "Sharpen pacing consistency and reduce hesitations before retaking your assessment.",
      action: {
        label: "Practice Speech Pacing →",
        to: "/speech-pacing-exercise",
        icon: "⏱️",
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
      title: `Weakest Pillar: ${name} (${val}%)`,
      description:
        "Your speaking tempo or pause smoothness pulled down your composite score. Aim for 115–145 WPM.",
      action: {
        label: "Fix Fluency: Practice Speech Pacing →",
        to: "/speech-pacing-exercise",
        icon: "⏱️",
      },
    };
  }

  if (key.includes("range") || key.includes("filler")) {
    return {
      isZeroScore: false,
      pillarName: name,
      pillarValue: val,
      title: `Weakest Pillar: ${name} (${val}%)`,
      description:
        'Frequent filler sounds ("um", "uh", "like") or limited phrasing variety lowered this score.',
      action: {
        label: "Reduce Fillers: Start Filler Drill →",
        to: "/filler-word-exercise",
        icon: "🎯",
      },
    };
  }

  if (key.includes("accura") || key.includes("pronun") || key.includes("grammar")) {
    return {
      isZeroScore: false,
      pillarName: name,
      pillarValue: val,
      title: `Weakest Pillar: ${name} (${val}%)`,
      description:
        "Articulation precision, word matching, or grammatical structure needs targeted practice.",
      action: {
        label: "Boost Accuracy: Practice Grammar Drill →",
        to: "/grammar-exercise",
        icon: "✍️",
      },
    };
  }

  return {
    isZeroScore: false,
    pillarName: name,
    pillarValue: val,
    title: `Weakest Pillar: ${name} (${val}%)`,
    description:
      "Focus on structured responses, clear empathy, and steady composure before your next attempt.",
    action: {
      label: "Practice Communication Drills →",
      to: "/communication-exercises",
      icon: "💬",
    },
  };
}

/**
 * Builds celebration or remediation modal props for Easy, Medium, and Hard reading result pages.
 */
export function buildReadingModalProps({
  level = "easy",
  score = 0,
  criteria = [],
  readiness = null,
}) {
  const numScore = Number(score || 0);
  const lvl = String(level || "easy").toLowerCase();
  const drillCount = readiness?.readingDrillCount || 0;
  const reqDrills = readiness?.requiredReadingDrills || 5;
  const justHitReadingMilestone =
    readiness?.readingCompleted && !readiness?.initialInterviewPassed;
  const remediation = diagnoseWeakestPillar({ score: numScore, criteria });

  if (lvl === "easy") {
    const targetScore = 76;
    const unlockedMedium = numScore >= targetScore;
    const gap = Math.max(1, Math.ceil(targetScore - numScore));

    return {
      title: unlockedMedium
        ? "Congratulations! Medium Unlocked!"
        : remediation.isZeroScore
          ? "Check Your Microphone & Passage"
          : "Almost There! Keep Building Fluency",
      subtitle: unlockedMedium
        ? `You scored ${Math.round(numScore)}/100 and exceeded the 76% CEFR B2 benchmark — Medium Level is now open!`
        : remediation.isZeroScore
          ? "We couldn't detect clear passage speech on this attempt."
          : `You scored ${Math.round(numScore)}/100 — just ${gap} point${gap === 1 ? "" : "s"} away from the 76% benchmark needed to unlock Medium Level.`,
      score: numScore,
      targetScore: unlockedMedium ? null : targetScore,
      passed: unlockedMedium || justHitReadingMilestone,
      remediation: unlockedMedium ? null : remediation,
      badge: unlockedMedium
        ? {
            icon: "🚀",
            name: "Level Up: Medium Track",
            description: "Reached ≥ 76% CEFR B2 reading clarity.",
          }
        : justHitReadingMilestone
          ? {
              icon: "📖",
              name: "Fluency Builder",
              description: `Completed ${reqDrills} reading & drill sessions!`,
            }
          : null,
      milestoneText: justHitReadingMilestone
        ? `🎯 Milestone Reached (${drillCount}/${reqDrills} drills)! You are now ready for the Initial Mock Interview!`
        : !readiness?.readingCompleted && drillCount > 0
          ? `📈 Progress toward Mock Interview: ${drillCount}/${reqDrills} reading & drill sessions completed.`
          : null,
      primaryAction: justHitReadingMilestone
        ? { label: "Start Initial Mock Interview →", to: "/MockInterview" }
        : unlockedMedium
          ? { label: "Proceed to Medium Level →", to: "/medium-level-paragraph-reading" }
          : remediation.action || {
              label: "Retry Easy Level →",
              to: "/easy-level-paragraph-reading",
            },
      retryAction: !unlockedMedium
        ? { label: "Retry Easy Level", to: "/easy-level-paragraph-reading" }
        : null,
    };
  }

  if (lvl === "medium") {
    const unlockedHard = numScore >= 90;
    const passedMedium = numScore >= 76;
    const targetScore = passedMedium ? 90 : 76;
    const gap = Math.max(1, Math.ceil(targetScore - numScore));

    return {
      title: unlockedHard
        ? "Congratulations! Hard Level Unlocked!"
        : passedMedium
          ? "Congratulations! Strong Reading!"
          : remediation.isZeroScore
            ? "Check Your Microphone & Passage"
            : "Coaching Focus: Boost Your Medium Score",
      subtitle: unlockedHard
        ? `Outstanding ${Math.round(numScore)}/100! You achieved CEFR C1 mastery and unlocked Hard Level!`
        : passedMedium
          ? `Well done! You scored ${Math.round(numScore)}/100 and met the BPO hiring benchmark.`
          : remediation.isZeroScore
            ? "We couldn't detect clear passage speech on this attempt."
            : `You scored ${Math.round(numScore)}/100 — ${gap} point${gap === 1 ? "" : "s"} short of the 76% BPO hiring benchmark.`,
      score: numScore,
      targetScore: passedMedium ? null : targetScore,
      passed: passedMedium || justHitReadingMilestone,
      remediation: passedMedium ? null : remediation,
      badge: unlockedHard
        ? {
            icon: "🏆",
            name: "CEFR C1 Mastery",
            description: "Scored 90%+ and unlocked Hard Level!",
          }
        : justHitReadingMilestone
          ? {
              icon: "📖",
              name: "Fluency Builder",
              description: `Completed ${reqDrills} reading & drill sessions!`,
            }
          : null,
      milestoneText: justHitReadingMilestone
        ? `🎯 Milestone Reached (${drillCount}/${reqDrills} drills)! You are now ready for the Initial Mock Interview!`
        : !readiness?.readingCompleted && drillCount > 0
          ? `📈 Progress toward Mock Interview: ${drillCount}/${reqDrills} reading & drill sessions completed.`
          : null,
      primaryAction: justHitReadingMilestone
        ? { label: "Start Initial Mock Interview →", to: "/MockInterview" }
        : unlockedHard
          ? { label: "Proceed to Hard Level →", to: "/hard-level-paragraph-reading" }
          : !passedMedium && remediation.action
            ? remediation.action
            : { label: "Practice Medium Again →", to: "/medium-level-paragraph-reading" },
      retryAction: !passedMedium
        ? { label: "Retry Medium Level", to: "/medium-level-paragraph-reading" }
        : null,
    };
  }

  const passedHard = numScore >= 76;
  const gap = Math.max(1, Math.ceil(76 - numScore));
  return {
    title:
      numScore >= 90
        ? "Congratulations! CEFR C1 Voice!"
        : passedHard
          ? "Congratulations on Completing Hard Level!"
          : "Keep Pushing on Hard Level!",
    subtitle:
      numScore >= 90
        ? `Exceptional ${Math.round(numScore)}/100 on the advanced escalation passage!`
        : passedHard
          ? `You completed the Hard Level challenge with ${Math.round(numScore)}/100.`
          : `You scored ${Math.round(numScore)}/100 — ${gap} point${gap === 1 ? "" : "s"} below the 76% benchmark. Strengthen your weakest pillar below before retrying!`,
    score: numScore,
    targetScore: passedHard ? null : 76,
    passed: passedHard || justHitReadingMilestone,
    remediation: passedHard ? null : remediation,
    badge:
      numScore >= 90
        ? {
            icon: "👑",
            name: "Advanced Voice Pro",
            description: "Scored 90%+ on Hard Level escalation reading.",
          }
        : justHitReadingMilestone
          ? {
              icon: "📖",
              name: "Fluency Builder",
              description: `Completed ${reqDrills} reading & drill sessions!`,
            }
          : null,
    milestoneText: justHitReadingMilestone
      ? `🎯 Milestone Reached (${drillCount}/${reqDrills} drills)! You are now ready for the Initial Mock Interview!`
      : null,
    primaryAction: justHitReadingMilestone
      ? { label: "Start Initial Mock Interview →", to: "/MockInterview" }
      : !passedHard && remediation.action
        ? remediation.action
        : { label: "Go to Mock Interview Hub →", to: "/MockInterview" },
    retryAction: !passedHard
      ? { label: "Retry Hard Level", to: "/hard-level-paragraph-reading" }
      : null,
  };
}
