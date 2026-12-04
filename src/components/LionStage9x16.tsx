import React, { useEffect, useState } from 'react';
import {
  LionMotionState,
  LiveScoreboardState,
  StructuredEffectDescriptor,
  VideoProviderMode,
} from '../types/ostera';
import {
  Volume2,
  VolumeX,
  Eye,
  ShieldCheck,
  Tv,
  Sparkles,
  Flame,
  Trophy,
  Radio,
} from 'lucide-react';

interface LionStage9x16Props {
  motionState: LionMotionState;
  isSpeaking: boolean;
  currentSpokenText: string;
  currentResponseId: string;
  activeEffect: StructuredEffectDescriptor | null;
  scoreboard: LiveScoreboardState;
  videoMode: VideoProviderMode;
  externalAudioFaceSyncSupported: boolean;
  isMuted: boolean;
  effectsDisabled: boolean;
  liveFramesRatioPct: number;
  generatedVideoUrl: string | null;
  isGeneratingVideo: boolean;
  videoGenError: string | null;
  onTriggerDirectorPreset: (instructionHe: string, instructionEn: string, motion: LionMotionState) => void;
  onGenerateOmniVideoClip: (promptHe: string, promptEn: string, motion: LionMotionState) => Promise<void>;
  onClearGeneratedVideo: () => void;
}

const MOTION_LABELS_HE: Record<LionMotionState, string> = {
  sit_breathe: 'Idle 1 · ישיבה ונשימה רגועה',
  blink_chat_glance: 'Idle 2 · מצמוץ ומבט לצ׳אט',
  head_tilt_listen: 'Idle 3 · הטיית ראש בהקשבה',
  calm_return_chair: 'Idle 4 · חזרה רגועה לכיסא',
  look_at_scoreboard: 'תנועה פעילה · מבט ללוח הניקוד',
  speaking_active: 'דיבור פעיל · סנכרון שפתיים ומחווה',
  stand_and_celebrate: 'חגיגה גדולה · קימה מהכיסא ושאגת ניצחון',
  stand_look_left: 'בימוי חי · קימה ומבט שמאלה',
  glove_power_pose: 'כפפת כוח · מחוות מכפיל',
  small_nod_thanks: 'מחווה קטנה · הנהון תודה על מתנה',
};

const VIDEO_MODE_LABELS: Record<VideoProviderMode, { text: string; toneClass: string }> = {
  live_ai: {
    text: 'וידאו AI חי (Gemini Omni / Odyssey 9:16)',
    toneClass: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/70',
  },
  backup_video: {
    text: 'וידאו גיבוי (לולאת Idle מקומית)',
    toneClass: 'text-amber-300 border-amber-500/40 bg-amber-950/70',
  },
  simulation: {
    text: 'סימולציה (בדיקת בימוי מקומית)',
    toneClass: 'text-sky-300 border-sky-500/40 bg-sky-950/70',
  },
};

export const LionStage9x16: React.FC<LionStage9x16Props> = ({
  motionState,
  isSpeaking,
  currentSpokenText,
  currentResponseId,
  activeEffect,
  scoreboard,
  videoMode,
  externalAudioFaceSyncSupported,
  isMuted,
  effectsDisabled,
  liveFramesRatioPct,
  generatedVideoUrl,
  isGeneratingVideo,
  videoGenError,
  onTriggerDirectorPreset,
  onGenerateOmniVideoClip,
  onClearGeneratedVideo,
}) => {
  const [imageError, setImageError] = useState(false);
  const [blinkNow, setBlinkNow] = useState(false);
  const [tvPlaylistTrack, setTvPlaylistTrack] = useState(1);

  // Periodic natural blink timer
  useEffect(() => {
    const interval = setInterval(() => {
      setBlinkNow(true);
      setTimeout(() => setBlinkNow(false), 180);
    }, 3900);
    return () => clearInterval(interval);
  }, []);

  // Background TV playlist ticker continues playing uninterrupted during responses (Section 5)
  useEffect(() => {
    const tvTimer = setInterval(() => {
      setTvPlaylistTrack((prev) => (prev % 4) + 1);
    }, 6000);
    return () => clearInterval(tvTimer);
  }, []);

  const getAnimationClass = () => {
    switch (motionState) {
      case 'stand_and_celebrate':
        return 'animate-lion-celebrate';
      case 'stand_look_left':
        return 'animate-lion-look-left';
      case 'look_at_scoreboard':
        return 'animate-lion-score';
      case 'head_tilt_listen':
        return 'animate-lion-listen';
      case 'blink_chat_glance':
        return 'animate-lion-chat';
      default:
        return 'animate-lion-breathe';
    }
  };

  const showEffect = activeEffect && !effectsDisabled;
  const wallLedColor = showEffect && (activeEffect.zone === 'wall_led' || activeEffect.zone === 'full_studio')
    ? activeEffect.color
    : scoreboard.verifiedWinner === 'host'
    ? '#F59E0B'
    : 'transparent';

  const frameEdgeColor = showEffect && (activeEffect.zone === 'frame_edges' || activeEffect.zone === 'full_studio')
    ? activeEffect.color
    : 'transparent';

  return (
    <div className="flex flex-col items-center">
      {/* 9:16 Vertical Broadcast Frame */}
      <div
        data-testid="lion-9x16-stage"
        data-motion-state={motionState}
        data-video-mode={videoMode}
        className="relative w-full max-w-[360px] aspect-[9/16] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl select-none"
      >
        {/* Dynamic Wall LED Glow behind Lion */}
        {wallLedColor !== 'transparent' && (
          <div
            className="absolute inset-0 pointer-events-none z-10 transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle at 50% 28%, ${wallLedColor}55 0%, transparent 70%)`,
            }}
          />
        )}

        {/* Frame Edge Effect Layer */}
        {frameEdgeColor !== 'transparent' && (
          <div
            className="absolute inset-0 pointer-events-none z-20 rounded-2xl transition-all duration-300"
            style={{
              boxShadow: `inset 0 0 36px ${frameEdgeColor}88`,
              border: `2px solid ${frameEdgeColor}`,
            }}
          />
        )}

        {/* Main 9:16 Reference Image OR Real Generated 9:16 Video Clip */}
        <div className={`w-full h-full transition-transform duration-300 ${generatedVideoUrl ? '' : getAnimationClass()}`}>
          {generatedVideoUrl ? (
            <video
              src={generatedVideoUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover object-center"
            />
          ) : !imageError ? (
            <img
              src="/src/assets/images/lion_host_9_16_1795291570189.jpg"
              alt="האריה הווירטואלי מנחה באטל ב־TikTok LIVE"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-b from-slate-900 via-amber-950/40 to-slate-950 flex flex-col items-center justify-center p-6 text-center">
              <Flame className="w-16 h-16 text-amber-400 mb-3" />
              <p className="text-base font-bold text-slate-100">אריה וירטואלי · OSTERA 9:16</p>
              <p className="text-xs text-slate-400 mt-1">במת שידור אנכית ל־TikTok LIVE</p>
            </div>
          )}

          {/* Subtle Eye-Blink & Listening Visual Layer */}
          {blinkNow && !generatedVideoUrl && (
            <div className="absolute inset-0 bg-slate-950/12 pointer-events-none transition-opacity duration-75" />
          )}
        </div>

        {/* Studio Background Wall TV Playlist Indicator (continues playing during responses) */}
        <div className="absolute top-24 left-3 z-20 bg-slate-950/80 backdrop-blur-sm border border-slate-700/70 rounded-md px-2 py-1 text-[10px] text-slate-300 flex items-center gap-1.5">
          <Tv className="w-3 h-3 text-amber-400 shrink-0" />
          <span className="font-mono">TV #{tvPlaylistTrack}/4 · רציף</span>
        </div>

        {/* Top Overlay: Explicit Provider Mode + Live Scoreboard Bar */}
        <div className="absolute top-0 inset-x-0 z-30 p-3 bg-gradient-to-b from-black/85 via-black/50 to-transparent">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span
              className={`px-2 py-0.5 text-[11px] font-medium rounded border ${VIDEO_MODE_LABELS[videoMode].toneClass}`}
            >
              {VIDEO_MODE_LABELS[videoMode].text}
            </span>
            <span className="text-[11px] font-mono text-slate-300 bg-slate-900/80 px-2 py-0.5 rounded border border-slate-800">
              {liveFramesRatioPct}% פריימים מהספק
            </span>
          </div>

          {/* Battle Scoreboard Bar */}
          {scoreboard.connected ? (
            <div className="rounded-lg bg-slate-950/85 border border-slate-800/90 p-2 backdrop-blur-md">
              <div className="flex items-center justify-between text-xs font-semibold mb-1">
                <div className="flex items-center gap-1.5 text-amber-400">
                  <span>{scoreboard.hostHandle}</span>
                  <span className="font-mono text-sm text-white tabular-nums">
                    {scoreboard.hostScore.toLocaleString()}
                  </span>
                </div>
                <div className="px-2 py-0.5 rounded bg-slate-900 text-[11px] font-mono text-slate-200 tabular-nums">
                  {Math.floor(scoreboard.timeRemainingSec / 60)}:
                  {String(scoreboard.timeRemainingSec % 60).padStart(2, '0')}
                </div>
                <div className="flex items-center gap-1.5 text-sky-400">
                  <span className="font-mono text-sm text-white tabular-nums">
                    {scoreboard.opponentScore.toLocaleString()}
                  </span>
                  <span>{scoreboard.opponentHandle}</span>
                </div>
              </div>

              {/* Dual Progress Bar */}
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden flex">
                {(() => {
                  const total = Math.max(scoreboard.hostScore + scoreboard.opponentScore, 1);
                  const hostPct = Math.round((scoreboard.hostScore / total) * 100);
                  return (
                    <>
                      <div
                        className="bg-amber-500 transition-all duration-300"
                        style={{ width: `${hostPct}%` }}
                      />
                      <div
                        className="bg-sky-500 transition-all duration-300"
                        style={{ width: `${100 - hostPct}%` }}
                      />
                    </>
                  );
                })()}
              </div>

              {/* Active Glove / Multiplier / Verified Winner */}
              <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-300">
                <div className="flex items-center gap-1.5">
                  {scoreboard.gloveActive || scoreboard.activeMultiplier > 1 ? (
                    <span className="text-purple-300 font-semibold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      כפפה פעילה · מכפיל ×{scoreboard.activeMultiplier}
                    </span>
                  ) : (
                    <span>קצב רגיל ×1</span>
                  )}
                </div>
                {scoreboard.verifiedWinner === 'host' && (
                  <span className="text-amber-300 font-bold flex items-center gap-1">
                    <Trophy className="w-3 h-3" />
                    ניצחון מאומת!
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-rose-950/85 border border-rose-700/60 p-2 text-center text-xs text-rose-200">
              לוח הניקוד אינו מחובר — האריה לא יכריז על תוצאה שאינה מאומתת
            </div>
          )}
        </div>

        {/* Active Effect Overlay Notification */}
        {showEffect && (
          <div className="absolute top-36 right-3 z-30 bg-slate-950/90 border border-amber-500/50 rounded-lg px-2.5 py-1.5 text-[11px] text-amber-200 shadow-lg flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{activeEffect.name}</span>
            {isSpeaking && (
              <span className="text-[10px] text-slate-400 font-mono">(סאונד אפקט מונמך בדיבור)</span>
            )}
          </div>
        )}

        {/* Face Sync Warning Banner if provider does not support external audio lip-sync */}
        {!externalAudioFaceSyncSupported && (
          <div className="absolute bottom-36 inset-x-3 z-30 bg-amber-950/90 border border-amber-500/60 rounded-lg px-2.5 py-1.5 text-[11px] text-amber-200">
            התראה למפעיל: הפנים אינן מסונכרנות לאודיו חיצוני בספק הנוכחי — מופעלת שכבת תנועת גוף משלימה.
          </div>
        )}

        {/* Bottom Overlay: Shared Clock Response Sync, Spoken Caption & Motion Status */}
        <div className="absolute bottom-0 inset-x-0 z-30 p-3.5 bg-gradient-to-t from-black/95 via-black/75 to-transparent">
          {currentSpokenText && (
            <div className="mb-2.5 p-2.5 rounded-xl bg-slate-900/90 border border-amber-500/40 backdrop-blur-md">
              <div className="flex items-center justify-between text-[10px] text-amber-300/90 font-mono mb-1">
                <span className="flex items-center gap-1">
                  {isMuted ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
                  {isSpeaking ? 'משדר קול בערוץ ראשי (מופרד ממיקרופון)' : 'תגובה אחרונה ששודרה'}
                </span>
                <span>ID: {currentResponseId}</span>
              </div>
              <p className="text-xs font-medium text-white leading-snug">{currentSpokenText}</p>
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-slate-300 border-t border-slate-800/80 pt-2">
            <div className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">{MOTION_LABELS_HE[motionState]}</span>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-mono text-emerald-300 shrink-0">
              <Radio className="w-3 h-3" />
              <span>BOOSTERA 9:16 OUT</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick In-Shot Director Test Controls beneath the 9:16 stage (Section 4 & 7.4) */}
      <div className="w-full max-w-[360px] mt-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
          <span className="font-semibold">בדיקת שינויי בימוי חי באותו שוט (Odyssey Stream)</span>
          <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onTriggerDirectorPreset(
                'האריה קם ומסתכל שמאלה',
                'Lion stands up and looks left',
                'stand_look_left'
              )
            }
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors text-right"
          >
            1. האריה קם ומסתכל שמאלה
          </button>
          <button
            type="button"
            onClick={() =>
              onTriggerDirectorPreset(
                'הוא חוזר לשבת ומקשיב',
                'He returns to sit and listens',
                'head_tilt_listen'
              )
            }
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors text-right"
          >
            2. חוזר לשבת ומקשיב
          </button>
        </div>

        {/* Gemini Omni Flash 9:16 Video Clip Generator (when Odyssey external key is not connected) */}
        <div className="mt-2.5 pt-2.5 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isGeneratingVideo}
              onClick={() =>
                onGenerateOmniVideoClip(
                  'האריה יושב בכיסא השידור באולפן, מביט בלוח הניקוד ומדבר בכריזמה למיקרופון',
                  'The charismatic anthropomorphic lion host in the broadcast chair breathes naturally, glances at the live scoreboard, and speaks expressively into the studio microphone',
                  motionState
                )
              }
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 text-amber-200 border border-amber-500/40 transition-colors flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                {isGeneratingVideo
                  ? 'מייצר וידאו 9:16 חי ב־Gemini Omni Flash...'
                  : 'הפק וידאו 9:16 חי עם Gemini (ללא צורך ב־Odyssey)'}
              </span>
            </button>

            {generatedVideoUrl && (
              <button
                type="button"
                onClick={onClearGeneratedVideo}
                className="px-2.5 py-2 text-xs rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 shrink-0"
              >
                חזור לבמה
              </button>
            )}
          </div>

          {videoGenError && (
            <p className="text-[11px] text-rose-300 bg-rose-950/60 border border-rose-800/60 rounded p-2">
              {videoGenError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
