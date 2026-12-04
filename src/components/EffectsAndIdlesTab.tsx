import React, { useState } from 'react';
import {
  BattleEventType,
  LionIdleId,
  LionMotionState,
  StructuredEffectDescriptor,
} from '../types/ostera';
import {
  Sparkles,
  Play,
  Plus,
  Sliders,
  Eye,
  Volume2,
  Clock,
  CheckCircle2,
  Layers,
} from 'lucide-react';

interface EffectsAndIdlesTabProps {
  effectAssets: StructuredEffectDescriptor[];
  activeIdleOrMotion: LionMotionState;
  bigEffectCooldownMs: number;
  onTriggerEffectNow: (effect: StructuredEffectDescriptor) => void;
  onCreateEffectAsset: (payload: {
    name: string;
    color: string;
    zone: StructuredEffectDescriptor['zone'];
    intensity: number;
    durationMs: number;
    soundCue: string;
    associatedTrigger: BattleEventType | 'custom_ai';
  }) => Promise<void>;
  onSelectIdleMotion: (idleId: LionIdleId) => void;
  onUpdateCooldown: (cooldownMs: number) => Promise<void>;
}

const IDLE_DEFINITIONS: Array<{
  id: LionIdleId;
  title: string;
  description: string;
  timingNote: string;
}> = [
  {
    id: 'sit_breathe',
    title: '1. ישיבה ונשימה רגועה (Sit & Breathe)',
    description: 'תנועת בסיס על הכיסא הארגונומי עם נשימת חזה טבעית ושמירה על קשר עין.',
    timingNote: 'מחזור 3.8s–4.8s · משתנה אוטומטית',
  },
  {
    id: 'blink_chat_glance',
    title: '2. מצמוץ ומבט לצ׳אט (Blink & Chat Glance)',
    description: 'מצמוץ עיניים טבעי והפניית מבט קלה למסך הצ׳אט בזמן רצף טאפים או לייקים.',
    timingNote: 'מחזור 3.4s–4.2s · ללא חזרה מיידית',
  },
  {
    id: 'head_tilt_listen',
    title: '3. הטיית ראש בהקשבה (Head Tilt Listen)',
    description: 'יציאה טבעית מהמתנה והטיית אוזן קדימה ברגע שנכנסת שאלה או דיבור של צופה.',
    timingNote: 'מופעל אוטומטית בכניסת פנייה',
  },
  {
    id: 'calm_return_chair',
    title: '4. חזרה רגועה לכיסא (Calm Return to Chair)',
    description: 'מעבר מרגיע לאחר תשובה או חגיגה גדולה בחזרה לתנוחת ההנחיה המרכזית.',
    timingNote: 'מחזור 4.0s–5.2s · מונע קפיצות פריים',
  },
];

const PACE_RULES_TABLE = [
  {
    trigger: 'התחלה, סיום וניצחון',
    rule: 'פתיחה קצרה. בסיום מאומת חגיגה אחת (קימה מהכיסא והדלקת קיר). אם התוצאה עוד לא התקבלה — ממתין לאימות לפני הכרזה על מנצח.',
    priority: 'קדימות עליונה (100) — גובר על לייקים וטאפים',
  },
  {
    trigger: 'טאפ, לייק ושיתוף',
    rule: 'טאפ בודד עובר בשתיקה פעילה בלי דיבור. רצף מעלה מעט את עוצמת האור בקיר. תודה מרוכזת על שיתופים.',
    priority: 'קדימות רקע (20) — חזותי בלבד',
  },
  {
    trigger: 'ורד, רצף מתנות ומתנה גדולה',
    rule: 'ורד מקבל הנהון קטן. רצף מקבל תודה אחת בסופו עם שם השולח. מתנה גדולה מפעילה תנועת גוף ואפקט אולפן קדמי.',
    priority: 'קדימות גבוהה (75)',
  },
  {
    trigger: 'כפפה, מכפיל ×2/×3/×5 ושינוי הובלה',
    rule: 'מופעל רק כשיש אירוע מזוהה, נתון עדכני או הפעלה ידנית מפורשת. בעת פקיעה החיווי מוסר מיד.',
    priority: 'קדימות טקטית (85)',
  },
  {
    trigger: 'שניות סיום, סנייפ ותומך מוביל',
    rule: 'בניית מתח לפי שעון מאומת. הסקת סנייפ ושם התומך מעדכונים מתוזמנים; בנתונים חלקיים תגובה ניטרלית.',
    priority: 'קדימות הכרעה (90)',
  },
];

export const EffectsAndIdlesTab: React.FC<EffectsAndIdlesTabProps> = ({
  effectAssets,
  activeIdleOrMotion,
  bigEffectCooldownMs,
  onTriggerEffectNow,
  onCreateEffectAsset,
  onSelectIdleMotion,
  onUpdateCooldown,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#F59E0B');
  const [zone, setZone] = useState<StructuredEffectDescriptor['zone']>('frame_edges');
  const [intensity, setIntensity] = useState(75);
  const [durationMs, setDurationMs] = useState(3000);
  const [soundCue, setSoundCue] = useState('gold_stinger.wav');
  const [associatedTrigger, setAssociatedTrigger] = useState<BattleEventType | 'custom_ai'>('gift_streak');
  const [formError, setFormError] = useState('');

  const handleCreateEffect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('נא להזין שם לנכס האפקט החדש.');
      return;
    }
    setFormError('');
    await onCreateEffectAsset({
      name: name.trim(),
      color,
      zone,
      intensity,
      durationMs,
      soundCue,
      associatedTrigger,
    });
    setName('');
  };

  return (
    <div className="space-y-6">
      {/* Section 1: 4 Swappable Idles & Non-Repeating Rotation Controller */}
      <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              סט תנועות המתנה (4 Idles) · רוטציה חיה ללא חזרה מיידית
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              האריה ממשיך לחיות על המסך גם בשתיקה: נושם, ממצמץ ומקשיב. מופרד מחגיגות גדולות ויוצא מהמתנה באופן טבעי בכניסת שאלה.
            </p>
          </div>
          <span className="text-xs font-mono text-amber-300">
            מצב תנועה נוכחי: {activeIdleOrMotion}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {IDLE_DEFINITIONS.map((idle) => {
            const isActive = activeIdleOrMotion === idle.id;
            return (
              <div
                key={idle.id}
                className={`p-4 rounded-xl border text-xs flex flex-col justify-between transition-colors ${
                  isActive
                    ? 'bg-amber-950/30 border-amber-500/60'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-100">{idle.title}</div>
                  <p className="text-slate-400 leading-relaxed">{idle.description}</p>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] font-mono text-slate-400">{idle.timingNote}</span>
                  <button
                    type="button"
                    onClick={() => onSelectIdleMotion(idle.id)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    {isActive ? 'פעיל כעת' : 'הפעל Idle'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left/Right 7 cols: Effect Assets Library & "Play Now" Preview */}
        <div className="lg:col-span-7 space-y-5">
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  ספריית אפקטים מובנים ונכסי לקוח ({effectAssets.length})
                </h3>
                <p className="text-xs text-slate-400">
                  בזמן דיבור האריה הסאונד של האפקט מונמך אוטומטית (Audio Ducking), ופלייליסט ה־TV בקיר ממשיך לרוץ
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="cooldown-select" className="text-slate-400">
                  השהיה בין אפקטים גדולים:
                </label>
                <select
                  id="cooldown-select"
                  value={bigEffectCooldownMs}
                  onChange={(e) => onUpdateCooldown(Number(e.target.value))}
                  className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-amber-300 font-mono"
                >
                  <option value={2500}>2.5 שניות</option>
                  <option value={4500}>4.5 שניות (מומלץ)</option>
                  <option value={8000}>8.0 שניות</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {effectAssets.map((eff) => (
                <div
                  key={eff.id}
                  className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-7 h-7 rounded-lg border border-white/20 shrink-0"
                      style={{ backgroundColor: eff.color }}
                    />
                    <div>
                      <div className="font-bold text-slate-100">{eff.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        אזור: <span className="font-mono text-slate-300">{eff.zone}</span> · עוצמה:{' '}
                        <span className="font-mono text-slate-300">{eff.intensity}%</span> · משך:{' '}
                        <span className="font-mono text-slate-300">{eff.durationMs}ms</span>
                        {eff.soundCue && (
                          <span> · סאונד: {eff.soundCue}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onTriggerEffectNow(eff)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>נגן עכשיו</span>
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Battle Pace & Trigger Priority Rules Matrix (Section 5) */}
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-slate-100">
              חוקי קצב, טריגרים וקדימויות בבאטל (מניעת הפעלה כפולה לאחר חידוש חיבור)
            </h3>

            <div className="space-y-2.5 text-xs">
              {PACE_RULES_TABLE.map((row, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-amber-300">{row.trigger}</span>
                    <span className="text-[11px] font-mono text-slate-400">{row.priority}</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{row.rule}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Left/Right 5 cols: Create / Upload Custom Structured Effect Asset */}
        <div className="lg:col-span-5">
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-amber-400" />
                <span>העלאת / הרכבת נכס אפקט וסאונד מותאם לקוח</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                תיאור מובנה של צבע, אזור במסך 9:16, עוצמה, משך ושיוך לאירוע באטל
              </p>
            </div>

            <form onSubmit={handleCreateEffect} className="space-y-3 text-xs">
              <div>
                <label htmlFor="eff-name-input" className="block text-slate-300 mb-1">
                  שם האפקט
                </label>
                <input
                  id="eff-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="למשל: שאגת אריה כפולה — הבזק טורקיז בקיר"
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="eff-color-input" className="block text-slate-300 mb-1">
                    צבע האפקט (HEX)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="eff-color-input"
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-9 h-8 rounded bg-slate-950 border border-slate-800 cursor-pointer"
                    />
                    <input
                      type="text"
                      aria-label="קוד צבע HEX"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="eff-zone-select" className="block text-slate-300 mb-1">
                    אזור בבמת 9:16
                  </label>
                  <select
                    id="eff-zone-select"
                    value={zone}
                    onChange={(e) =>
                      setZone(e.target.value as StructuredEffectDescriptor['zone'])
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  >
                    <option value="wall_led">תאורת קיר ה־LED מאחורי האריה</option>
                    <option value="frame_edges">שולי התמונה (Frame Edges)</option>
                    <option value="foreground_overlay">שכבה קדמית (Foreground)</option>
                    <option value="full_studio">אולפן מלא (Full Studio)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="eff-intensity-input" className="block text-slate-300 mb-1">
                    עוצמה ({intensity}%)
                  </label>
                  <input
                    id="eff-intensity-input"
                    type="range"
                    min={10}
                    max={100}
                    value={intensity}
                    onChange={(e) => setIntensity(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div>
                  <label htmlFor="eff-duration-input" className="block text-slate-300 mb-1">
                    משך האפקט (ms)
                  </label>
                  <input
                    id="eff-duration-input"
                    type="number"
                    min={500}
                    max={10000}
                    step={250}
                    value={durationMs}
                    onChange={(e) => setDurationMs(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="eff-sound-input" className="block text-slate-300 mb-1">
                    קובץ סאונד מותאם
                  </label>
                  <input
                    id="eff-sound-input"
                    type="text"
                    value={soundCue}
                    onChange={(e) => setSoundCue(e.target.value)}
                    placeholder="roar_chime.wav"
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="eff-trigger-select" className="block text-slate-300 mb-1">
                    שיוך לאירוע באטל
                  </label>
                  <select
                    id="eff-trigger-select"
                    value={associatedTrigger}
                    onChange={(e) =>
                      setAssociatedTrigger(
                        e.target.value as BattleEventType | 'custom_ai'
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  >
                    <option value="victory_verified">ניצחון מאומת</option>
                    <option value="gift_streak">סיום רצף מתנות</option>
                    <option value="big_gift">מתנה גדולה</option>
                    <option value="glove_activated">כפפה / מכפיל</option>
                    <option value="final_seconds">שניות סיום וסנייפ</option>
                    <option value="tap_burst">רצף טאפים ולייקים</option>
                  </select>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-xs text-rose-400">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
              >
                שמור אפקט לשימוש חוזר באולפן
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};
