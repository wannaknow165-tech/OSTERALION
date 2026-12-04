/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BattleEventType,
  BattleLearningSource,
  ConversationTurn,
  DirectorCommandLog,
  HostStyleProfile,
  Language,
  LearnedPatternCard,
  LionIdleId,
  LionMotionState,
  LiveScoreboardState,
  MemoryRuleEntry,
  MemoryScope,
  SourceInputType,
  StructuredEffectDescriptor,
  TeachMeCard,
  TestBattleReport,
  TranscriptSegment,
  VideoProviderMode,
} from './types/ostera';
import {
  INITIAL_DIRECTOR_LOGS,
  INITIAL_EFFECT_ASSETS,
  INITIAL_HOST_HANDLE,
  INITIAL_MEMORY_RULES,
  INITIAL_PATTERN_CARDS,
  INITIAL_SCOREBOARD,
  INITIAL_SOURCES,
  INITIAL_STYLE_PROFILE,
  INITIAL_TEACH_ME_CARDS,
  INITIAL_TRANSCRIPT_SEGMENTS,
} from './data/seedOsteraData';
import { selectNextIdleMotion } from './utils/battleEngine';
import { LiveBroadcastTab } from './components/LiveBroadcastTab';
import { LearningStudioTab } from './components/LearningStudioTab';
import { MemoryManagerTab } from './components/MemoryManagerTab';
import { EffectsAndIdlesTab } from './components/EffectsAndIdlesTab';
import {
  Square,
  Play,
  Mic,
  MessageSquare,
  Cpu,
  Video,
  Radio,
  Clock,
  UserCheck,
} from 'lucide-react';

type ActiveTab = 'live' | 'learning' | 'memory' | 'effects';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('live');
  const [activeHostHandle, setActiveHostHandle] = useState<string>(INITIAL_HOST_HANDLE);
  const [hostHandleDraft, setHostHandleDraft] = useState<string>(INITIAL_HOST_HANDLE);

  const [sources, setSources] = useState<BattleLearningSource[]>(INITIAL_SOURCES);
  const [transcripts, setTranscripts] = useState<TranscriptSegment[]>(INITIAL_TRANSCRIPT_SEGMENTS);
  const [patternCards, setPatternCards] = useState<LearnedPatternCard[]>(INITIAL_PATTERN_CARDS);
  const [styleProfiles, setStyleProfiles] = useState<Record<string, HostStyleProfile>>({
    [INITIAL_HOST_HANDLE]: INITIAL_STYLE_PROFILE,
  });
  const [memoryRules, setMemoryRules] = useState<MemoryRuleEntry[]>(INITIAL_MEMORY_RULES);
  const [teachMeCards, setTeachMeCards] = useState<TeachMeCard[]>(INITIAL_TEACH_ME_CARDS);
  const [effectAssets, setEffectAssets] = useState<StructuredEffectDescriptor[]>(INITIAL_EFFECT_ASSETS);
  const [scoreboard, setScoreboard] = useState<LiveScoreboardState>(INITIAL_SCOREBOARD);
  const [conversationTurns, setConversationTurns] = useState<ConversationTurn[]>([]);
  const [directorLogs, setDirectorLogs] = useState<DirectorCommandLog[]>(INITIAL_DIRECTOR_LOGS);
  const [latestTestReport, setLatestTestReport] = useState<TestBattleReport | null>(null);
  const [bigEffectCooldownMs, setBigEffectCooldownMs] = useState<number>(4500);

  // Separate connection statuses (Section 6)
  const [connections, setConnections] = useState<{
    audioInConnected: boolean;
    chatEventsConnected: boolean;
    openaiConnected: boolean;
    odysseyVideoMode: VideoProviderMode;
    boosteraOutputConnected: boolean;
    externalAudioFaceSyncSupported: boolean;
    billedSessionActive: boolean;
    accumulatedBilledSeconds: number;
    liveAiFramesCount: number;
    backupFramesCount: number;
  }>({
    audioInConnected: true,
    chatEventsConnected: true,
    openaiConnected: true,
    odysseyVideoMode: 'live_ai',
    boosteraOutputConnected: true,
    externalAudioFaceSyncSupported: true,
    billedSessionActive: true,
    accumulatedBilledSeconds: 185,
    liveAiFramesCount: 4320,
    backupFramesCount: 180,
  });

  // Real-time Stage Motion, Speech, & Effect State
  const [currentIdle, setCurrentIdle] = useState<LionIdleId>('sit_breathe');
  const [activeMotionOverride, setActiveMotionOverride] = useState<LionMotionState | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [currentSpokenText, setCurrentSpokenText] = useState<string>(
    'אריה על הקו — האוזניים לצ׳אט והעיניים על לוח הניקוד.'
  );
  const [currentResponseId, setCurrentResponseId] = useState<string>('resp-init-001');
  const [activeEffect, setActiveEffect] = useState<StructuredEffectDescriptor | null>(null);

  // Emergency & Audio controls
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [effectsDisabled, setEffectsDisabled] = useState<boolean>(false);
  const [fullStopActive, setFullStopActive] = useState<boolean>(false);
  const [isRunningAcceptanceTest, setIsRunningAcceptanceTest] = useState<boolean>(false);

  // Gemini All-In-One: Live Voice Transcription & Gemini Omni 9:16 Video Generation
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState<boolean>(false);
  const [videoGenError, setVideoGenError] = useState<string | null>(null);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState<boolean>(false);

  // Track spoken response IDs so switching to backup video mid-question never replays the same answer twice (Section 7.5)
  const spokenResponseIdsRef = useRef<Set<string>>(new Set());
  const activeHtmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const idleSeedRef = useRef<number>(1);
  const motionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const effectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Speak text on separated primary audio channel (prevents self-hearing feedback loop)
  const speakResponse = useCallback(
    (text: string, lang: Language, responseId: string, audioDataUrl?: string | null) => {
      if (spokenResponseIdsRef.current.has(responseId)) {
        // Already spoken or currently speaking this responseId — never play twice on provider failover!
        return;
      }
      spokenResponseIdsRef.current.add(responseId);
      setCurrentSpokenText(text);
      setCurrentResponseId(responseId);

      if (isMuted || fullStopActive) {
        return;
      }

      if (activeHtmlAudioRef.current) {
        activeHtmlAudioRef.current.pause();
        activeHtmlAudioRef.current = null;
      }

      if (audioDataUrl) {
        try {
          const audio = new Audio(audioDataUrl);
          activeHtmlAudioRef.current = audio;
          audio.onplay = () => setIsSpeaking(true);
          audio.onended = () => {
            setIsSpeaking(false);
            activeHtmlAudioRef.current = null;
          };
          audio.onerror = () => {
            setIsSpeaking(false);
            activeHtmlAudioRef.current = null;
          };
          audio.play().catch(() => {
            setIsSpeaking(true);
            setTimeout(() => setIsSpeaking(false), 2400);
          });
          return;
        } catch {
          // Fall through to Web Speech API fallback
        }
      }

      // Fallback: Web Speech API
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = lang === 'he' ? 'he-IL' : 'en-US';
          utterance.rate = 1.04;
          utterance.onstart = () => setIsSpeaking(true);
          utterance.onend = () => setIsSpeaking(false);
          utterance.onerror = () => setIsSpeaking(false);
          window.speechSynthesis.speak(utterance);
        } catch {
          setIsSpeaking(true);
          setTimeout(() => setIsSpeaking(false), 2400);
        }
      } else {
        setIsSpeaking(true);
        setTimeout(() => setIsSpeaking(false), 2400);
      }
    },
    [isMuted, fullStopActive]
  );

  const triggerTemporaryMotion = useCallback((motion: LionMotionState, durationMs = 3200) => {
    if (motionTimeoutRef.current) clearTimeout(motionTimeoutRef.current);
    setActiveMotionOverride(motion);
    motionTimeoutRef.current = setTimeout(() => {
      setActiveMotionOverride(null);
    }, durationMs);
  }, []);

  const triggerTemporaryEffect = useCallback(
    (effect: StructuredEffectDescriptor | undefined) => {
      if (!effect || effectsDisabled || fullStopActive) return;
      if (effectTimeoutRef.current) clearTimeout(effectTimeoutRef.current);
      setActiveEffect(effect);
      effectTimeoutRef.current = setTimeout(() => {
        setActiveEffect(null);
      }, effect.durationMs || 3000);
    },
    [effectsDisabled, fullStopActive]
  );

  // Fetch initial persistent state from server
  const refreshServerState = useCallback(async () => {
    try {
      const res = await fetch('/api/ostera/state');
      if (!res.ok) return;
      const data = await res.json();
      setActiveHostHandle(data.activeHostHandle);
      setHostHandleDraft(data.activeHostHandle);
      setSources(data.sources);
      setTranscripts(data.transcripts);
      setPatternCards(data.patternCards);
      setStyleProfiles(data.styleProfiles);
      setMemoryRules(data.memoryRules);
      setTeachMeCards(data.teachMeCards);
      setEffectAssets(data.effectAssets);
      setScoreboard(data.scoreboard);
      setConversationTurns(data.conversationTurns);
      setDirectorLogs(data.directorLogs);
      setBigEffectCooldownMs(data.bigEffectCooldownMs);
      setConnections(data.connections);
      setLatestTestReport(data.latestTestReport);
    } catch (err) {
      console.error('Failed to load OSTERA state:', err);
    }
  }, []);

  useEffect(() => {
    refreshServerState();
  }, [refreshServerState]);

  // Non-repeating Idle rotation loop (Section 4)
  useEffect(() => {
    if (fullStopActive) return;
    const { nextIdle, durationMs } = selectNextIdleMotion(currentIdle, idleSeedRef.current);
    const timer = setTimeout(() => {
      idleSeedRef.current += 1;
      setCurrentIdle(nextIdle);
    }, durationMs);
    return () => clearTimeout(timer);
  }, [currentIdle, fullStopActive]);

  // Increment live billed session duration counter every second while active
  useEffect(() => {
    if (!connections.billedSessionActive) return;
    const timer = setInterval(() => {
      setConnections((prev) => ({
        ...prev,
        accumulatedBilledSeconds: prev.accumulatedBilledSeconds + 1,
        liveAiFramesCount:
          prev.odysseyVideoMode === 'live_ai'
            ? prev.liveAiFramesCount + 24
            : prev.liveAiFramesCount,
        backupFramesCount:
          prev.odysseyVideoMode !== 'live_ai'
            ? prev.backupFramesCount + 24
            : prev.backupFramesCount,
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, [connections.billedSessionActive]);

  // Handler: Ask the Lion a viewer question
  const handleAskQuestion = async (viewerName: string, questionText: string) => {
    // Exit idle naturally and start listening
    setActiveMotionOverride('head_tilt_listen');
    const res = await fetch('/api/ostera/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        viewerName,
        questionText,
        hostHandle: activeHostHandle,
        useGeminiTts: true,
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const turn: ConversationTurn = data.turn;

    setConversationTurns((prev) => [turn, ...prev]);
    if (data.teachMeCard) {
      setTeachMeCards((prev) => [data.teachMeCard, ...prev]);
    }

    triggerTemporaryMotion(turn.motionTriggered, 3400);
    if (turn.effectTriggered) {
      triggerTemporaryEffect(turn.effectTriggered);
    }
    speakResponse(turn.answerText, turn.language, turn.responseId, data.audioDataUrl);
  };

  // Handler: Speak directly to the Lion via Microphone (Gemini 3.5 Transcribe -> Decision Engine -> Gemini 3.8 TTS)
  const handleVoiceAskQuestion = async (
    audioBase64: string,
    mimeType: string,
    viewerName: string
  ) => {
    setIsTranscribingVoice(true);
    setActiveMotionOverride('head_tilt_listen');
    try {
      const res = await fetch('/api/ostera/voice-ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewerName,
          audioBase64,
          mimeType,
          hostHandle: activeHostHandle,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const turn: ConversationTurn = data.turn;

      setConversationTurns((prev) => [turn, ...prev]);
      if (data.teachMeCard) {
        setTeachMeCards((prev) => [data.teachMeCard, ...prev]);
      }

      triggerTemporaryMotion(turn.motionTriggered, 3400);
      if (turn.effectTriggered) {
        triggerTemporaryEffect(turn.effectTriggered);
      }
      speakResponse(turn.answerText, turn.language, turn.responseId, data.audioDataUrl);
    } finally {
      setIsTranscribingVoice(false);
    }
  };

  // Helper: Synthesize a real 9:16 WebM video clip from the Lion reference photo using Gemini choreography
  const renderFreeKeyCanvasVideo9x16 = async (
    ledColor = '#F59E0B',
    captionHe = 'אריה בשידור חי — מביט בלוח הניקוד ומוביל את הבאטל!'
  ): Promise<string | null> => {
    if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') return null;
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 360;
        canvas.height = 640;
        const ctx = canvas.getContext('2d');
        if (!ctx || typeof canvas.captureStream !== 'function') {
          resolve(null);
          return;
        }

        const stream = canvas.captureStream(24);
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType });
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          resolve(URL.createObjectURL(blob));
        };

        recorder.start();
        let frame = 0;
        const totalFrames = 60; // 2.5 seconds smooth loop at 24fps
        const interval = setInterval(() => {
          const t = (frame / totalFrames) * Math.PI * 2;
          const scale = 1.03 + Math.sin(t) * 0.022;
          const panX = Math.sin(t * 1.5) * 7;
          const panY = Math.cos(t) * 5;
          const tiltRad = Math.sin(t) * 0.015;

          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.save();
          ctx.translate(canvas.width / 2 + panX, canvas.height / 2 + panY);
          ctx.rotate(tiltRad);
          ctx.scale(scale, scale);
          ctx.drawImage(img, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
          ctx.restore();

          // Dynamic Gemini LED Studio Glow
          const grad = ctx.createRadialGradient(180, 180, 20, 180, 220, 260);
          grad.addColorStop(0, `${ledColor}44`);
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Live voice waveform bars at bottom center
          ctx.fillStyle = ledColor;
          for (let i = 0; i < 16; i++) {
            const barH = 6 + Math.abs(Math.sin(t * 3 + i * 0.6)) * 18;
            ctx.fillRect(108 + i * 9, 495 - barH / 2, 5, barH);
          }

          // Subtle live Gemini Video watermark badge
          ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
          ctx.fillRect(14, 512, 332, 32);
          ctx.fillStyle = '#FDE68A';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(captionHe.slice(0, 46), 180, 532);

          frame += 1;
          if (frame >= totalFrames) {
            clearInterval(interval);
            recorder.stop();
          }
        }, 1000 / 24);
      };
      img.onerror = () => resolve(null);
      img.src = '/src/assets/images/lion_host_9_16_1795291570189.jpg';
    });
  };

  // Handler: Generate 9:16 Video Clip of the Lion using Gemini (Paid Omni or Free-Tier Gemini 4 Hydrogen + TTS 9:16 Engine)
  const handleGenerateOmniVideoClip = async (
    promptHe: string,
    promptEn: string,
    motionStateForClip: LionMotionState
  ) => {
    setIsGeneratingVideo(true);
    setVideoGenError(null);
    try {
      const res = await fetch('/api/ostera/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promptHe,
          promptEn,
          motionState: motionStateForClip,
          spokenLine: currentSpokenText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVideoGenError(data.error || 'שגיאה בהפקת וידאו 9:16 ב־Gemini');
        return;
      }
      if (data.videoDataUrl) {
        setGeneratedVideoUrl(data.videoDataUrl);
      } else if (data.fallbackToCanvasVideo) {
        const blobUrl = await renderFreeKeyCanvasVideo9x16(
          data.ledColor || '#F59E0B',
          data.spokenLineHe || currentSpokenText
        );
        if (blobUrl) {
          setGeneratedVideoUrl(blobUrl);
        }
        if (data.spokenLineHe) {
          speakResponse(
            data.spokenLineHe,
            'he',
            `vid-resp-${Date.now()}`,
            data.audioDataUrl
          );
        }
      }
    } catch (err) {
      setVideoGenError(err instanceof Error ? err.message : 'שגיאה בחיבור לשרת וידאו');
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  // Handler: Dispatch a live Battle Event
  const handleDispatchEvent = async (
    type: BattleEventType,
    senderName?: string,
    verified = true
  ) => {
    const res = await fetch('/api/ostera/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        senderName,
        verified,
        battleId: scoreboard.battleId,
        room: scoreboard.room,
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setScoreboard(data.scoreboard);

    if (data.evaluation?.shouldProcess) {
      triggerTemporaryMotion(data.evaluation.motion, 3600);
      if (data.evaluation.effect) {
        triggerTemporaryEffect(data.evaluation.effect);
      }
      if (data.evaluation.spokenLineHe) {
        const respId = `evt-resp-${data.event.id}`;
        speakResponse(data.evaluation.spokenLineHe, 'he', respId);
      }
    }
  };

  // Handler: Toggle scoreboard connection
  const handleToggleScoreboardConnection = async (connected: boolean) => {
    const res = await fetch('/api/ostera/scoreboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connected }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setScoreboard(data.scoreboard);
  };

  // Handler: Start new battle session (to verify battle-scoped vs permanent memory rules)
  const handleStartNewBattleSession = async () => {
    const res = await fetch('/api/ostera/scoreboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ startNewBattleSession: true }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setScoreboard(data.scoreboard);
  };

  // Handler: Save operator rule / correction / Teach Me resolution
  const handleSaveCorrectionOrTeach = async (payload: {
    scope: MemoryScope;
    triggerQuestionHe: string;
    triggerQuestionEn: string;
    approvedResponseHe: string;
    approvedResponseEn: string;
    intentKeywordsHe?: string[];
    intentKeywordsEn?: string[];
    exactWording: boolean;
    preservedWords?: string[];
    pronunciationNotes?: string;
    teachCardId?: string;
    turnIdToPromote?: string;
  }) => {
    const res = await fetch('/api/ostera/memory-rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        hostHandle: activeHostHandle,
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setMemoryRules(data.memoryRules);
    setTeachMeCards(data.teachMeCards);
    setConversationTurns(data.conversationTurns);
  };

  // Handler: Toggle/Undo a memory rule
  const handleToggleMemoryRule = async (ruleId: string) => {
    const res = await fetch(`/api/ostera/memory-rules/${ruleId}/toggle`, {
      method: 'PATCH',
    });
    if (!res.ok) return;
    const data = await res.json();
    setMemoryRules(data.memoryRules);
  };

  // Handler: Add or re-ingest battle learning source
  const handleAddOrReingestSource = async (payload: {
    title: string;
    hostHandle: string;
    opponentHandle: string;
    inputType: SourceInputType;
    urlOrPath: string;
    hasAudio: boolean;
    hasVideo: boolean;
    hasEvents: boolean;
  }) => {
    const res = await fetch('/api/ostera/sources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const data = await res.json();
    setSources(data.sources);
    setPatternCards(data.patternCards);
  };

  // Handler: Update editable host style profile
  const handleUpdateStyleProfile = async (profile: HostStyleProfile) => {
    const res = await fetch('/api/ostera/style-profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    if (!res.ok) return;
    const data = await res.json();
    setStyleProfiles((prev) => ({
      ...prev,
      [activeHostHandle]: data.styleProfile,
    }));
  };

  // Handler: Send in-shot Director command
  const handleSendDirectorCommand = async (
    instructionHe: string,
    instructionEn: string,
    motion?: LionMotionState
  ) => {
    const res = await fetch('/api/ostera/director', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instructionHe,
        instructionEn,
        motionState: motion,
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setDirectorLogs(data.directorLogs);
    triggerTemporaryMotion(data.directorLog.motionState, 4000);
  };

  // Handler: Update connections or stop billed session
  const handleUpdateConnections = async (updates: {
    openaiConnected?: boolean;
    odysseyVideoMode?: VideoProviderMode;
    externalAudioFaceSyncSupported?: boolean;
    stopBilledSessions?: boolean;
    billedSessionActive?: boolean;
    bigEffectCooldownMs?: number;
  }) => {
    const res = await fetch('/api/ostera/connections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!res.ok) return;
    const data = await res.json();
    setConnections((prev) => ({ ...prev, ...data.connections }));
    if (typeof data.bigEffectCooldownMs === 'number') {
      setBigEffectCooldownMs(data.bigEffectCooldownMs);
    }
    // Refresh turns if OpenAI just reconnected
    if (updates.openaiConnected) {
      refreshServerState();
    }
  };

  // Handler: Create custom effect asset
  const handleCreateEffectAsset = async (payload: {
    name: string;
    color: string;
    zone: StructuredEffectDescriptor['zone'];
    intensity: number;
    durationMs: number;
    soundCue: string;
    associatedTrigger: BattleEventType | 'custom_ai';
  }) => {
    const res = await fetch('/api/ostera/effects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const data = await res.json();
    setEffectAssets(data.effectAssets);
  };

  // Handler: Run 4-minute acceptance test battle
  const handleRunAcceptanceTestBattle = async () => {
    setIsRunningAcceptanceTest(true);
    try {
      const res = await fetch('/api/ostera/run-acceptance-battle', {
        method: 'POST',
      });
      if (res.ok) {
        await refreshServerState();
      }
    } finally {
      setIsRunningAcceptanceTest(false);
    }
  };

  // Handler: Switch active host handle
  const handleSwitchHostHandle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostHandleDraft.trim()) return;
    const res = await fetch('/api/ostera/host', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostHandle: hostHandleDraft.trim() }),
    });
    if (!res.ok) return;
    await refreshServerState();
  };

  const totalFrames = Math.max(
    connections.liveAiFramesCount + connections.backupFramesCount,
    1
  );
  const liveFramesRatioPct = Math.round(
    (connections.liveAiFramesCount / totalFrames) * 100
  );

  const effectiveMotionState: LionMotionState = fullStopActive
    ? 'calm_return_chair'
    : activeMotionOverride || (isSpeaking ? 'speaking_active' : currentIdle);

  const formatBilledDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 (Brand wordmark | 4 single-line nav links | 1 primary action button) */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-slate-800 bg-slate-950">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#live"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('live');
          }}
          className="text-lg font-bold tracking-tight text-amber-400 whitespace-nowrap shrink-0"
        >
          OSTERA LION LIVE
        </a>

        {/* Zone 2: 4 single-line text navigation links */}
        <nav
          aria-label="ניווט ראשי"
          className="flex items-center gap-6 text-sm font-medium text-slate-300 overflow-x-auto"
        >
          <a
            href="#live"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('live');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'live'
                ? 'text-amber-400 border-amber-400 font-semibold'
                : 'border-transparent hover:text-white'
            }`}
          >
            לייב
          </a>
          <a
            href="#learning"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('learning');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'learning'
                ? 'text-amber-400 border-amber-400 font-semibold'
                : 'border-transparent hover:text-white'
            }`}
          >
            למידה ({sources.length})
          </a>
          <a
            href="#memory"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('memory');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'memory'
                ? 'text-amber-400 border-amber-400 font-semibold'
                : 'border-transparent hover:text-white'
            }`}
          >
            זיכרון ({memoryRules.length})
          </a>
          <a
            href="#effects"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('effects');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'effects'
                ? 'text-amber-400 border-amber-400 font-semibold'
                : 'border-transparent hover:text-white'
            }`}
          >
            אפקטים ו־Idles
          </a>
        </nav>

        {/* Zone 3: 1 Primary Action Button (Stop / Start Billed Sessions) */}
        <div className="flex items-center gap-3 shrink-0">
          {connections.billedSessionActive ? (
            <button
              type="button"
              onClick={() => handleUpdateConnections({ stopBilledSessions: true })}
              className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              עצור סשנים מחויבים ({formatBilledDuration(connections.accumulatedBilledSeconds)})
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                handleUpdateConnections({
                  billedSessionActive: true,
                  odysseyVideoMode: 'live_ai',
                })
              }
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              חדש סשן וידאו וקול חי
            </button>
          )}
        </div>
      </header>

      {/* Secondary Operator Workspace Toolbar: 5 Separate Connection Statuses + Active Host Selector + Billed Usage Duration (Section 6) */}
      <div className="px-6 py-2.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span className="text-slate-400 font-medium">סטטוס חיבורים:</span>
          <span className="flex items-center gap-1">
            <Mic className="w-3.5 h-3.5 text-emerald-400" />
            <span>אודיו נכנס: {connections.audioInConnected ? 'מחובר (מופרד מקול האריה)' : 'מנותק'}</span>
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            <span>צ׳אט ואירועים: {connections.chatEventsConnected ? 'מחובר' : 'מנותק'}</span>
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <Cpu
              className={`w-3.5 h-3.5 ${
                connections.openaiConnected ? 'text-emerald-400' : 'text-rose-400'
              }`}
            />
            <span>
              מנוע AI (Gemini + OpenAI תמלול/קול/שיחה):{' '}
              <strong className={connections.openaiConnected ? 'text-emerald-300' : 'text-rose-300'}>
                {connections.openaiConnected ? 'GEMINI_API_KEY פעיל בשרת' : 'בגיבוי מקומי'}
              </strong>
            </span>
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <Video className="w-3.5 h-3.5 text-amber-400" />
            <span>
              ספק וידאו 9:16:{' '}
              <strong className="text-amber-300">
                {connections.odysseyVideoMode === 'live_ai'
                  ? 'Gemini Omni Flash / Odyssey חי'
                  : connections.odysseyVideoMode === 'backup_video'
                  ? 'וידאו גיבוי'
                  : 'סימולציה'}
              </strong>
            </span>
          </span>
          <span>·</span>
          <span className="flex items-center gap-1">
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
            <span>יציאת שידור: BOOSTERA 9:16 פעילה</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <form onSubmit={handleSwitchHostHandle} className="flex items-center gap-1.5">
            <label htmlFor="active-host-input" className="text-slate-400">
              ידית מנחה:
            </label>
            <input
              id="active-host-input"
              type="text"
              value={hostHandleDraft}
              onChange={(e) => setHostHandleDraft(e.target.value)}
              className="px-2 py-1 text-xs font-mono rounded bg-slate-950 border border-slate-800 text-amber-300 w-28"
            />
            <button
              type="submit"
              className="px-2 py-1 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
            >
              החלף מנחה
            </button>
          </form>

          <div className="flex items-center gap-1.5 font-mono text-slate-300 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>משך שימוש בפועל: {formatBilledDuration(connections.accumulatedBilledSeconds)}</span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
        {activeTab === 'live' && (
          <LiveBroadcastTab
            activeHostHandle={activeHostHandle}
            scoreboard={scoreboard}
            conversationTurns={conversationTurns}
            teachMeCards={teachMeCards}
            directorLogs={directorLogs}
            motionState={effectiveMotionState}
            isSpeaking={isSpeaking}
            currentSpokenText={currentSpokenText}
            currentResponseId={currentResponseId}
            activeEffect={activeEffect}
            videoMode={connections.odysseyVideoMode}
            externalAudioFaceSyncSupported={connections.externalAudioFaceSyncSupported}
            openaiConnected={connections.openaiConnected}
            isMuted={isMuted}
            effectsDisabled={effectsDisabled}
            fullStopActive={fullStopActive}
            liveFramesRatioPct={liveFramesRatioPct}
            latestTestReport={latestTestReport}
            isRunningAcceptanceTest={isRunningAcceptanceTest}
            generatedVideoUrl={generatedVideoUrl}
            isGeneratingVideo={isGeneratingVideo}
            videoGenError={videoGenError}
            isTranscribingVoice={isTranscribingVoice}
            onAskQuestion={handleAskQuestion}
            onVoiceAskQuestion={handleVoiceAskQuestion}
            onGenerateOmniVideoClip={handleGenerateOmniVideoClip}
            onClearGeneratedVideo={() => setGeneratedVideoUrl(null)}
            onDispatchEvent={handleDispatchEvent}
            onToggleScoreboardConnection={handleToggleScoreboardConnection}
            onStartNewBattleSession={handleStartNewBattleSession}
            onSaveCorrectionOrTeach={handleSaveCorrectionOrTeach}
            onSendDirectorCommand={handleSendDirectorCommand}
            onToggleMute={() => {
              setIsMuted((prev) => !prev);
              if (activeHtmlAudioRef.current) {
                activeHtmlAudioRef.current.pause();
                activeHtmlAudioRef.current = null;
              }
              if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
            }}
            onToggleEffectsDisabled={() => {
              setEffectsDisabled((prev) => !prev);
              setActiveEffect(null);
            }}
            onFullStop={() => {
              setFullStopActive((prev) => !prev);
              setActiveEffect(null);
              setIsSpeaking(false);
              if (activeHtmlAudioRef.current) {
                activeHtmlAudioRef.current.pause();
                activeHtmlAudioRef.current = null;
              }
              if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
              handleUpdateConnections({ stopBilledSessions: true });
            }}
            onUpdateConnections={handleUpdateConnections}
            onRunAcceptanceTestBattle={handleRunAcceptanceTestBattle}
          />
        )}

        {activeTab === 'learning' && (
          <LearningStudioTab
            activeHostHandle={activeHostHandle}
            sources={sources}
            transcripts={transcripts}
            patternCards={patternCards}
            styleProfile={styleProfiles[activeHostHandle] || INITIAL_STYLE_PROFILE}
            onAddOrReingestSource={handleAddOrReingestSource}
            onUpdateStyleProfile={handleUpdateStyleProfile}
          />
        )}

        {activeTab === 'memory' && (
          <MemoryManagerTab
            activeHostHandle={activeHostHandle}
            currentBattleId={scoreboard.battleId}
            memoryRules={memoryRules}
            conversationTurns={conversationTurns}
            teachMeCards={teachMeCards}
            onCreateMemoryRule={handleSaveCorrectionOrTeach}
            onToggleMemoryRule={handleToggleMemoryRule}
          />
        )}

        {activeTab === 'effects' && (
          <EffectsAndIdlesTab
            effectAssets={effectAssets}
            activeIdleOrMotion={effectiveMotionState}
            bigEffectCooldownMs={bigEffectCooldownMs}
            onTriggerEffectNow={(eff) => {
              triggerTemporaryEffect(eff);
              setActiveTab('live');
            }}
            onCreateEffectAsset={handleCreateEffectAsset}
            onSelectIdleMotion={(idleId) => {
              setCurrentIdle(idleId);
              setActiveMotionOverride(null);
            }}
            onUpdateCooldown={(ms) => handleUpdateConnections({ bigEffectCooldownMs: ms })}
          />
        )}
      </main>
    </div>
  );
}
