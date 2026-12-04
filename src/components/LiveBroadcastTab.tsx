import React, { useState } from 'react';
import {
  BattleEvent,
  BattleEventType,
  ConversationTurn,
  DirectorCommandLog,
  LionMotionState,
  LiveScoreboardState,
  MemoryOriginType,
  MemoryScope,
  StructuredEffectDescriptor,
  TeachMeCard,
  TestBattleReport,
  VideoProviderMode,
} from '../types/ostera';
import { LionStage9x16 } from './LionStage9x16';
import {
  Send,
  Mic,
  VolumeX,
  Volume2,
  Sparkles,
  Square,
  CheckCircle2,
  AlertTriangle,
  Play,
  RefreshCw,
  Sliders,
  BookmarkPlus,
  Edit3,
  Clock,
  Trophy,
  Flame,
  Gift,
  Hand,
  Zap,
} from 'lucide-react';

interface LiveBroadcastTabProps {
  activeHostHandle: string;
  scoreboard: LiveScoreboardState;
  conversationTurns: ConversationTurn[];
  teachMeCards: TeachMeCard[];
  directorLogs: DirectorCommandLog[];
  motionState: LionMotionState;
  isSpeaking: boolean;
  currentSpokenText: string;
  currentResponseId: string;
  activeEffect: StructuredEffectDescriptor | null;
  videoMode: VideoProviderMode;
  externalAudioFaceSyncSupported: boolean;
  openaiConnected: boolean;
  isMuted: boolean;
  effectsDisabled: boolean;
  fullStopActive: boolean;
  liveFramesRatioPct: number;
  latestTestReport: TestBattleReport | null;
  isRunningAcceptanceTest: boolean;
  generatedVideoUrl: string | null;
  isGeneratingVideo: boolean;
  videoGenError: string | null;
  isTranscribingVoice: boolean;
  onAskQuestion: (viewerName: string, questionText: string) => Promise<void>;
  onVoiceAskQuestion: (audioBase64: string, mimeType: string, viewerName: string) => Promise<void>;
  onGenerateOmniVideoClip: (promptHe: string, promptEn: string, motion: LionMotionState) => Promise<void>;
  onClearGeneratedVideo: () => void;
  onDispatchEvent: (type: BattleEventType, senderName?: string, verified?: boolean) => Promise<void>;
  onToggleScoreboardConnection: (connected: boolean) => Promise<void>;
  onStartNewBattleSession: () => Promise<void>;
  onSaveCorrectionOrTeach: (payload: {
    scope: MemoryScope;
    triggerQuestionHe: string;
    triggerQuestionEn: string;
    approvedResponseHe: string;
    approvedResponseEn: string;
    exactWording: boolean;
    teachCardId?: string;
    turnIdToPromote?: string;
  }) => Promise<void>;
  onSendDirectorCommand: (instructionHe: string, instructionEn: string, motion?: LionMotionState) => Promise<void>;
  onToggleMute: () => void;
  onToggleEffectsDisabled: () => void;
  onFullStop: () => void;
  onUpdateConnections: (updates: {
    openaiConnected?: boolean;
    odysseyVideoMode?: VideoProviderMode;
    externalAudioFaceSyncSupported?: boolean;
  }) => Promise<void>;
  onRunAcceptanceTestBattle: () => Promise<void>;
}

const ORIGIN_LABELS: Record<MemoryOriginType, { label: string; style: string }> = {
  operator_rule: {
    label: 'כלל מפעיל / תשובה קבועה',
    style: 'text-amber-300',
  },
  live_battle_fact: {
    label: 'עובדה מהשידור הנוכחי (לוח ניקוד)',
    style: 'text-emerald-300',
  },
  openai_suggested: {
    label: 'תשובת AI חיה (Gemini / OpenAI + 3 כרטיסי דוגמה)',
    style: 'text-sky-300',
  },
  recording_example: {
    label: 'דוגמה מהקלטת באטל / גיבוי מקומי',
    style: 'text-purple-300',
  },
};

export const LiveBroadcastTab: React.FC<LiveBroadcastTabProps> = ({
  activeHostHandle,
  scoreboard,
  conversationTurns,
  teachMeCards,
  directorLogs,
  motionState,
  isSpeaking,
  currentSpokenText,
  currentResponseId,
  activeEffect,
  videoMode,
  externalAudioFaceSyncSupported,
  openaiConnected,
  isMuted,
  effectsDisabled,
  fullStopActive,
  liveFramesRatioPct,
  latestTestReport,
  isRunningAcceptanceTest,
  generatedVideoUrl,
  isGeneratingVideo,
  videoGenError,
  isTranscribingVoice,
  onAskQuestion,
  onVoiceAskQuestion,
  onGenerateOmniVideoClip,
  onClearGeneratedVideo,
  onDispatchEvent,
  onToggleScoreboardConnection,
  onStartNewBattleSession,
  onSaveCorrectionOrTeach,
  onSendDirectorCommand,
  onToggleMute,
  onToggleEffectsDisabled,
  onFullStop,
  onUpdateConnections,
  onRunAcceptanceTestBattle,
}) => {
  const [viewerName, setViewerName] = useState('Maya_Live');
  const [questionInput, setQuestionInput] = useState('');
  const [formError, setFormError] = useState('');

  // Push-to-talk Microphone recorder state (for "כל מה שאני יודע זה לדבר")
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const audioChunksRef = React.useRef<Blob[]>([]);

  // Inline correction ("תקן וזכור") drawer state
  const [correctingTurnId, setCorrectingTurnId] = useState<string | null>(null);
  const [correctionTextHe, setCorrectionTextHe] = useState('');
  const [correctionTextEn, setCorrectionTextEn] = useState('');
  const [correctionScope, setCorrectionScope] = useState<MemoryScope>('permanent');
  const [correctionExact, setCorrectionExact] = useState(true);

  // "Teach Me" card input state
  const [teachAnswers, setTeachAnswers] = useState<Record<string, { he: string; en: string; scope: MemoryScope }>>({});

  // Custom Director input state
  const [customDirectorHe, setCustomDirectorHe] = useState('');

  const handleToggleMicRecording = async () => {
    if (isRecordingMic) {
      mediaRecorderRef.current?.stop();
      setIsRecordingMic(false);
      return;
    }

    setFormError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = reader.result as string;
          const base64 = dataUrl.split(',')[1];
          if (base64) {
            await onVoiceAskQuestion(
              base64,
              recorder.mimeType || 'audio/webm',
              viewerName.trim() || 'Voice_Operator'
            );
          }
        };
        reader.readAsDataURL(audioBlob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingMic(true);
    } catch {
      setFormError('לא ניתן לגשת למיקרופון בדפדפן — ודא שהרשאת המיקרופון פתוחה או השתמש בכפתורי הדיבור המהירים.');
    }
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionInput.trim()) {
      setFormError('נא להזין שאלה מהצופה (בעברית או באנגלית) או לדבר למיקרופון.');
      return;
    }
    setFormError('');
    const q = questionInput.trim();
    setQuestionInput('');
    await onAskQuestion(viewerName.trim() || 'Viewer_Live', q);
  };

  const handleOpenCorrection = (turn: ConversationTurn) => {
    setCorrectingTurnId(turn.id);
    setCorrectionTextHe(turn.language === 'he' ? turn.answerText : '');
    setCorrectionTextEn(turn.language === 'en' ? turn.answerText : '');
    setCorrectionScope('permanent');
  };

  const handleConfirmCorrection = async (turn: ConversationTurn) => {
    const he = correctionTextHe.trim() || correctionTextEn.trim();
    const en = correctionTextEn.trim() || correctionTextHe.trim();
    if (!he) return;
    await onSaveCorrectionOrTeach({
      scope: correctionScope,
      triggerQuestionHe: turn.questionText,
      triggerQuestionEn: turn.questionText,
      approvedResponseHe: he,
      approvedResponseEn: en,
      exactWording: correctionExact,
      turnIdToPromote: turn.id,
    });
    setCorrectingTurnId(null);
  };

  const unresolvedTeachCards = teachMeCards.filter((c) => !c.resolved);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left/Right Column 1: 9:16 Lion Broadcast Stage (4 cols on desktop) */}
      <div className="lg:col-span-4 flex flex-col items-center">
        <LionStage9x16
          motionState={motionState}
          isSpeaking={isSpeaking}
          currentSpokenText={currentSpokenText}
          currentResponseId={currentResponseId}
          activeEffect={activeEffect}
          scoreboard={scoreboard}
          videoMode={videoMode}
          externalAudioFaceSyncSupported={externalAudioFaceSyncSupported}
          isMuted={isMuted}
          effectsDisabled={effectsDisabled}
          liveFramesRatioPct={liveFramesRatioPct}
          generatedVideoUrl={generatedVideoUrl}
          isGeneratingVideo={isGeneratingVideo}
          videoGenError={videoGenError}
          onTriggerDirectorPreset={(he, en, motion) => onSendDirectorCommand(he, en, motion)}
          onGenerateOmniVideoClip={onGenerateOmniVideoClip}
          onClearGeneratedVideo={onClearGeneratedVideo}
        />

        {/* Safety & Broadcast Master Controls (שקט, השבתת אפקטים, עצירה מלאה) */}
        <div className="w-full max-w-[360px] mt-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
          <div className="text-xs font-semibold text-slate-300 mb-2">בקרת חירום ושידור חי</div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className={`px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                isMuted
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{isMuted ? 'בטל שקט' : 'שקט קול'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleEffectsDisabled}
              className={`px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                effectsDisabled
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{effectsDisabled ? 'אפקטים כבויים' : 'השבת אפקטים'}</span>
            </button>

            <button
              type="button"
              onClick={onFullStop}
              className={`px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                fullStopActive
                  ? 'bg-rose-600 text-white border-rose-500'
                  : 'bg-rose-950/80 text-rose-200 border-rose-800 hover:bg-rose-900'
              }`}
            >
              <Square className="w-3.5 h-3.5" />
              <span>עצירה מלאה</span>
            </button>
          </div>
        </div>
      </div>

      {/* Center & Control Column (8 cols on desktop) */}
      <div className="lg:col-span-8 space-y-5">
        {/* 1. Target Scenario & Viewer Question Input Bar */}
        <section className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                פנייה חיה לאריה · תמלול, הקשר ומענה דו־לשוני (עברית / English)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                שמע שאלה, שלוף הקשר ו־3 כרטיסי דוגמה למנחה <span className="font-mono text-amber-300">{activeHostHandle}</span>, השמע תשובה בערוץ מופרד והנע את האריה
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleScoreboardConnection(!scoreboard.connected)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  scoreboard.connected
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60 hover:bg-emerald-900/50'
                    : 'bg-rose-950/60 text-rose-300 border-rose-700/60 hover:bg-rose-900/50'
                }`}
              >
                {scoreboard.connected ? 'לוח ניקוד: מחובר ועדכני' : 'לוח ניקוד: חסר / מנותק'}
              </button>

              <button
                type="button"
                onClick={onStartNewBattleSession}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors whitespace-nowrap"
              >
                פתח סשן באטל חדש
              </button>
            </div>
          </div>

          {/* Preset Target Scenario Quick Triggers (Section 1) */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="text-xs text-slate-400">תרחישי יעד מהירים:</span>
            <button
              type="button"
              onClick={() => onAskQuestion('Yael_Viewer', 'אריה, מי מוביל?')}
              className="px-2.5 py-1 text-xs rounded-md bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 transition-colors"
            >
              ״אריה, מי מוביל?״ (עברית)
            </button>
            <button
              type="button"
              onClick={() => onAskQuestion('Chris_NYC', 'Lion, who is leading right now and how much time is left?')}
              className="px-2.5 py-1 text-xs rounded-md bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 transition-colors"
            >
              &ldquo;Lion, who is leading right now?&rdquo; (English)
            </button>
            <button
              type="button"
              onClick={() => onAskQuestion('Noa_Live', 'אריה, מה הפרס למנצח הערב?')}
              className="px-2.5 py-1 text-xs rounded-md bg-slate-800 hover:bg-slate-700 text-purple-300 border border-slate-700 transition-colors"
            >
              שאלה שרק המפעיל יודע (״מה הפרס הערב?״)
            </button>
            <button
              type="button"
              onClick={() => onAskQuestion('Dan_VIP', 'אריה, מה הסיסמה של החדר שלנו?')}
              className="px-2.5 py-1 text-xs rounded-md bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 transition-colors"
            >
              שאלה עם תשובה קבועה (״מה הסיסמה?״)
            </button>
          </div>

          <form onSubmit={handleSubmitQuestion} className="flex flex-col sm:flex-row gap-2.5">
            <div className="sm:w-36 shrink-0">
              <label htmlFor="viewer-name-input" className="sr-only">
                שם הצופה
              </label>
              <input
                id="viewer-name-input"
                type="text"
                value={viewerName}
                onChange={(e) => setViewerName(e.target.value)}
                placeholder="שם הצופה"
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex-1">
              <label htmlFor="viewer-question-input" className="sr-only">
                שאלה לאריה בעברית או באנגלית
              </label>
              <input
                id="viewer-question-input"
                type="text"
                value={questionInput}
                onChange={(e) => {
                  setQuestionInput(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="דבר למיקרופון או הקלד פנייה לאריה (עברית / English)..."
                className="w-full px-3.5 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <button
              type="button"
              disabled={isTranscribingVoice}
              onClick={handleToggleMicRecording}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                isRecordingMic
                  ? 'bg-rose-600 text-white border-rose-500'
                  : 'bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-200 border-emerald-600/50'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>
                {isTranscribingVoice
                  ? 'מתמלל ועונה ב־Gemini...'
                  : isRecordingMic
                  ? 'עצור ושלח דיבור'
                  : 'דבר לאריה (מיקרופון חי)'}
              </span>
            </button>

            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>שלח פנייה</span>
            </button>
          </form>

          {formError && (
            <p role="alert" className="text-xs text-rose-400 mt-2">
              {formError}
            </p>
          )}
        </section>

        {/* 2. Live Battle Events & Pace Triggers Bar (Section 1 & 5) */}
        <section className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                אירועי באטל בזמן אמת (TikTok LIVE / BOOSTERA Bridge)
              </h3>
              <p className="text-xs text-slate-400">
                טאפים ולייקים מקבלים תגובה חזותית ושתיקה פעילה; סיום מאומת מפעיל קימה מהכיסא והדלקת קיר הקבוצה
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400">
              מזהה באטל: {scoreboard.battleId}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
            <button
              type="button"
              onClick={() => onDispatchEvent('tap_burst')}
              className="p-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-right transition-colors"
            >
              <div className="flex items-center justify-between text-sky-400 mb-1">
                <span className="text-xs font-semibold">רצף TAP / לייקים</span>
                <Hand className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11px] text-slate-400">שתיקה + אור קיר עדין</p>
            </button>

            <button
              type="button"
              onClick={() => onDispatchEvent('rose_gift', 'Shira_92')}
              className="p-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-right transition-colors"
            >
              <div className="flex items-center justify-between text-rose-400 mb-1">
                <span className="text-xs font-semibold">ורד בודד (+10)</span>
                <Gift className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11px] text-slate-400">הנהון קטן ותודה קצרה</p>
            </button>

            <button
              type="button"
              onClick={() => onDispatchEvent('gift_streak', 'Dana_VIP')}
              className="p-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-right transition-colors"
            >
              <div className="flex items-center justify-between text-amber-400 mb-1">
                <span className="text-xs font-semibold">סיום רצף מתנות</span>
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11px] text-slate-400">תודה אחת + הבזק זהב</p>
            </button>

            <button
              type="button"
              onClick={() => onDispatchEvent('big_gift', 'King_David')}
              className="p-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-right transition-colors"
            >
              <div className="flex items-center justify-between text-amber-300 mb-1">
                <span className="text-xs font-semibold">מתנה גדולה (+3K)</span>
                <Flame className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11px] text-slate-400">תנועת גוף ואפקט מלא</p>
            </button>

            <button
              type="button"
              onClick={() => onDispatchEvent('glove_activated', 'Dana_VIP')}
              className="p-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-right transition-colors"
            >
              <div className="flex items-center justify-between text-purple-400 mb-1">
                <span className="text-xs font-semibold">כפפה + מכפיל ×2</span>
                <Zap className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11px] text-slate-400">שכבת מכפיל חשמלי</p>
            </button>

            <button
              type="button"
              onClick={() => onDispatchEvent('victory_verified', undefined, true)}
              className="p-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 text-right transition-colors"
            >
              <div className="flex items-center justify-between text-amber-300 mb-1">
                <span className="text-xs font-bold">ניצחון מאומת!</span>
                <Trophy className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11px] text-amber-200/80">קימה מהכיסא + קיר זהב</p>
            </button>
          </div>
        </section>

        {/* 3. "Teach Me" Cards ("למד אותי") when viewer asks something only operator knows */}
        {unresolvedTeachCards.length > 0 && (
          <section className="p-5 rounded-xl bg-amber-950/30 border border-amber-500/40">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BookmarkPlus className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-amber-200">
                  כרטיסי ״למד אותי״ פתוחים למפעיל ({unresolvedTeachCards.length})
                </h3>
              </div>
              <span className="text-xs text-amber-300/80">
                שאלה על המנחה שרק המפעיל יודע — הזן תשובה לפעם הבאה (בעברית ובאנגלית)
              </span>
            </div>

            <div className="space-y-3">
              {unresolvedTeachCards.map((card) => {
                const draft = teachAnswers[card.id] || {
                  he: '',
                  en: '',
                  scope: 'permanent' as MemoryScope,
                };
                return (
                  <div
                    key={card.id}
                    className="p-3.5 rounded-lg bg-slate-950/90 border border-amber-500/30 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-100">
                        הצופה {card.viewerName} שאל/ה: &ldquo;{card.questionText}&rdquo;
                      </span>
                      <span className="text-slate-400">
                        תשובת ביניים שנאמרה: &ldquo;{card.provisionalAnswerGiven}&rdquo;
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={draft.he}
                        onChange={(e) =>
                          setTeachAnswers({
                            ...teachAnswers,
                            [card.id]: { ...draft, he: e.target.value },
                          })
                        }
                        placeholder="הזן תשובה בעברית (למשל: הפרס הערב הוא כובע חתום של האריה)"
                        className="px-3 py-1.5 text-xs rounded bg-slate-900 border border-slate-700 text-slate-100"
                      />
                      <input
                        type="text"
                        value={draft.en}
                        onChange={(e) =>
                          setTeachAnswers({
                            ...teachAnswers,
                            [card.id]: { ...draft, en: e.target.value },
                          })
                        }
                        placeholder="English answer (e.g., Tonight's prize is a signed Lion cap)"
                        className="px-3 py-1.5 text-xs rounded bg-slate-900 border border-slate-700 text-slate-100"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span>טווח שמירה:</span>
                        {(['this_battle', 'tonight', 'permanent'] as MemoryScope[]).map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() =>
                              setTeachAnswers({
                                ...teachAnswers,
                                [card.id]: { ...draft, scope: sc },
                              })
                            }
                            className={`px-2 py-1 rounded text-xs transition-colors ${
                              draft.scope === sc
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {sc === 'this_battle'
                              ? 'רק לבאטל הזה'
                              : sc === 'tonight'
                              ? 'רק הערב'
                              : 'קבוע'}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!draft.he.trim() && !draft.en.trim()) return;
                          onSaveCorrectionOrTeach({
                            scope: draft.scope,
                            triggerQuestionHe: card.questionText,
                            triggerQuestionEn: card.questionText,
                            approvedResponseHe: draft.he.trim() || draft.en.trim(),
                            approvedResponseEn: draft.en.trim() || draft.he.trim(),
                            exactWording: true,
                            teachCardId: card.id,
                          });
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
                      >
                        שמור וזכור לפעם הבאה
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. Conversation Feed, Cause of Reaction & Operator Correction ("תקן וזכור") */}
        <section className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                יומן תגובות האריה, מקור כל תשובה ותור פניות
              </h3>
              <p className="text-xs text-slate-400">
                המפעיל רואה מה גרם לאריה להגיב ויכול לתקן או להפוך תשובה מוצלחת לקבועה בלחיצה
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {conversationTurns.length} פניות מתועדות
            </span>
          </div>

          {conversationTurns.length === 0 ? (
            <div className="p-6 rounded-lg bg-slate-950 border border-slate-800/80 text-center">
              <p className="text-xs text-slate-400">
                טרם נשלחו פניות בסשן זה. לחץ על אחד מתרחישי היעד למעלה או שלח שאלה לאריה.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {conversationTurns.map((turn) => {
                const originMeta = ORIGIN_LABELS[turn.originType];
                const isEditing = correctingTurnId === turn.id;
                return (
                  <div
                    key={turn.id}
                    className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-200">{turn.viewerName}</span>
                        <span>·</span>
                        <span className="font-mono">{turn.language.toUpperCase()}</span>
                        <span>·</span>
                        <span className={originMeta.style}>{originMeta.label}</span>
                        {turn.queuedPendingCompletion && (
                          <>
                            <span>·</span>
                            <span className="text-amber-400 font-medium">
                              בתור להשלמה עם חזרת OpenAI
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
                        <span>קול: {turn.audioLatencyMs}ms</span>
                        <span>·</span>
                        <span>בימוי: {turn.directorLatencyMs}ms</span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-300">
                      <span className="text-slate-400">שאלה: </span>
                      <span className="font-medium">&ldquo;{turn.questionText}&rdquo;</span>
                    </div>

                    <div className="text-xs text-amber-200 bg-slate-900/90 p-2.5 rounded border border-slate-800">
                      <span className="text-slate-400">תשובת האריה: </span>
                      <span className="font-semibold">&ldquo;{turn.answerText}&rdquo;</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="text-[11px] text-slate-400">
                        <span>תנועה: </span>
                        <span className="font-mono text-slate-300">{turn.motionTriggered}</span>
                        {turn.matchedCardIds.length > 0 && (
                          <span className="mr-2">
                            · נשלפו {turn.matchedCardIds.length} כרטיסי דוגמה רלוונטיים
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {turn.originType === 'openai_suggested' && !turn.promotedToPermanent && (
                          <button
                            type="button"
                            onClick={() =>
                              onSaveCorrectionOrTeach({
                                scope: 'permanent',
                                triggerQuestionHe: turn.questionText,
                                triggerQuestionEn: turn.questionText,
                                approvedResponseHe: turn.answerText,
                                approvedResponseEn: turn.answerText,
                                exactWording: false,
                                turnIdToPromote: turn.id,
                              })
                            }
                            className="px-2.5 py-1 rounded text-xs font-medium bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700/50 transition-colors"
                          >
                            הפוך תשובה לקבועה בלחיצה
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setCorrectingTurnId(null) : handleOpenCorrection(turn)
                          }
                          className="px-2.5 py-1 rounded text-xs font-medium bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 flex items-center gap-1 transition-colors"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>תקן וזכור</span>
                        </button>
                      </div>
                    </div>

                    {/* Inline Correction Drawer */}
                    {isEditing && (
                      <div className="mt-2 p-3 rounded-lg bg-slate-900 border border-amber-500/40 space-y-2.5">
                        <div className="text-xs font-semibold text-amber-200">
                          תיקון תשובת האריה ושמירה בזיכרון המנחה ({activeHostHandle})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={correctionTextHe}
                            onChange={(e) => setCorrectionTextHe(e.target.value)}
                            placeholder="הנוסח המתוקן בעברית..."
                            className="px-3 py-1.5 text-xs rounded bg-slate-950 border border-slate-700 text-slate-100"
                          />
                          <input
                            type="text"
                            value={correctionTextEn}
                            onChange={(e) => setCorrectionTextEn(e.target.value)}
                            placeholder="Corrected wording in English..."
                            className="px-3 py-1.5 text-xs rounded bg-slate-950 border border-slate-700 text-slate-100"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-slate-400">תוקף התיקון:</span>
                            {(['this_battle', 'tonight', 'permanent'] as MemoryScope[]).map((sc) => (
                              <button
                                key={sc}
                                type="button"
                                onClick={() => setCorrectionScope(sc)}
                                className={`px-2 py-0.5 rounded text-xs ${
                                  correctionScope === sc
                                    ? 'bg-amber-500 text-slate-950 font-semibold'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {sc === 'this_battle'
                                  ? 'רק לבאטל הזה'
                                  : sc === 'tonight'
                                  ? 'רק הערב'
                                  : 'קבוע'}
                              </button>
                            ))}

                            <label className="flex items-center gap-1 text-slate-300 mr-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={correctionExact}
                                onChange={(e) => setCorrectionExact(e.target.checked)}
                              />
                              <span>נוסח מדויק</span>
                            </label>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setCorrectingTurnId(null)}
                              className="px-2.5 py-1 rounded text-xs bg-slate-800 text-slate-300"
                            >
                              ביטול
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmCorrection(turn)}
                              className="px-3 py-1 rounded text-xs font-semibold bg-amber-500 text-slate-950"
                            >
                              שמור תיקון וגבור על דוגמאות ישנות
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 5. Verification Suite & Fault-Tolerance Testing Panel (Section 7 Requirements 2, 4, 5) */}
        <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                מעבדת אימות גרסה עובדת (סעיף 7) · באטל בדיקה 4 דקות, ניתוק ספקים ובימוי חי
              </h3>
              <p className="text-xs text-slate-400">
                בדיקת 10/10 פניות בעברית ובאנגלית, 0 הכרזות ניקוד חסר, מעבר חלק לוידאו גיבוי ללא השמעה כפולה ודוח מדדים
              </p>
            </div>

            <button
              type="button"
              disabled={isRunningAcceptanceTest}
              onClick={onRunAcceptanceTestBattle}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {isRunningAcceptanceTest
                  ? 'מריץ באטל בדיקה של 4 דקות...'
                  : 'הרץ באטל בדיקה אוטומטי (4 דקות · 10 שאלות)'}
              </span>
            </button>
          </div>

          {/* Fault Tolerance & Provider Failover Controls (Section 7.5) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-xs font-semibold text-slate-200 mb-1">
                1. בדיקת ניתוק ספק וידאו (Odyssey Failover)
              </div>
              <p className="text-[11px] text-slate-400 mb-2">
                מעבר לנגן גיבוי מקומי באמצע שאלה שומר על קול האריה ולא משמיע תשובה פעמיים
              </p>
              <div className="flex items-center gap-1.5">
                {(['live_ai', 'backup_video', 'simulation'] as VideoProviderMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateConnections({ odysseyVideoMode: m })}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                      videoMode === m
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {m === 'live_ai' ? 'וידאו AI חי' : m === 'backup_video' ? 'נתק לגיבוי' : 'סימולציה'}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-xs font-semibold text-slate-200 mb-1">
                2. בדיקת ניתוק OpenAI ומענה גיבוי מקומי
              </div>
              <p className="text-[11px] text-slate-400 mb-2">
                בעת ניתוק, פנייה מקבלת תגובת גיבוי מקומית בשפת הפונה ונרשמת בתור להשלמה
              </p>
              <button
                type="button"
                onClick={() => onUpdateConnections({ openaiConnected: !openaiConnected })}
                className={`px-3 py-1 rounded text-xs font-medium border transition-colors ${
                  openaiConnected
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60'
                    : 'bg-rose-950/70 text-rose-200 border-rose-700'
                }`}
              >
                {openaiConnected ? 'OpenAI מחובר (לחץ לניתוק בדיקה)' : 'OpenAI מנותק — במצב גיבוי מקומי (לחץ לחיבור)'}
              </button>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-xs font-semibold text-slate-200 mb-1">
                3. הוראת בימוי חופשית באותו שוט
              </div>
              <div className="flex gap-1.5 mt-2">
                <input
                  type="text"
                  value={customDirectorHe}
                  onChange={(e) => setCustomDirectorHe(e.target.value)}
                  placeholder="למשל: האריה קם ומסתכל שמאלה..."
                  className="flex-1 px-2.5 py-1 text-xs rounded bg-slate-900 border border-slate-700 text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!customDirectorHe.trim()) return;
                    onSendDirectorCommand(customDirectorHe.trim(), customDirectorHe.trim());
                    setCustomDirectorHe('');
                  }}
                  className="px-2.5 py-1 rounded text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700"
                >
                  בצע
                </button>
              </div>
            </div>
          </div>

          {/* Director Logs & Deviation Metrics (Section 7.4) */}
          <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
            <div className="text-xs font-semibold text-slate-200 mb-2">
              יומן בדיקת שינויי בימוי חי ומדידת סטיות (זהות, תנועה וסנכרון פה)
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {directorLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2 rounded bg-slate-900/90 border border-slate-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono text-amber-300 ml-2">[{log.timestamp}]</span>
                    <span className="font-semibold text-slate-100">{log.instructionHe}</span>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {log.identityDeviationNote} · {log.motionDeviationNote} · {log.lipSyncDeviationNote}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-300 shrink-0 tabular-nums">
                    בימוי לפריים: {log.commandToFrameMs}ms
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Acceptance Test Battle Report Display (Section 7.2) */}
          {latestTestReport && (
            <div
              data-testid="acceptance-test-report"
              className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-xs font-bold text-emerald-300">
                    דוח באטל בדיקה (4 דקות · 10 שאלות בעברית ובאנגלית)
                  </h4>
                </div>
                <span className="text-xs font-mono text-emerald-300 tabular-nums">
                  יעד הושג: {latestTestReport.questionsHandledCount}/{latestTestReport.totalDirectQuestions} פניות טופלו ·{' '}
                  {latestTestReport.unverifiedScoreAnnouncements} הכרזות שווא
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 text-[11px]">פניות שטופלו</div>
                  <div className="text-sm font-bold font-mono text-emerald-300 tabular-nums">
                    {latestTestReport.questionsHandledCount} / {latestTestReport.totalDirectQuestions}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 text-[11px]">דרשו בירור / חסר ניקוד</div>
                  <div className="text-sm font-bold font-mono text-amber-300 tabular-nums">
                    {latestTestReport.clarificationsRequestedCount}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 text-[11px]">אפקטים כפולים</div>
                  <div className="text-sm font-bold font-mono text-emerald-300 tabular-nums">
                    {latestTestReport.duplicateEffectsTriggered}
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 text-[11px]">שאלה עד קול (ממוצע)</div>
                  <div className="text-sm font-bold font-mono text-sky-300 tabular-nums">
                    {latestTestReport.avgQuestionToVoiceMs}ms
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400 text-[11px]">אירוע עד אפקט / פריים</div>
                  <div className="text-sm font-bold font-mono text-purple-300 tabular-nums">
                    {latestTestReport.avgEventToEffectMs}ms / {latestTestReport.avgDirectorToFrameMs}ms
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                  <div className="font-semibold text-emerald-300 mb-1">נבדק ואומת מול מנוע ונתונים אמיתיים:</div>
                  <ul className="space-y-1 text-[11px] text-slate-300 list-disc list-inside">
                    {latestTestReport.realProviderChecks.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                  <div className="font-semibold text-sky-300 mb-1">נבדק בסימולציה מבוקרת:</div>
                  <ul className="space-y-1 text-[11px] text-slate-300 list-disc list-inside">
                    {latestTestReport.simulatedChecks.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Detailed 15-Step Timeline Log of the 4-Minute Battle */}
              <div className="pt-2 border-t border-slate-800">
                <div className="text-xs font-semibold text-slate-200 mb-2">
                  פירוט ציר הזמן של באטל הבדיקה (00:00 עד 04:00 · 15 שלבים):
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 text-[11px]">
                  {latestTestReport.stepLogs.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="p-2 rounded bg-slate-900/80 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-amber-300">[{step.timeMarker}]</span>
                          <span className="font-semibold text-slate-100">{step.inputDescription}</span>
                          <span className="text-slate-400">· מקור: {step.originLabel}</span>
                        </div>
                        <div className="text-emerald-200">
                          מענה האריה: &ldquo;{step.lionResponse}&rdquo; ({step.motionAndEffect})
                        </div>
                      </div>
                      <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                        {step.latencyMs}ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
