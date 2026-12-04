import React, { useState } from 'react';
import {
  BattleLearningSource,
  ClaimOrigin,
  HostStyleProfile,
  LearnedPatternCard,
  SourceInputType,
  TranscriptSegment,
} from '../types/ostera';
import {
  Plus,
  RefreshCw,
  Headphones,
  Video,
  Activity,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  Sliders,
  BookOpen,
  Layers,
} from 'lucide-react';

interface LearningStudioTabProps {
  activeHostHandle: string;
  sources: BattleLearningSource[];
  transcripts: TranscriptSegment[];
  patternCards: LearnedPatternCard[];
  styleProfile: HostStyleProfile;
  onAddOrReingestSource: (payload: {
    title: string;
    hostHandle: string;
    opponentHandle: string;
    inputType: SourceInputType;
    urlOrPath: string;
    hasAudio: boolean;
    hasVideo: boolean;
    hasEvents: boolean;
  }) => Promise<void>;
  onUpdateStyleProfile: (profile: HostStyleProfile) => Promise<void>;
}

const CLAIM_ORIGIN_LABELS: Record<ClaimOrigin, { text: string; tone: string }> = {
  observed: { text: 'נצפתה בוידאו', tone: 'text-emerald-300' },
  heard: { text: 'נשמעה באודיו', tone: 'text-sky-300' },
  inferred: { text: 'הוסקה מلوג/הקשר', tone: 'text-amber-300' },
};

export const LearningStudioTab: React.FC<LearningStudioTabProps> = ({
  activeHostHandle,
  sources,
  transcripts,
  patternCards,
  styleProfile,
  onAddOrReingestSource,
  onUpdateStyleProfile,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newOpponent, setNewOpponent] = useState('@challenger_pro');
  const [newInputType, setNewInputType] = useState<SourceInputType>('video_file');
  const [newUrlOrPath, setNewUrlOrPath] = useState('');
  const [hasAudio, setHasAudio] = useState(true);
  const [hasVideo, setHasVideo] = useState(true);
  const [hasEvents, setHasEvents] = useState(true);
  const [sourceError, setSourceError] = useState('');
  const [selectedSourceFilter, setSelectedSourceFilter] = useState<string>('all');

  // Editable Style profile state
  const [draftProfile, setDraftProfile] = useState<HostStyleProfile>(styleProfile);
  const [savedProfileBanner, setSavedProfileBanner] = useState(false);

  const hostSources = sources.filter(
    (s) => s.hostHandle.toLowerCase() === activeHostHandle.toLowerCase()
  );
  const hostCards = patternCards.filter(
    (c) => c.hostHandle.toLowerCase() === activeHostHandle.toLowerCase()
  );

  const uniqueSituationsCount = hostCards.length;
  const multiBattleSituationsCount = hostCards.filter((c) => c.battleOccurrences > 1).length;

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrlOrPath.trim()) {
      setSourceError('נא להזין שם מקור באטל וכתובת מדיה או קובץ תקינים.');
      return;
    }
    setSourceError('');
    await onAddOrReingestSource({
      title: newTitle.trim(),
      hostHandle: activeHostHandle,
      opponentHandle: newOpponent.trim() || '@opponent',
      inputType: newInputType,
      urlOrPath: newUrlOrPath.trim(),
      hasAudio,
      hasVideo: newInputType === 'audio_file' ? false : hasVideo,
      hasEvents,
    });
    setNewTitle('');
    setNewUrlOrPath('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateStyleProfile(draftProfile);
    setSavedProfileBanner(true);
    setTimeout(() => setSavedProfileBanner(false), 2500);
  };

  const filteredTranscripts =
    selectedSourceFilter === 'all'
      ? transcripts
      : transcripts.filter((t) => t.sourceId === selectedSourceFilter);

  return (
    <div className="space-y-6">
      {/* Top Summary Banner: 5+ Sources, Passive Listening Guarantee, Unique & Multi-Battle Stats */}
      <section className="p-5 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              סטודיו ללמידה מחמישה באטלים ומעלה · מנחה פעיל:{' '}
              <span className="font-mono text-amber-400">{activeHostHandle}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              מקורות הלמידה פועלים בהאזנה בלבד (Passive Read-Only) — ללא דיבור, תגובה בצ׳אט או שידור חוזר למקור. קליטה כפולה אינה מכפילה דוגמאות.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-400">מקורות באטל אמיתיים: </span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">
                {hostSources.length} (מינימום 5)
              </span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-400">מצבים ייחודיים שנלמדו: </span>
              <span
                data-testid="unique-pattern-count"
                className="font-mono font-bold text-emerald-300 tabular-nums"
              >
                {uniqueSituationsCount}
              </span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-400">הופיעו ביותר מבאטל אחד: </span>
              <span className="font-mono font-bold text-sky-300 tabular-nums">
                {multiBattleSituationsCount} מתוך {uniqueSituationsCount}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left/Right 7 cols: Battle Sources List + Add Source Form */}
        <div className="lg:col-span-7 space-y-5">
          {/* 5+ Battle Sources Inventory */}
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100">
                מקורות הלמידה של {activeHostHandle} ({hostSources.length} באטלים)
              </h3>
              <span className="text-xs text-slate-400">
                שומר התקדמות לכל מקור להמשך מנקודת העצירה
              </span>
            </div>

            <div className="space-y-3">
              {hostSources.map((src) => (
                <div
                  key={src.id}
                  className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-100">{src.title}</div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-emerald-300">
                        הושלם {src.progressPct}% ({src.lastTimestampSec}s / {src.durationSec}s)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onAddOrReingestSource({
                            title: src.title,
                            hostHandle: src.hostHandle,
                            opponentHandle: src.opponentHandle,
                            inputType: src.inputType,
                            urlOrPath: src.urlOrPath,
                            hasAudio: src.hasAudio,
                            hasVideo: src.hasVideo,
                            hasEvents: src.hasEvents,
                          })
                        }
                        className="px-2 py-1 rounded text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1 transition-colors"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>קלוט שוב (בדיקת מניעת כפילות)</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    {src.urlOrPath}
                  </div>

                  {/* Separate modality indicators: יש אודיו, יש וידאו, יש אירועים */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex items-center gap-1 ${
                          src.hasAudio ? 'text-emerald-300 font-medium' : 'text-slate-500 line-through'
                        }`}
                      >
                        <Headphones className="w-3.5 h-3.5" />
                        <span>{src.hasAudio ? 'יש אודיו' : 'אין אודיו'}</span>
                      </span>
                      <span>·</span>
                      <span
                        className={`flex items-center gap-1 ${
                          src.hasVideo ? 'text-sky-300 font-medium' : 'text-amber-300/80'
                        }`}
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>{src.hasVideo ? 'יש וידאו' : 'ללא וידאו (שדה ויזואלי ריק)'}</span>
                      </span>
                      <span>·</span>
                      <span
                        className={`flex items-center gap-1 ${
                          src.hasEvents ? 'text-purple-300 font-medium' : 'text-slate-500'
                        }`}
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>{src.hasEvents ? 'יש אירועים' : 'ללא לוג אירועים'}</span>
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400">
                      דוברים: {src.speakerMap.host} מול {src.speakerMap.opponent}
                      {src.uncertainSegmentsCount > 0 && (
                        <span className="text-amber-300 mr-1.5">
                          · {src.uncertainSegmentsCount} קטעי חפיפה לא ודאיים
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Additional Battle Source Form */}
            <form
              onSubmit={handleAddSource}
              className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-3"
            >
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>הוסף מקור באטל נוסף ללמידה (הקלטת וידאו/אודיו, URL או מחבר קריאה לייב)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="source-title-input" className="block text-[11px] text-slate-400 mb-1">
                    כותרת הבאטל
                  </label>
                  <input
                    id="source-title-input"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="למשל: באטל #6 — קרב לילה מול @storm_il"
                    className="w-full px-3 py-1.5 text-xs rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="source-opponent-input" className="block text-[11px] text-slate-400 mb-1">
                    ידית יריב (Opponent Handle)
                  </label>
                  <input
                    id="source-opponent-input"
                    type="text"
                    value={newOpponent}
                    onChange={(e) => setNewOpponent(e.target.value)}
                    placeholder="@storm_il"
                    className="w-full px-3 py-1.5 text-xs rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="source-type-select" className="block text-[11px] text-slate-400 mb-1">
                    סוג מקור
                  </label>
                  <select
                    id="source-type-select"
                    value={newInputType}
                    onChange={(e) => {
                      const val = e.target.value as SourceInputType;
                      setNewInputType(val);
                      if (val === 'audio_file') setHasVideo(false);
                      else setHasVideo(true);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs rounded bg-slate-900 border border-slate-700 text-slate-100"
                  >
                    <option value="video_file">קובץ הקלטת וידאו (MP4)</option>
                    <option value="audio_file">הקלטת אודיו בלבד (WAV/MP3)</option>
                    <option value="media_url">כתובת מדיה (Server Stream URL)</option>
                    <option value="tiktok_live_connector">מחבר קריאה מורשה ל־TikTok LIVE</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="source-url-input" className="block text-[11px] text-slate-400 mb-1">
                    נתיב קובץ או כתובת מדיה
                  </label>
                  <input
                    id="source-url-input"
                    type="text"
                    value={newUrlOrPath}
                    onChange={(e) => setNewUrlOrPath(e.target.value)}
                    placeholder="media://ostera/battles/battle_6.mp4"
                    className="w-full px-3 py-1.5 text-xs rounded bg-slate-900 border border-slate-700 text-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-4 text-xs text-slate-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasAudio}
                      onChange={(e) => setHasAudio(e.target.checked)}
                    />
                    <span>יש אודיו</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newInputType === 'audio_file' ? false : hasVideo}
                      disabled={newInputType === 'audio_file'}
                      onChange={(e) => setHasVideo(e.target.checked)}
                    />
                    <span>יש וידאו</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasEvents}
                      onChange={(e) => setHasEvents(e.target.checked)}
                    />
                    <span>יש אירועים</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
                >
                  קלוט מקור בהאזנה בלבד
                </button>
              </div>

              {sourceError && (
                <p role="alert" className="text-xs text-rose-400">
                  {sourceError}
                </p>
              )}
            </form>
          </section>

          {/* Timestamped Bilingual Transcript & Frame/Event Alignment Log */}
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  תמלול דו־לשוני עם חותמות זמן, זיהוי דוברים ודגימת פריימים
                </h3>
                <p className="text-xs text-slate-400">
                  מסמן קטעים חופפים כ״לא ודאי״ ושומר לכל טענה אם נצפתה, נשמעה או הוסקה
                </p>
              </div>

              <select
                aria-label="סינון תמלול לפי מקור"
                value={selectedSourceFilter}
                onChange={(e) => setSelectedSourceFilter(e.target.value)}
                className="px-2.5 py-1 text-xs rounded bg-slate-950 border border-slate-800 text-slate-200"
              >
                <option value="all">כל מקורות הבאטלים ({transcripts.length})</option>
                {hostSources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {filteredTranscripts.map((seg) => {
                const claim = CLAIM_ORIGIN_LABELS[seg.claimOrigin];
                return (
                  <div
                    key={seg.id}
                    className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                      seg.speaker === 'uncertain'
                        ? 'bg-amber-950/20 border-amber-600/40'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-amber-300">
                          {Math.floor(seg.timestampSec / 60)}:
                          {String(seg.timestampSec % 60).padStart(2, '0')}
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-slate-200">
                          {seg.speaker === 'host'
                            ? 'מנחה'
                            : seg.speaker === 'opponent'
                            ? 'יריב'
                            : seg.speaker === 'crowd'
                            ? 'קהל / צ׳אט'
                            : 'דובר לא ודאי (חפיפת דוברים)'}
                        </span>
                        <span>·</span>
                        <span className="font-mono">{seg.language.toUpperCase()}</span>
                        <span>·</span>
                        <span className={claim.tone}>{claim.text}</span>
                      </div>

                      <span className="font-mono text-slate-400 tabular-nums">
                        המתנה לפני דיבור: {seg.waitBeforeSpeakMs}ms
                      </span>
                    </div>

                    <div className="text-slate-200 font-medium">&ldquo;{seg.text}&rdquo;</div>

                    {seg.hostResponse && (
                      <div className="text-slate-300">
                        <span className="text-slate-400">תגובת המנחה: </span>
                        <span>{seg.hostResponse}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-0.5">
                      <span>טון: {seg.tone || 'רגיל'}</span>
                      <span>·</span>
                      <span>
                        שדה ויזואלי:{' '}
                        {seg.visualGesture ? (
                          <strong className="text-slate-200">{seg.visualGesture}</strong>
                        ) : (
                          <em className="text-amber-300/80">[ריק — נלמד ממקור אודיו בלבד]</em>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Left/Right 5 cols: Deduplicated Pattern Cards & Editable Style Profile */}
        <div className="lg:col-span-5 space-y-5">
          {/* Editable Host Style Profile */}
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  פרופיל סגנון ניתן לעריכה ({activeHostHandle})
                </h3>
              </div>
              {savedProfileBanner && (
                <span className="text-xs text-emerald-300 font-medium">נשמר במסד הנתונים!</span>
              )}
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="style-sentence-length" className="block text-slate-400 mb-1">
                    אורך משפטים
                  </label>
                  <select
                    id="style-sentence-length"
                    value={draftProfile.sentenceLength}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        sentenceLength: e.target.value as HostStyleProfile['sentenceLength'],
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  >
                    <option value="קצרים וחדים">קצרים וחדים</option>
                    <option value="בינוניים">בינוניים</option>
                    <option value="מפורטים">מפורטים</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="style-humor" className="block text-slate-400 mb-1">
                    אופי והומור
                  </label>
                  <select
                    id="style-humor"
                    value={draftProfile.humorStyle}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        humorStyle: e.target.value as HostStyleProfile['humorStyle'],
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  >
                    <option value="הומור יבש">הומור יבש</option>
                    <option value="אנרגטי ומתלהב">אנרגטי ומתלהב</option>
                    <option value="ממלכתי ורגוע">ממלכתי ורגוע</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="style-small-gift" className="block text-slate-400 mb-1">
                  תגובה למתנה קטנה ורצפים
                </label>
                <input
                  id="style-small-gift"
                  type="text"
                  value={draftProfile.smallGiftReaction}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, smallGiftReaction: e.target.value })
                  }
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="style-victory" className="block text-slate-400 mb-1">
                  כלל חגיגת סיום וניצחון
                </label>
                <input
                  id="style-victory"
                  type="text"
                  value={draftProfile.victoryCelebration}
                  onChange={(e) =>
                    setDraftProfile({ ...draftProfile, victoryCelebration: e.target.value })
                  }
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2 rounded-lg font-semibold bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 transition-colors"
              >
                עדכן ושמור פרופיל סגנון למנחה
              </button>
            </form>
          </section>

          {/* Learned Pattern Cards List */}
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100">
                כרטיסי דוגמה מאוחדים ({hostCards.length} מצבים ייחודיים)
              </h3>
              <span className="text-xs text-slate-400">נטענים עד 3 רלוונטיים לכל שאלה</span>
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {hostCards.map((card) => {
                const claim = CLAIM_ORIGIN_LABELS[card.claimOrigin];
                return (
                  <div
                    key={card.id}
                    className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>
                        מקורות: <strong className="text-slate-200">{card.sourceIds.length} באטלים</strong> ({card.timestamps.join(', ')})
                      </span>
                      <span className={claim.tone}>
                        {claim.text} · {card.language.toUpperCase()}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400">מה קרה: </span>
                      <span className="font-semibold text-slate-100">{card.whatHappened}</span>
                    </div>

                    <div>
                      <span className="text-slate-400">איך המנחה הגיב: </span>
                      <span className="text-slate-300">{card.howHostReacted}</span>
                    </div>

                    <div className="p-2 rounded bg-slate-900 border border-slate-800/90 text-amber-200">
                      <span className="text-slate-400">יישום אצל האריה (עברית): </span>
                      <span>{card.lionAdaptationHe}</span>
                    </div>

                    <div className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        מחווה ויזואלית:{' '}
                        {card.visualGesture ? (
                          <span className="text-slate-300">{card.visualGesture}</span>
                        ) : (
                          <em className="text-amber-300/80">[ריק — מקור אודיו בלבד]</em>
                        )}
                      </span>
                      <span className="font-mono">המתנה: {card.waitBeforeSpeakMs}ms</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
