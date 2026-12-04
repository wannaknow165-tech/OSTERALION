import {
  BattleEvent,
  BattleEventType,
  ConversationTurn,
  HostStyleProfile,
  Language,
  LearnedPatternCard,
  LionIdleId,
  LionMotionState,
  LiveScoreboardState,
  MemoryOriginType,
  MemoryRuleEntry,
  StructuredEffectDescriptor,
} from '../types/ostera';

/**
 * Detects whether an incoming viewer message or question is predominantly Hebrew or English.
 */
export function detectLanguage(text: string): Language {
  const hebrewChars = (text.match(/[\u0590-\u05FF]/g) || []).length;
  const latinChars = (text.match(/[a-zA-Z]/g) || []).length;
  if (hebrewChars === 0 && latinChars > 0) {
    return 'en';
  }
  return 'he';
}

/**
 * Normalizes text for semantic/intent matching across Hebrew and English.
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[?!.,;:"'״׳\-_/\\()[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Semantic / keyword matcher across both Hebrew and English for operator rules.
 * Ensures that a correction saved for a host applies even when asked in different wording
 * or in the second language, scoped strictly to hostHandle, battleId, and active status.
 */
export function findMatchingOperatorRule(
  questionText: string,
  hostHandle: string,
  currentBattleId: string,
  currentSessionDate: string,
  rules: MemoryRuleEntry[]
): MemoryRuleEntry | null {
  const normQ = normalizeText(questionText);

  // Filter active rules belonging to this host and valid within scope
  const candidateRules = rules.filter((r) => {
    if (!r.active) return false;
    if (r.hostHandle.toLowerCase() !== hostHandle.toLowerCase()) return false;
    if (r.scope === 'this_battle' && r.battleId !== currentBattleId) return false;
    if (r.scope === 'tonight' && r.sessionDate !== currentSessionDate) return false;
    return true;
  });

  // Sort by most recently updated so newest operator correction wins
  const sorted = [...candidateRules].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  let bestRule: MemoryRuleEntry | null = null;
  let bestScore = 0;

  for (const rule of sorted) {
    let score = 0;
    const normTrigHe = normalizeText(rule.triggerQuestionHe);
    const normTrigEn = normalizeText(rule.triggerQuestionEn);

    if (normTrigHe && normQ === normTrigHe) score += 100;
    if (normTrigEn && normQ === normTrigEn) score += 100;

    const allKeywords = [
      ...rule.intentKeywordsHe.map(normalizeText),
      ...rule.intentKeywordsEn.map(normalizeText),
    ].filter(Boolean);

    let matchedKwCount = 0;
    for (const kw of allKeywords) {
      if (kw && normQ.includes(kw)) {
        matchedKwCount += 1;
        score += 25;
      }
    }

    // Token overlap fallback for rephrased questions
    const qTokens = normQ.split(' ').filter((t) => t.length >= 2);
    const triggerTokens = [...normTrigHe.split(' '), ...normTrigEn.split(' ')].filter(
      (t) => t.length >= 2
    );
    for (const qt of qTokens) {
      if (triggerTokens.some((tt) => tt.includes(qt) || qt.includes(tt))) {
        score += 10;
      }
    }

    if ((matchedKwCount >= 1 || score >= 25) && score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  return bestRule;
}

/**
 * Classifies viewer question intent.
 */
export type QuestionIntentCategory =
  | 'live_score_query'
  | 'time_remaining_query'
  | 'multiplier_or_glove_query'
  | 'host_personal_secret'
  | 'general_conversation';

export function classifyQuestionIntent(questionText: string): QuestionIntentCategory {
  const norm = normalizeText(questionText);

  const scorePatterns = [
    'מי מוביל',
    'כמה כמה',
    'מה התוצאה',
    'מה הניקוד',
    'מנצח',
    'נקודות',
    'who is leading',
    'who is winning',
    'whats the score',
    'what is the score',
    'current score',
    'score right now',
    'points',
  ];
  if (scorePatterns.some((p) => norm.includes(p))) {
    return 'live_score_query';
  }

  const timePatterns = [
    'כמה זמן נשאר',
    'מתי נגמר',
    'כמה נשאר',
    'time left',
    'how much time',
    'when does it end',
    'seconds left',
  ];
  if (timePatterns.some((p) => norm.includes(p))) {
    return 'time_remaining_query';
  }

  const glovePatterns = [
    'יש כפפה',
    'מכפיל',
    'כפולה',
    'glove',
    'multiplier',
    'double points',
    'x2',
    'x3',
    'x5',
  ];
  if (glovePatterns.some((p) => norm.includes(p))) {
    return 'multiplier_or_glove_query';
  }

  const hostSecretPatterns = [
    'מה הפרס',
    'מה העונש',
    'מתי השידור הבא',
    'איזה פרס',
    'what is the prize',
    'whats the prize',
    'punishment',
    'next stream schedule',
    'reward tonight',
  ];
  if (hostSecretPatterns.some((p) => norm.includes(p))) {
    return 'host_personal_secret';
  }

  return 'general_conversation';
}

/**
 * Selects up to 3 most relevant learned pattern cards for the incoming question.
 */
export function selectRelevantPatternCards(
  questionText: string,
  hostHandle: string,
  cards: LearnedPatternCard[],
  limit = 3
): LearnedPatternCard[] {
  const norm = normalizeText(questionText);
  const intent = classifyQuestionIntent(questionText);

  const hostCards = cards.filter(
    (c) => c.hostHandle.toLowerCase() === hostHandle.toLowerCase()
  );
  const pool = hostCards.length > 0 ? hostCards : cards;

  const scored = pool.map((card) => {
    let score = card.battleOccurrences * 2;
    const textBlob = normalizeText(
      `${card.whatHappened} ${card.howHostReacted} ${card.lionAdaptationHe} ${card.lionAdaptationEn}`
    );
    if (intent === 'live_score_query' && card.situationKey.includes('score')) {
      score += 40;
    }
    if (intent === 'time_remaining_query' && card.situationKey.includes('time')) {
      score += 40;
    }
    if (intent === 'multiplier_or_glove_query' && card.situationKey.includes('glove')) {
      score += 40;
    }
    for (const token of norm.split(' ')) {
      if (token.length > 2 && textBlob.includes(token)) {
        score += 10;
      }
    }
    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.card);
}

/**
 * Formats live battle facts strictly from verified LiveScoreboardState.
 * Never fabricates or announces a score when scoreboard.connected is false.
 */
export function buildLiveBattleAnswer(
  intent: QuestionIntentCategory,
  language: Language,
  scoreboard: LiveScoreboardState
): {
  answerText: string;
  motion: LionMotionState;
  needsClarification: boolean;
} {
  if (!scoreboard.connected) {
    return {
      answerText:
        language === 'he'
          ? 'אני עוד לא רואה את הניקוד אצלי.'
          : "I don't see the live score on my board yet.",
      motion: 'look_at_scoreboard',
      needsClarification: true,
    };
  }

  const { hostHandle, opponentHandle, hostScore, opponentScore, timeRemainingSec, activeMultiplier, gloveActive } =
    scoreboard;

  if (intent === 'live_score_query') {
    if (hostScore > opponentScore) {
      const diff = hostScore - opponentScore;
      return {
        answerText:
          language === 'he'
            ? `אנחנו מובילים כרגע ${hostScore.toLocaleString()} מול ${opponentScore.toLocaleString()} של ${opponentHandle}, פער של ${diff.toLocaleString()} נקודות.`
            : `We are leading right now ${hostScore.toLocaleString()} to ${opponentScore.toLocaleString()} against ${opponentHandle}, ahead by ${diff.toLocaleString()} points.`,
        motion: 'look_at_scoreboard',
        needsClarification: false,
      };
    } else if (opponentScore > hostScore) {
      const diff = opponentScore - hostScore;
      return {
        answerText:
          language === 'he'
            ? `${opponentHandle} מוביל כרגע ${opponentScore.toLocaleString()} מול ${hostScore.toLocaleString()} שלנו, חסרות לנו ${diff.toLocaleString()} נקודות למהפך.`
            : `${opponentHandle} is ahead right now ${opponentScore.toLocaleString()} to our ${hostScore.toLocaleString()}, we need ${diff.toLocaleString()} points to take the lead.`,
        motion: 'look_at_scoreboard',
        needsClarification: false,
      };
    } else {
      return {
        answerText:
          language === 'he'
            ? `תיקו מדויק של ${hostScore.toLocaleString()} נקודות לכל צד כרגע.`
            : `Dead even right now at ${hostScore.toLocaleString()} points each.`,
        motion: 'look_at_scoreboard',
        needsClarification: false,
      };
    }
  }

  if (intent === 'time_remaining_query') {
    return {
      answerText:
        language === 'he'
          ? `נשארו בדיוק ${timeRemainingSec} שניות על השעון של הבאטל.`
          : `There are exactly ${timeRemainingSec} seconds left on the battle clock.`,
      motion: 'look_at_scoreboard',
      needsClarification: false,
    };
  }

  if (intent === 'multiplier_or_glove_query') {
    if (gloveActive || activeMultiplier > 1) {
      return {
        answerText:
          language === 'he'
            ? `כפפה פעילה עכשיו עם מכפיל כפול ${activeMultiplier} על כל מתנה.`
            : `Glove is active right now with an x${activeMultiplier} multiplier on every gift.`,
        motion: 'glove_power_pose',
        needsClarification: false,
      };
    }
    return {
      answerText:
        language === 'he'
          ? `כרגע אין מכפיל פעיל, אנחנו בניקוד רגיל של כפול 1.`
          : `No active multiplier right now, we're on standard x1 scoring.`,
      motion: 'look_at_scoreboard',
      needsClarification: false,
    };
  }

  return {
    answerText:
      language === 'he'
        ? `הבאטל מול ${opponentHandle} פעיל, ${hostScore.toLocaleString()} מול ${opponentScore.toLocaleString()}.`
        : `Battle against ${opponentHandle} is live, ${hostScore.toLocaleString()} to ${opponentScore.toLocaleString()}.`,
    motion: 'look_at_scoreboard',
    needsClarification: false,
  };
}

/**
 * Chooses the next Idle motion without immediate repetition.
 */
const IDLE_POOL: LionIdleId[] = [
  'sit_breathe',
  'blink_chat_glance',
  'head_tilt_listen',
  'calm_return_chair',
];

export function selectNextIdleMotion(
  currentIdle: LionIdleId,
  seedIndex: number
): { nextIdle: LionIdleId; durationMs: number } {
  const candidates = IDLE_POOL.filter((id) => id !== currentIdle);
  const nextIdle = candidates[Math.abs(seedIndex) % candidates.length];
  // Slight timing variation between 3400ms and 5200ms
  const durationMs = 3400 + ((Math.abs(seedIndex) * 430) % 1800);
  return { nextIdle, durationMs };
}

/**
 * Deduplicates incoming BattleEvents by ID and enforces big-effect cooldowns
 * and priority (e.g. battle_end / victory_verified overrides tap_burst / like_burst).
 */
export function evaluateBattleEventTrigger(
  event: BattleEvent,
  processedEventIds: Set<string>,
  lastBigEffectTimestampMs: number,
  bigEffectCooldownMs: number,
  nowMs: number,
  scoreboard: LiveScoreboardState
): {
  shouldProcess: boolean;
  reason?: string;
  motion: LionMotionState;
  spokenLineHe?: string;
  spokenLineEn?: string;
  effect?: StructuredEffectDescriptor;
  isBigEffect: boolean;
} {
  if (processedEventIds.has(event.id)) {
    return {
      shouldProcess: false,
      reason: 'duplicate_event_id',
      motion: 'sit_breathe',
      isBigEffect: false,
    };
  }

  // Victory / End priority
  if (event.type === 'victory_verified') {
    if (!event.verified || !scoreboard.connected) {
      return {
        shouldProcess: true,
        reason: 'waiting_for_verified_score',
        motion: 'look_at_scoreboard',
        spokenLineHe: 'סיימנו את הזמן, ממתין לאימות התוצאה הסופית.',
        spokenLineEn: 'Time is up, waiting for final score verification.',
        isBigEffect: false,
      };
    }
    return {
      shouldProcess: true,
      motion: 'stand_and_celebrate',
      spokenLineHe: 'ניצחון מאומת לבית! שאגה גדולה לכל התומכים שלנו!',
      spokenLineEn: 'Verified victory for the house! Huge roar for all our supporters!',
      effect: {
        id: `eff-win-${event.id}`,
        name: 'הבזק קיר ניצחון זהב־ענבר',
        color: event.teamColor || '#F59E0B',
        zone: 'wall_led',
        intensity: 95,
        durationMs: 4500,
        soundCue: 'victory_roar_chime',
        associatedTrigger: 'victory_verified',
      },
      isBigEffect: true,
    };
  }

  const isBigEffectType: BattleEventType[] = [
    'big_gift',
    'glove_activated',
    'multiplier_x3',
    'multiplier_x5',
    'lead_change',
    'snipe_detected',
  ];
  const isBig = isBigEffectType.includes(event.type);

  if (isBig && nowMs - lastBigEffectTimestampMs < bigEffectCooldownMs) {
    // Cooldown active: downgrade to subtle visual nod without heavy duplicate overlay
    return {
      shouldProcess: true,
      reason: 'cooldown_downgraded',
      motion: 'small_nod_thanks',
      isBigEffect: false,
    };
  }

  switch (event.type) {
    case 'tap_burst':
    case 'like_burst':
      return {
        shouldProcess: true,
        motion: 'blink_chat_glance',
        // Visual only — no speech for taps/likes
        effect: {
          id: `eff-tap-${event.id}`,
          name: 'העלאת עוצמת תאורת קיר עדינה',
          color: '#38BDF8',
          zone: 'wall_led',
          intensity: 35,
          durationMs: 1800,
          associatedTrigger: event.type,
        },
        isBigEffect: false,
      };

    case 'rose_gift':
      return {
        shouldProcess: true,
        motion: 'small_nod_thanks',
        spokenLineHe: event.senderName ? `תודה על הוורד, ${event.senderName}.` : 'תודה על הוורד.',
        spokenLineEn: event.senderName ? `Thanks for the rose, ${event.senderName}.` : 'Thanks for the rose.',
        effect: {
          id: `eff-rose-${event.id}`,
          name: 'ניצוץ ורד בשולי המסך',
          color: '#F43F5E',
          zone: 'frame_edges',
          intensity: 45,
          durationMs: 2000,
          associatedTrigger: 'rose_gift',
        },
        isBigEffect: false,
      };

    case 'gift_streak':
      return {
        shouldProcess: true,
        motion: 'small_nod_thanks',
        spokenLineHe: event.senderName
          ? `תודה ל־${event.senderName} על רצף המתנות!`
          : 'תודה על רצף המתנות!',
        spokenLineEn: event.senderName
          ? `Thank you ${event.senderName} for the gift streak!`
          : 'Thanks for the gift streak!',
        effect: {
          id: `eff-streak-${event.id}`,
          name: 'הבזק זהב בשולי התמונה',
          color: '#F59E0B',
          zone: 'frame_edges',
          intensity: 65,
          durationMs: 2600,
          associatedTrigger: 'gift_streak',
        },
        isBigEffect: false,
      };

    case 'big_gift':
      return {
        shouldProcess: true,
        motion: 'stand_and_celebrate',
        spokenLineHe: event.senderName
          ? `וואו, מתנה ענקית מ־${event.senderName}! כל החדר נדלק!`
          : 'מתנה ענקית נכנסה לחדר!',
        spokenLineEn: event.senderName
          ? `Huge gift from ${event.senderName}! The studio lights up!`
          : 'Massive gift in the studio!',
        effect: {
          id: `eff-big-${event.id}`,
          name: 'אפקט קדמי + תאורת אולפן מלאה',
          color: '#F59E0B',
          zone: 'full_studio',
          intensity: 90,
          durationMs: 3800,
          soundCue: 'big_gift_horn',
          associatedTrigger: 'big_gift',
        },
        isBigEffect: true,
      };

    case 'glove_activated':
    case 'multiplier_x2':
    case 'multiplier_x3':
    case 'multiplier_x5':
      return {
        shouldProcess: true,
        motion: 'glove_power_pose',
        spokenLineHe: 'כפפת כוח ומכפיל פעילים עכשיו! זה הזמן ללחוץ!',
        spokenLineEn: 'Power glove and multiplier active right now! Push the score!',
        effect: {
          id: `eff-glove-${event.id}`,
          name: 'שכבת מכפיל חשמלי בשולי המסגרת',
          color: '#A855F7',
          zone: 'frame_edges',
          intensity: 85,
          durationMs: 3500,
          soundCue: 'multiplier_charge',
          associatedTrigger: event.type,
        },
        isBigEffect: true,
      };

    case 'final_seconds':
    case 'snipe_detected':
      return {
        shouldProcess: true,
        motion: 'look_at_scoreboard',
        spokenLineHe: event.senderName
          ? `שניות אחרונות! סנייפ של ${event.senderName} ברגע האמת!`
          : 'שניות אחרונות על השעון, לשמור על ההובלה!',
        spokenLineEn: event.senderName
          ? `Final seconds! Clutch snipe by ${event.senderName}!`
          : 'Final seconds on the clock, hold the line!',
        effect: {
          id: `eff-snipe-${event.id}`,
          name: 'דופק מתח שניות סיום',
          color: '#EF4444',
          zone: 'frame_edges',
          intensity: 80,
          durationMs: 3000,
          associatedTrigger: event.type,
        },
        isBigEffect: true,
      };

    default:
      return {
        shouldProcess: true,
        motion: 'head_tilt_listen',
        isBigEffect: false,
      };
  }
}

/**
 * Deduplicates learned pattern cards by situationKey + hostHandle so re-ingesting
 * the same battle source never duplicates cards.
 */
export function mergeLearnedPatternCards(
  existing: LearnedPatternCard[],
  incoming: LearnedPatternCard[]
): LearnedPatternCard[] {
  const map = new Map<string, LearnedPatternCard>();
  for (const card of existing) {
    map.set(`${card.hostHandle.toLowerCase()}::${card.situationKey}`, { ...card });
  }

  for (const inc of incoming) {
    const key = `${inc.hostHandle.toLowerCase()}::${inc.situationKey}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { ...inc });
    } else {
      const mergedSources = Array.from(new Set([...prev.sourceIds, ...inc.sourceIds]));
      const mergedTimestamps = Array.from(new Set([...prev.timestamps, ...inc.timestamps]));
      map.set(key, {
        ...prev,
        sourceIds: mergedSources,
        timestamps: mergedTimestamps,
        battleOccurrences: mergedSources.length,
      });
    }
  }

  return Array.from(map.values());
}
