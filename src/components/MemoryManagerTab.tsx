import React, { useState } from 'react';
import {
  ConversationTurn,
  MemoryOriginType,
  MemoryRuleEntry,
  MemoryScope,
  TeachMeCard,
} from '../types/ostera';
import {
  Search,
  Plus,
  RotateCcw,
  CheckCircle2,
  BookmarkCheck,
  Database,
  Globe,
  Shield,
} from 'lucide-react';

interface MemoryManagerTabProps {
  activeHostHandle: string;
  currentBattleId: string;
  memoryRules: MemoryRuleEntry[];
  conversationTurns: ConversationTurn[];
  teachMeCards: TeachMeCard[];
  onCreateMemoryRule: (payload: {
    scope: MemoryScope;
    triggerQuestionHe: string;
    triggerQuestionEn: string;
    approvedResponseHe: string;
    approvedResponseEn: string;
    intentKeywordsHe: string[];
    intentKeywordsEn: string[];
    exactWording: boolean;
    preservedWords: string[];
    pronunciationNotes: string;
  }) => Promise<void>;
  onToggleMemoryRule: (ruleId: string) => Promise<void>;
}

const SCOPE_LABELS: Record<MemoryScope, string> = {
  this_battle: 'רק לבאטל הזה',
  tonight: 'רק הערב',
  permanent: 'קבוע למנחה',
};

const ORIGIN_TYPE_HEADERS: Record<MemoryOriginType, { title: string; subtitle: string }> = {
  operator_rule: {
    title: 'כללים ותיקונים שהמפעיל קבע',
    subtitle: 'גוברים על דוגמאות ישנות גם בניסוח שונה ובשפה השנייה',
  },
  recording_example: {
    title: 'דוגמאות שנלמדו מהקלטות הבאטלים',
    subtitle: 'דפוסי שיחה ותשובות מתוך 5+ מקורות הלמידה',
  },
  openai_suggested: {
    title: 'תשובות חדשות ש־OpenAI יצר בשידור',
    subtitle: 'ניתנות להפיכה לכלל קבוע בלחיצה אחת',
  },
  live_battle_fact: {
    title: 'עובדות דינמיות מהשידור הנוכחי',
    subtitle: 'ניקוד, מוביל, שעון ומכפילים — נקראים מחדש בכל שאלה ולא נשמרים כטקסט קבוע',
  },
};

export const MemoryManagerTab: React.FC<MemoryManagerTabProps> = ({
  activeHostHandle,
  currentBattleId,
  memoryRules,
  conversationTurns,
  onCreateMemoryRule,
  onToggleMemoryRule,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterOrigin, setFilterOrigin] = useState<string>('all');

  // New Rule Form State (Section 3 & 7.3)
  const [triggerHe, setTriggerHe] = useState('');
  const [triggerEn, setTriggerEn] = useState('');
  const [responseHe, setResponseHe] = useState('');
  const [responseEn, setResponseEn] = useState('');
  const [keywordsHe, setKeywordsHe] = useState('');
  const [keywordsEn, setKeywordsEn] = useState('');
  const [scope, setScope] = useState<MemoryScope>('permanent');
  const [exactWording, setExactWording] = useState(true);
  const [preservedWordsInput, setPreservedWordsInput] = useState('');
  const [pronunciationNotes, setPronunciationNotes] = useState('');
  const [formError, setFormError] = useState('');

  const hostRules = memoryRules.filter(
    (r) => r.hostHandle.toLowerCase() === activeHostHandle.toLowerCase()
  );

  const filteredRules = hostRules.filter((rule) => {
    if (filterOrigin !== 'all' && rule.originType !== filterOrigin) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const blob = `${rule.triggerQuestionHe} ${rule.triggerQuestionEn} ${rule.approvedResponseHe} ${rule.approvedResponseEn} ${rule.intentKeywordsHe.join(' ')} ${rule.intentKeywordsEn.join(' ')}`.toLowerCase();
    return blob.includes(q);
  });

  const handleSubmitRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!triggerHe.trim() && !triggerEn.trim()) {
      setFormError('נא להזין שאלה מזהה (בעברית או באנגלית).');
      return;
    }
    if (!responseHe.trim() && !responseEn.trim()) {
      setFormError('נא להזין תשובה מאושרת עבור האריה.');
      return;
    }
    setFormError('');

    await onCreateMemoryRule({
      scope,
      triggerQuestionHe: triggerHe.trim() || triggerEn.trim(),
      triggerQuestionEn: triggerEn.trim() || triggerHe.trim(),
      approvedResponseHe: responseHe.trim() || responseEn.trim(),
      approvedResponseEn: responseEn.trim() || responseHe.trim(),
      intentKeywordsHe: keywordsHe
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      intentKeywordsEn: keywordsEn
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      exactWording,
      preservedWords: preservedWordsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      pronunciationNotes: pronunciationNotes.trim(),
    });

    setTriggerHe('');
    setTriggerEn('');
    setResponseHe('');
    setResponseEn('');
    setKeywordsHe('');
    setKeywordsEn('');
    setPreservedWordsInput('');
    setPronunciationNotes('');
  };

  const aiGeneratedTurns = conversationTurns.filter((t) => t.originType === 'openai_suggested');

  return (
    <div className="space-y-6">
      {/* Memory Architecture Separation Summary (Section 3) */}
      <section className="p-5 rounded-xl bg-slate-900 border border-slate-800">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-100">
            זיכרון מתמשך, תשובות קבועות וכללי מפעיל · מנחה:{' '}
            <span className="font-mono text-amber-400">{activeHostHandle}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            הפרדה מלאה בזיכרון בין כלל שהמפעיל קבע, דוגמה מהקלטה, תשובה ש־OpenAI הציע ועובדה חיה מהשידור הנוכחי
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(Object.keys(ORIGIN_TYPE_HEADERS) as MemoryOriginType[]).map((key) => (
            <div key={key} className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
              <div className="font-bold text-slate-100 mb-1">
                {ORIGIN_TYPE_HEADERS[key].title}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {ORIGIN_TYPE_HEADERS[key].subtitle}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left/Right 5 cols: Create New Rule / Teach Lion Form */}
        <div className="lg:col-span-5">
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-amber-400" />
                <span>למד את האריה כלל חדש או תשובה קבועה (דו־לשוני)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                נסח בעברית ובאנגלית — המערכת תזהה לפי משמעות גם כשהצופה ישאל במילים אחרות או בשפה השנייה
              </p>
            </div>

            <form onSubmit={handleSubmitRule} className="space-y-3 text-xs">
              <div>
                <label htmlFor="rule-trigger-he" className="block text-slate-300 mb-1">
                  שאלה לדוגמה בעברית
                </label>
                <input
                  id="rule-trigger-he"
                  type="text"
                  value={triggerHe}
                  onChange={(e) => setTriggerHe(e.target.value)}
                  placeholder="למשל: אריה, מה הפרס למנצח הערב?"
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="rule-trigger-en" className="block text-slate-300 mb-1">
                  שאלה מקבילה באנגלית (English Trigger)
                </label>
                <input
                  id="rule-trigger-en"
                  type="text"
                  value={triggerEn}
                  onChange={(e) => setTriggerEn(e.target.value)}
                  placeholder="e.g., Lion, what is the prize for tonight's winner?"
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="rule-kw-he" className="block text-slate-400 mb-1">
                    מילות מפתח סמנטיות (עברית, מופרד בפסיק)
                  </label>
                  <input
                    id="rule-kw-he"
                    type="text"
                    value={keywordsHe}
                    onChange={(e) => setKeywordsHe(e.target.value)}
                    placeholder="פרס, מתנה למנצח, זכייה"
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="rule-kw-en" className="block text-slate-400 mb-1">
                    מילות מפתח באנגלית (English Keywords)
                  </label>
                  <input
                    id="rule-kw-en"
                    type="text"
                    value={keywordsEn}
                    onChange={(e) => setKeywordsEn(e.target.value)}
                    placeholder="prize, reward, winner gift"
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="rule-resp-he" className="block text-slate-300 mb-1">
                  התשובה המאושרת בעברית
                </label>
                <textarea
                  id="rule-resp-he"
                  rows={2}
                  value={responseHe}
                  onChange={(e) => setResponseHe(e.target.value)}
                  placeholder="הפרס הערב הוא אוזניות גיימינג מוזהבות לתומך המוביל!"
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="rule-resp-en" className="block text-slate-300 mb-1">
                  התשובה המאושרת באנגלית (Approved English Answer)
                </label>
                <textarea
                  id="rule-resp-en"
                  rows={2}
                  value={responseEn}
                  onChange={(e) => setResponseEn(e.target.value)}
                  placeholder="Tonight's prize is golden gaming headphones for our top supporter!"
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="rule-preserved" className="block text-slate-400 mb-1">
                    מילים לשמירה מדויקת
                  </label>
                  <input
                    id="rule-preserved"
                    type="text"
                    value={preservedWordsInput}
                    onChange={(e) => setPreservedWordsInput(e.target.value)}
                    placeholder="אוזניות גיימינג, סנייפ"
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="rule-pronunciation" className="block text-slate-400 mb-1">
                    הנחיית הגייה לקול
                  </label>
                  <input
                    id="rule-pronunciation"
                    type="text"
                    value={pronunciationNotes}
                    onChange={(e) => setPronunciationNotes(e.target.value)}
                    placeholder="להדגיש את שם הפרס"
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400">טווח זמן:</span>
                  {(['this_battle', 'tonight', 'permanent'] as MemoryScope[]).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setScope(sc)}
                      className={`px-2.5 py-1 rounded text-xs transition-colors ${
                        scope === sc
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {SCOPE_LABELS[sc]}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exactWording}
                    onChange={(e) => setExactWording(e.target.checked)}
                  />
                  <span>נוסח מדויק</span>
                </label>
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
                שמור כלל בזיכרון המנחה ({activeHostHandle})
              </button>
            </form>
          </section>
        </div>

        {/* Left/Right 7 cols: Search, Filter, Edit & Undo Memory Rules */}
        <div className="lg:col-span-7 space-y-5">
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-100">
                מאגר תשובות, תיקונים וכללים פעילים ({filteredRules.length})
              </h3>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                  <input
                    type="text"
                    aria-label="חיפוש בזיכרון"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="חפש לפי מילה בעברית או באנגלית..."
                    className="pr-8 pl-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-100 w-56"
                  />
                </div>

                <select
                  aria-label="סינון לפי מקור זיכרון"
                  value={filterOrigin}
                  onChange={(e) => setFilterOrigin(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                >
                  <option value="all">כל סוגי הזיכרון</option>
                  <option value="operator_rule">כללי מפעיל ותיקונים</option>
                  <option value="recording_example">דוגמאות מהקלטה</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {filteredRules.map((rule) => (
                <div
                  key={rule.id}
                  className={`p-4 rounded-lg border text-xs space-y-2 transition-opacity ${
                    rule.active
                      ? 'bg-slate-950 border-slate-800'
                      : 'bg-slate-950/40 border-slate-800/50 opacity-60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-amber-300">
                        {rule.originType === 'operator_rule' ? 'כלל מפעיל' : 'דוגמה מהקלטה'}
                      </span>
                      <span>·</span>
                      <span>טווח: {SCOPE_LABELS[rule.scope]}</span>
                      {rule.scope === 'this_battle' && (
                        <span className="font-mono">({rule.battleId || currentBattleId})</span>
                      )}
                      <span>·</span>
                      <span>{rule.exactWording ? 'נוסח מדויק מאושר' : 'ניסוח גמיש לפי סגנון'}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleMemoryRule(rule.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium border flex items-center gap-1 transition-colors ${
                        rule.active
                          ? 'bg-slate-800 hover:bg-slate-700 text-rose-300 border-slate-700'
                          : 'bg-emerald-950/60 text-emerald-300 border-emerald-700/50'
                      }`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{rule.active ? 'בטל תיקון / השבת' : 'הפעל כלל מחדש'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="p-2.5 rounded bg-slate-900 border border-slate-800/80 space-y-1">
                      <div className="text-[11px] text-slate-400">עברית (HE):</div>
                      <div className="text-slate-300">שאלה: &ldquo;{rule.triggerQuestionHe}&rdquo;</div>
                      <div className="text-amber-200 font-semibold">
                        תשובה: &ldquo;{rule.approvedResponseHe}&rdquo;
                      </div>
                    </div>

                    <div dir="ltr" className="p-2.5 rounded bg-slate-900 border border-slate-800/80 space-y-1 text-left">
                      <div className="text-[11px] text-slate-400">English (EN):</div>
                      <div className="text-slate-300">Q: &ldquo;{rule.triggerQuestionEn}&rdquo;</div>
                      <div className="text-sky-200 font-semibold">
                        A: &ldquo;{rule.approvedResponseEn}&rdquo;
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                    <span>
                      מילות מפתח:{' '}
                      <span className="text-slate-300">
                        {[...rule.intentKeywordsHe, ...rule.intentKeywordsEn].join(', ') || 'זיהוי אוטומטי'}
                      </span>
                    </span>
                    {rule.preservedWords.length > 0 && (
                      <span>
                        מילים שמורות: <strong className="text-slate-200">{rule.preservedWords.join(', ')}</strong>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* List of Recent New AI Answers ("תשובות חדשות") with Context */}
          <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-slate-100">
              רשימת ״תשובות חדשות״ שנוצרו בזמן אמת ({aiGeneratedTurns.length})
            </h3>
            {aiGeneratedTurns.length === 0 ? (
              <p className="text-xs text-slate-400">
                כל שאלה חדשה שאינה בזיכרון הקבוע תיענה בזמן אמת ותופיע כאן עם ההקשר שלה.
              </p>
            ) : (
              <div className="space-y-2">
                {aiGeneratedTurns.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-slate-300">
                        <strong>{t.viewerName}:</strong> &ldquo;{t.questionText}&rdquo;
                      </div>
                      <div className="text-sky-300 mt-0.5">
                        <strong>תשובת AI:</strong> &ldquo;{t.answerText}&rdquo;
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      באטל: {t.battleId}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
