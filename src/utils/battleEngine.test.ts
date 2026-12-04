import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLiveBattleAnswer,
  classifyQuestionIntent,
  detectLanguage,
  evaluateBattleEventTrigger,
  findMatchingOperatorRule,
  mergeLearnedPatternCards,
  selectNextIdleMotion,
} from './battleEngine';
import {
  BattleEvent,
  LearnedPatternCard,
  LiveScoreboardState,
  MemoryRuleEntry,
} from '../types/ostera';

test('detectLanguage identifies Hebrew and English inputs accurately', () => {
  assert.equal(detectLanguage('אריה, מי מוביל עכשיו?'), 'he');
  assert.equal(detectLanguage('Lion, who is leading right now?'), 'en');
});

test('buildLiveBattleAnswer never fabricates score when scoreboard is disconnected', () => {
  const disconnectedBoard: LiveScoreboardState = {
    connected: false,
    battleId: 'battle-101',
    room: '@leo_arena',
    hostHandle: '@leo_king',
    opponentHandle: '@alpha_wolf',
    hostScore: 14200,
    opponentScore: 9800,
    timeRemainingSec: 120,
    activeMultiplier: 1,
    gloveActive: false,
    lastUpdated: new Date().toISOString(),
  };

  const heAns = buildLiveBattleAnswer('live_score_query', 'he', disconnectedBoard);
  assert.equal(heAns.answerText, 'אני עוד לא רואה את הניקוד אצלי.');
  assert.equal(heAns.needsClarification, true);

  const enAns = buildLiveBattleAnswer('live_score_query', 'en', disconnectedBoard);
  assert.equal(enAns.answerText, "I don't see the live score on my board yet.");
  assert.equal(enAns.needsClarification, true);
});

test('buildLiveBattleAnswer reports verified live score when connected', () => {
  const connectedBoard: LiveScoreboardState = {
    connected: true,
    battleId: 'battle-101',
    room: '@leo_arena',
    hostHandle: '@leo_king',
    opponentHandle: '@alpha_wolf',
    hostScore: 18500,
    opponentScore: 12000,
    timeRemainingSec: 85,
    activeMultiplier: 2,
    gloveActive: true,
    lastUpdated: new Date().toISOString(),
  };

  const heAns = buildLiveBattleAnswer('live_score_query', 'he', connectedBoard);
  assert.equal(heAns.needsClarification, false);
  assert.equal(heAns.motion, 'look_at_scoreboard');
  assert.ok(heAns.answerText.includes('18,500'));
  assert.ok(heAns.answerText.includes('@alpha_wolf'));
});

test('findMatchingOperatorRule matches rephrased questions across Hebrew and English and respects host/battle scope', () => {
  const rules: MemoryRuleEntry[] = [
    {
      id: 'rule-prize-1',
      hostHandle: '@leo_king',
      battleId: 'battle-101',
      sessionDate: '2026-11-21',
      scope: 'permanent',
      originType: 'operator_rule',
      intentKeywordsHe: ['פרס', 'מנצח', 'ערב'],
      intentKeywordsEn: ['prize', 'reward', 'winner', 'tonight'],
      triggerQuestionHe: 'אריה מה הפרס למנצח הערב?',
      triggerQuestionEn: 'Lion what is the prize tonight?',
      approvedResponseHe: 'הפרס הערב הוא אוזניות גיימינג מוזהבות לתומך המוביל!',
      approvedResponseEn: 'Tonight the top supporter wins golden gaming headphones!',
      exactWording: true,
      preservedWords: ['אוזניות גיימינג מוזהבות'],
      active: true,
      createdAt: '2026-11-21T10:00:00Z',
      updatedAt: '2026-11-21T10:05:00Z',
    },
    {
      id: 'rule-battle-scoped',
      hostHandle: '@leo_king',
      battleId: 'battle-999', // different battle
      sessionDate: '2026-11-21',
      scope: 'this_battle',
      originType: 'operator_rule',
      intentKeywordsHe: ['חוק מיוחד'],
      intentKeywordsEn: ['special rule'],
      triggerQuestionHe: 'מה החוק המיוחד?',
      triggerQuestionEn: 'What is the special rule?',
      approvedResponseHe: 'רק לבאטל 999',
      approvedResponseEn: 'Only for battle 999',
      exactWording: true,
      preservedWords: [],
      active: true,
      createdAt: '2026-11-21T10:00:00Z',
      updatedAt: '2026-11-21T10:05:00Z',
    },
  ];

  // Match in Hebrew with different phrasing
  const matchHe = findMatchingOperatorRule(
    'תגיד אריה איזה פרס מקבלים הערב?',
    '@leo_king',
    'battle-101',
    '2026-11-21',
    rules
  );
  assert.ok(matchHe);
  assert.equal(matchHe.id, 'rule-prize-1');

  // Match in English (second language)
  const matchEn = findMatchingOperatorRule(
    'Hey Lion, what reward does the winner get tonight?',
    '@leo_king',
    'battle-101',
    '2026-11-21',
    rules
  );
  assert.ok(matchEn);
  assert.equal(matchEn.id, 'rule-prize-1');

  // Wrong host handle should not match
  const wrongHost = findMatchingOperatorRule(
    'מה הפרס הערב?',
    '@other_host',
    'battle-101',
    '2026-11-21',
    rules
  );
  assert.equal(wrongHost, null);

  // Scoped to another battle should not match
  const wrongBattle = findMatchingOperatorRule(
    'מה החוק המיוחד?',
    '@leo_king',
    'battle-101',
    '2026-11-21',
    rules
  );
  assert.equal(wrongBattle, null);
});

test('selectNextIdleMotion never repeats the same idle consecutively', () => {
  let current: 'sit_breathe' | 'blink_chat_glance' | 'head_tilt_listen' | 'calm_return_chair' = 'sit_breathe';
  for (let i = 0; i < 12; i++) {
    const { nextIdle, durationMs } = selectNextIdleMotion(current, i);
    assert.notEqual(nextIdle, current);
    assert.ok(durationMs >= 3400 && durationMs <= 5200);
    current = nextIdle;
  }
});

test('evaluateBattleEventTrigger prevents duplicate event execution and respects cooldowns', () => {
  const board: LiveScoreboardState = {
    connected: true,
    battleId: 'battle-101',
    room: '@leo_arena',
    hostHandle: '@leo_king',
    opponentHandle: '@alpha_wolf',
    hostScore: 20000,
    opponentScore: 15000,
    timeRemainingSec: 10,
    activeMultiplier: 1,
    gloveActive: false,
    lastUpdated: new Date().toISOString(),
  };

  const processed = new Set<string>();
  const evt: BattleEvent = {
    id: 'evt-big-gift-1',
    source: 'tiktok_live',
    type: 'big_gift',
    timestamp: new Date().toISOString(),
    room: '@leo_arena',
    battleId: 'battle-101',
    senderName: 'Dana_VIP',
    verified: true,
  };

  const firstEval = evaluateBattleEventTrigger(evt, processed, 0, 5000, 10000, board);
  assert.equal(firstEval.shouldProcess, true);
  assert.equal(firstEval.isBigEffect, true);
  assert.ok(firstEval.effect);
  processed.add(evt.id);

  // Re-sending same event after reconnect must not re-trigger
  const duplicateEval = evaluateBattleEventTrigger(evt, processed, 10000, 5000, 11000, board);
  assert.equal(duplicateEval.shouldProcess, false);
  assert.equal(duplicateEval.reason, 'duplicate_event_id');
});

test('mergeLearnedPatternCards deduplicates repeated ingestion of the same source', () => {
  const cardA: LearnedPatternCard = {
    id: 'card-1',
    hostHandle: '@leo_king',
    situationKey: 'score_inquiry_calm',
    sourceIds: ['src-1'],
    timestamps: ['01:14'],
    language: 'he',
    whatHappened: 'צופה שאלה מי מוביל באמצע הקרב',
    howHostReacted: 'המנחה הסתכל למעלה וענה במשפט קצר עם הפער',
    lionAdaptationHe: 'מבט ללוח הניקוד ותשובה במשפט אחד חד',
    lionAdaptationEn: 'Glance at scoreboard and answer in one sharp sentence',
    tone: 'בטוח וממוקד',
    waitBeforeSpeakMs: 350,
    visualGesture: 'הפניית מבט ללוח הניקוד למעלה',
    claimOrigin: 'observed',
    battleOccurrences: 1,
  };

  // Re-ingesting src-1 should keep battleOccurrences at 1
  const mergedSame = mergeLearnedPatternCards([cardA], [cardA]);
  assert.equal(mergedSame.length, 1);
  assert.equal(mergedSame[0].battleOccurrences, 1);

  // Ingesting src-2 with same situationKey increments battleOccurrences to 2
  const cardFromSrc2: LearnedPatternCard = {
    ...cardA,
    sourceIds: ['src-2'],
    timestamps: ['02:40'],
  };
  const mergedTwo = mergeLearnedPatternCards(mergedSame, [cardFromSrc2]);
  assert.equal(mergedTwo.length, 1);
  assert.equal(mergedTwo[0].battleOccurrences, 2);
});
