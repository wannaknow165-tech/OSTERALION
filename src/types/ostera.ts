export type Language = 'he' | 'en';

export type ClaimOrigin = 'observed' | 'heard' | 'inferred';

export type SourceInputType = 'video_file' | 'audio_file' | 'media_url' | 'tiktok_live_connector';

export interface BattleLearningSource {
  id: string;
  title: string;
  hostHandle: string;
  opponentHandle: string;
  inputType: SourceInputType;
  urlOrPath: string;
  hasAudio: boolean;
  hasVideo: boolean;
  hasEvents: boolean;
  status: 'ready' | 'ingesting' | 'paused' | 'completed';
  progressPct: number;
  lastTimestampSec: number;
  durationSec: number;
  isDemoSample?: boolean;
  speakerMap: {
    host: string;
    opponent: string;
    crowd: string;
  };
  uncertainSegmentsCount: number;
  createdAt: string;
}

export interface TranscriptSegment {
  id: string;
  sourceId: string;
  timestampSec: number;
  speaker: 'host' | 'opponent' | 'crowd' | 'uncertain';
  language: Language;
  text: string;
  addressedToHost: boolean;
  questionIntent?: string;
  hostResponse?: string;
  tone?: string;
  waitBeforeSpeakMs: number;
  choseSilence: boolean;
  visualGesture?: string; // empty if audio-only
  effectTiming?: string;
  claimOrigin: ClaimOrigin; // נצפתה (observed) | נשמעה (heard) | הוסקה (inferred)
}

export interface LearnedPatternCard {
  id: string;
  hostHandle: string;
  situationKey: string;
  sourceIds: string[];
  timestamps: string[];
  language: Language;
  whatHappened: string;
  howHostReacted: string;
  lionAdaptationHe: string;
  lionAdaptationEn: string;
  tone: string;
  waitBeforeSpeakMs: number;
  visualGesture: string; // empty if audio-only source
  claimOrigin: ClaimOrigin;
  battleOccurrences: number;
}

export interface HostStyleProfile {
  hostHandle: string;
  sentenceLength: 'קצרים וחדים' | 'בינוניים' | 'מפורטים';
  humorStyle: 'הומור יבש' | 'אנרגטי ומתלהב' | 'ממלכתי ורגוע';
  smallGiftReaction: string;
  victoryCelebration: string;
  silencePolicy: string;
  defaultWaitMs: number;
  preferredColors: {
    hostTeam: string;
    opponentTeam: string;
  };
}

export type MemoryScope = 'this_battle' | 'tonight' | 'permanent';

export type MemoryOriginType =
  | 'recording_example'   // דוגמה מהקלטה
  | 'openai_suggested'    // תשובה ש־OpenAI הציע
  | 'live_battle_fact'    // עובדה מהשידור הנוכחי
  | 'operator_rule';      // כלל שהמפעיל קבע

export interface MemoryRuleEntry {
  id: string;
  hostHandle: string;
  battleId?: string;
  sessionDate?: string;
  scope: MemoryScope;
  originType: MemoryOriginType;
  intentKeywordsHe: string[];
  intentKeywordsEn: string[];
  triggerQuestionHe: string;
  triggerQuestionEn: string;
  approvedResponseHe: string;
  approvedResponseEn: string;
  exactWording: boolean;
  preservedWords: string[];
  pronunciationNotes?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeachMeCard {
  id: string;
  hostHandle: string;
  viewerName: string;
  questionText: string;
  language: Language;
  provisionalAnswerGiven: string;
  timestamp: string;
  resolved: boolean;
}

export type LionIdleId =
  | 'sit_breathe'
  | 'blink_chat_glance'
  | 'head_tilt_listen'
  | 'calm_return_chair';

export type LionMotionState =
  | LionIdleId
  | 'look_at_scoreboard'
  | 'speaking_active'
  | 'stand_and_celebrate'
  | 'stand_look_left'
  | 'glove_power_pose'
  | 'small_nod_thanks';

export type VideoProviderMode = 'live_ai' | 'backup_video' | 'simulation';

export type BattleEventType =
  | 'battle_start'
  | 'battle_end'
  | 'victory_verified'
  | 'tap_burst'
  | 'like_burst'
  | 'share_batch'
  | 'rose_gift'
  | 'gift_streak'
  | 'big_gift'
  | 'glove_activated'
  | 'multiplier_x2'
  | 'multiplier_x3'
  | 'multiplier_x5'
  | 'lead_change'
  | 'final_seconds'
  | 'snipe_detected';

export interface BattleEvent {
  id: string;
  source: 'tiktok_live' | 'boostera_bridge' | 'operator_manual' | 'test_runner';
  type: BattleEventType;
  timestamp: string;
  room: string;
  battleId: string;
  senderName?: string;
  giftName?: string;
  count?: number;
  teamColor?: string;
  verified: boolean;
  metadata?: Record<string, unknown>;
}

export interface StructuredEffectDescriptor {
  id: string;
  name: string;
  color: string;
  zone: 'wall_led' | 'frame_edges' | 'foreground_overlay' | 'full_studio';
  intensity: number; // 0-100
  durationMs: number;
  soundCue?: string;
  associatedTrigger?: BattleEventType | 'custom_ai';
  isHeavyClipPending?: boolean;
  savedForReuse?: boolean;
}

export interface LiveScoreboardState {
  connected: boolean;
  battleId: string;
  room: string;
  hostHandle: string;
  opponentHandle: string;
  hostScore: number;
  opponentScore: number;
  timeRemainingSec: number;
  activeMultiplier: 1 | 2 | 3 | 5;
  gloveActive: boolean;
  topSupporterName?: string;
  verifiedWinner?: 'host' | 'opponent' | null;
  lastUpdated: string;
}

export interface ConversationTurn {
  id: string;
  responseId: string; // shared clock response ID
  battleId: string;
  viewerName: string;
  questionText: string;
  language: Language;
  timestamp: string;
  answerText: string;
  originType: MemoryOriginType;
  matchedRuleId?: string;
  matchedCardIds: string[];
  motionTriggered: LionMotionState;
  effectTriggered?: StructuredEffectDescriptor;
  audioLatencyMs: number;
  effectLatencyMs: number;
  directorLatencyMs: number;
  requiresOperatorTeach?: boolean;
  queuedPendingCompletion?: boolean;
  promotedToPermanent?: boolean;
}

export interface DirectorCommandLog {
  id: string;
  timestamp: string;
  instructionHe: string;
  instructionEn: string;
  motionState: LionMotionState;
  commandToFrameMs: number;
  identityDeviationNote: string;
  motionDeviationNote: string;
  lipSyncDeviationNote: string;
  providerMode: VideoProviderMode;
}

export interface TestBattleReport {
  runId: string;
  startedAt: string;
  completedAt: string;
  durationSimulatedSec: number;
  totalDirectQuestions: number;
  questionsHandledCount: number;
  clarificationsRequestedCount: number;
  unverifiedScoreAnnouncements: number;
  duplicateEffectsTriggered: number;
  avgQuestionToVoiceMs: number;
  avgEventToEffectMs: number;
  avgDirectorToFrameMs: number;
  realProviderChecks: string[];
  simulatedChecks: string[];
  stepLogs: Array<{
    stepNumber: number;
    timeMarker: string;
    inputDescription: string;
    lionResponse: string;
    originLabel: string;
    motionAndEffect: string;
    latencyMs: number;
    passed: boolean;
  }>;
}
