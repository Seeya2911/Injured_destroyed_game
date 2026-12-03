import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  UNIT_META,
  formatInjuredCountsPhrase,
  type ClientGameView,
  type ReplayFrame,
} from '@injured-destroyed/shared';
import { CallLogMargin } from './CallLogMargin';
import { Button, Grid, Panel, Roster } from './ui';

interface ReplayScreenProps {
  view: ClientGameView;
  rematchDeclinedBy?: string | null;
  onRequestRematch: () => Promise<{ ok: boolean; error?: string }>;
  onAcceptRematch?: () => Promise<{ ok: boolean; error?: string }>;
  onDeclineRematch?: () => Promise<{ ok: boolean; error?: string }>;
  onCancelRematch?: () => Promise<{ ok: boolean; error?: string }>;
  onLeaveRoom?: () => void;
}

function describeFrame(frame: ReplayFrame | undefined, you: 0 | 1): string {
  if (!frame) return 'Initial secret placements revealed for both players.';
  const actorName = frame.actor === you ? 'You' : 'Opponent';
  switch (frame.kind) {
    case 'call': {
      const inj = formatInjuredCountsPhrase(frame.injuredCounts);
      if (frame.hit === 'unit' && frame.destroyedUnitType) {
        return `${actorName} called ${frame.cell} — ${UNIT_META[frame.destroyedUnitType].label} destroyed!${inj ? ` ${inj}` : ''}`;
      }
      if (frame.hit === 'mine') {
        return `${actorName} called ${frame.cell} — Mine triggered!${inj ? ` ${inj}` : ''}`;
      }
      if (frame.hit === 'decoy') {
        const fakeLabel = frame.decoyFakeType ? UNIT_META[frame.decoyFakeType].label : 'Unit';
        return `${actorName} called ${frame.cell} — ${fakeLabel} Decoy revealed!${inj ? ` ${inj}` : ''}`;
      }
      return `${actorName} called ${frame.cell} — ${inj || 'Nothing'}`;
    }
    case 'tank_scan':
      return `${actorName} scanned ${
        frame.scanAxis === 'row' ? `Row ${frame.scanTarget}` : `Column ${frame.scanTarget}`
      } — ${frame.scanDetected ? 'Something here' : 'Nothing here'}`;
    case 'place_mine':
      return `${actorName} planted a Mine at ${frame.cell}`;
    case 'place_decoy': {
      const fakeLabel = frame.decoyFakeType ? UNIT_META[frame.decoyFakeType].label : 'Unit';
      return `${actorName} placed a ${fakeLabel} Decoy at ${frame.cell}`;
    }
    case 'turn_skipped':
      return `${frame.skippedPlayer === you ? 'Your' : "Opponent's"} normal turn was skipped by Mine!`;
    case 'turn_timeout':
      return `${actorName} ran out of time`;
    default:
      return 'Move recorded';
  }
}

export function ReplayScreen({
  view,
  rematchDeclinedBy = null,
  onRequestRematch,
  onAcceptRematch,
  onDeclineRematch,
  onCancelRematch,
  onLeaveRoom,
}: ReplayScreenProps) {
  const replay = view.replay;
  const totalSteps = replay?.frames.length ?? 0;
  const [showReplayViewer, setShowReplayViewer] = useState(false);
  const [step, setStep] = useState<number>(totalSteps);
  const [autoPlay, setAutoPlay] = useState(false);
  const [sharedCopied, setSharedCopied] = useState(false);

  useEffect(() => {
    setStep(totalSteps);
  }, [totalSteps]);

  useEffect(() => {
    if (!autoPlay) return;
    if (step >= totalSteps) {
      setAutoPlay(false);
      return;
    }
    const timer = window.setInterval(() => {
      setStep((s) => {
        if (s >= totalSteps) {
          setAutoPlay(false);
          return s;
        }
        return s + 1;
      });
    }, 850);
    return () => window.clearInterval(timer);
  }, [autoPlay, step, totalSteps]);

  const youWon = view.winner === view.you;
  const opponentIndex = view.you === 0 ? 1 : 0;

  const stats = useMemo(() => {
    const myCalls = view.logs.filter((l) => l.kind === 'call' && l.actor === view.you);
    const orderedMyCalls = [...myCalls].reverse();
    let hits = 0;
    let streak = 0;
    let bestStreak = 0;

    for (const c of orderedMyCalls) {
      const isHit =
        c.hit === 'unit' || Object.keys(c.injuredCounts ?? {}).length > 0;
      if (isHit) {
        hits += 1;
        streak += 1;
        if (streak > bestStreak) bestStreak = streak;
      } else {
        streak = 0;
      }
    }

    const callsCount = myCalls.length;
    const accuracy = callsCount > 0 ? Math.round((hits / callsCount) * 100) : 0;
    const unitsLost = view.yourRoster.filter((u) => !u.alive).length;

    return { callsCount, accuracy, bestStreak, unitsLost };
  }, [view.logs, view.you, view.yourRoster]);

  const handleShare = async () => {
    const text = `Injured & Destroyed — ${youWon ? 'VICTORY' : 'DEFEAT'} in ${view.turnNumber} turns (${stats.callsCount} calls, ${stats.accuracy}% accuracy)!`;
    try {
      await navigator.clipboard.writeText(text);
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!showReplayViewer) {
    const accent = youWon ? '#F5C84C' : '#FF4D5E';
    const ringBorder = youWon ? 'rgba(245, 200, 76, 0.14)' : 'rgba(255, 77, 94, 0.14)';
    const radialBg = youWon
      ? 'radial-gradient(circle at 50% 34%, rgba(245,200,76,0.16) 0%, rgba(10,21,32,0) 60%)'
      : 'radial-gradient(circle at 50% 34%, rgba(255,77,94,0.16) 0%, rgba(10,21,32,0) 60%)';

    return (
      <div className="relative h-full w-full overflow-y-auto md:overflow-hidden bg-[#0A1520] flex items-center justify-center px-4 py-6">
        {/* Radial Glow + Concentric Radar Rings */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: radialBg }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] sm:w-[540px] sm:h-[540px] rounded-full border"
          style={{ borderColor: ringBorder }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] sm:w-[780px] sm:h-[780px] rounded-full border"
          style={{ borderColor: ringBorder }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-4xl w-full flex flex-col items-center text-center gap-5 sm:gap-6">
          <div className="space-y-1">
            <div
              className="font-coord-mono text-xs uppercase tracking-[0.28em]"
              style={{ color: accent }}
            >
              MATCH COMPLETE
            </div>

            <h1
              className="font-display text-7xl sm:text-8xl lg:text-[108px] leading-[0.88] tracking-[0.04em]"
              style={{
                color: accent,
                textShadow: youWon
                  ? '0 0 36px rgba(245, 200, 76, 0.35)'
                  : '0 0 36px rgba(255, 77, 94, 0.35)',
              }}
            >
              {youWon ? 'VICTORY' : 'DEFEAT'}
            </h1>

            <p className="font-ui text-base sm:text-lg font-semibold text-[#E8F1F5] pt-1">
              {youWon
                ? 'You destroyed all 8 enemy units.'
                : `Your last unit fell on turn ${view.turnNumber}.`}
            </p>
            <div className="font-coord-mono text-xs text-[#7F9BAA]">
              {view.isBotMatch
                ? `vs Bot - ${
                    view.botDifficulty === 'easy'
                      ? 'Easy'
                      : view.botDifficulty === 'hard'
                        ? 'Hard'
                        : 'Medium'
                  }`
                : `Room ${view.roomCode}`}{' '}
              · Turn {view.turnNumber}
              {!youWon && ' · Good fight'}
            </div>
          </div>

          {/* 4 Stat Cards */}
          <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <Panel className="py-4 px-3 flex flex-col items-center justify-center gap-1">
              <span className="font-coord-mono text-[10px] uppercase tracking-[0.18em] text-[#7F9BAA]">
                CALLS
              </span>
              <span className="font-display text-4xl sm:text-5xl text-[#E8F1F5] leading-none">
                {stats.callsCount}
              </span>
            </Panel>

            <Panel className="py-4 px-3 flex flex-col items-center justify-center gap-1">
              <span className="font-coord-mono text-[10px] uppercase tracking-[0.18em] text-[#7F9BAA]">
                ACCURACY
              </span>
              <span className="font-display text-4xl sm:text-5xl text-[#3DF2A6] leading-none">
                {stats.accuracy}%
              </span>
            </Panel>

            <Panel className="py-4 px-3 flex flex-col items-center justify-center gap-1">
              <span className="font-coord-mono text-[10px] uppercase tracking-[0.18em] text-[#7F9BAA]">
                BEST STREAK
              </span>
              <span className="font-display text-4xl sm:text-5xl text-[#F5C84C] leading-none">
                {stats.bestStreak}
              </span>
            </Panel>

            <Panel className="py-4 px-3 flex flex-col items-center justify-center gap-1">
              <span className="font-coord-mono text-[10px] uppercase tracking-[0.18em] text-[#7F9BAA]">
                UNITS LOST
              </span>
              <span className="font-display text-4xl sm:text-5xl text-[#FF4D5E] leading-none">
                {stats.unitsLost}
              </span>
            </Panel>
          </div>

          {/* Fleet Summaries */}
          <Roster
            yourRoster={view.yourRoster}
            opponentRoster={view.opponentRoster}
            layout="summary"
          />

          {/* Rematch Handshake Banner */}
          {!view.isBotMatch && (!view.opponentConnected || rematchDeclinedBy) && (
            <Panel className="w-full max-w-2xl px-4 py-3 border-[#FF4D5E]/60 flex items-center justify-between gap-3">
              <span className="font-ui text-sm font-bold text-[#FF4D5E]">
                {!view.opponentConnected
                  ? 'Opponent left the room.'
                  : `${rematchDeclinedBy} declined the rematch.`}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => (onLeaveRoom ? onLeaveRoom() : window.location.reload())}
              >
                Back to menu
              </Button>
            </Panel>
          )}

          {!view.isBotMatch &&
            view.opponentConnected &&
            view.opponentWantsRematch &&
            !view.yourWantsRematch && (
              <Panel glow="amber" className="w-full max-w-2xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                <span className="font-ui text-sm font-bold text-[#FFB547]">
                  Opponent wants a rematch
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    data-testid="rematch-accept-btn"
                    onClick={() => void (onAcceptRematch ? onAcceptRematch() : onRequestRematch())}
                  >
                    Accept
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="rematch-decline-btn"
                    onClick={() => void onDeclineRematch?.()}
                  >
                    Decline
                  </Button>
                </div>
              </Panel>
            )}

          {!view.isBotMatch &&
            view.opponentConnected &&
            view.yourWantsRematch &&
            !view.opponentWantsRematch && (
              <Panel className="w-full max-w-2xl px-4 py-2.5 border-[#3DF2A6]/50 flex items-center justify-between gap-3">
                <span className="font-ui text-sm font-bold text-[#3DF2A6]">
                  Waiting for Opponent...
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="rematch-cancel-btn"
                  onClick={() => void onCancelRematch?.()}
                >
                  Cancel
                </Button>
              </Panel>
            )}

          {/* Action Buttons */}
          <div className="w-full max-w-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
            <Button
              variant={youWon ? 'gold' : 'red'}
              size="lg"
              data-testid="rematch-btn"
              disabled={!view.isBotMatch && (!view.opponentConnected || view.yourWantsRematch)}
              onClick={() => void onRequestRematch()}
              className="sm:flex-1"
            >
              {view.yourWantsRematch ? 'WAITING FOR OPPONENT...' : 'REMATCH'}
            </Button>

            <div className="grid grid-cols-3 sm:flex gap-2.5">
              <Button
                variant="secondary"
                size="lg"
                onClick={() => setShowReplayViewer(true)}
              >
                <span className="hidden sm:inline">WATCH </span>REPLAY
              </Button>
              <Button variant="secondary" size="lg" onClick={handleShare}>
                {sharedCopied ? (
                  <>
                    <Check className="w-4 h-4 text-[#3DF2A6]" /> COPIED
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline">SHARE RESULT</span>
                    <span className="sm:hidden">SHARE</span>
                  </>
                )}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => (onLeaveRoom ? onLeaveRoom() : window.location.reload())}
              >
                HOME
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeFrame = step > 0 && replay ? replay.frames[step - 1] : undefined;
  const boards =
    step === 0 || !activeFrame ? replay?.initialBoards : activeFrame.boards;
  const yourBoard = boards?.[view.you];
  const oppBoard = boards?.[opponentIndex];

  return (
    <div className="h-full min-h-0 max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-2.5 flex flex-col gap-2.5 overflow-hidden tactical-bg">
      {/* Replay Top Bar */}
      <Panel className="px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setAutoPlay(false);
              setShowReplayViewer(false);
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Summary
          </Button>
          <div className="min-w-0">
            <h2
              className="font-display text-2xl tracking-[0.06em] leading-none"
              style={{ color: youWon ? '#F5C84C' : '#FF4D5E' }}
            >
              {youWon ? 'VICTORY REPLAY' : 'DEFEAT REPLAY'}
            </h2>
            <p className="font-ui text-xs text-[#7F9BAA] truncate">
              Both secret boards unmasked · Step through every move
            </p>
          </div>
        </div>

        <Button
          variant={youWon ? 'gold' : 'red'}
          size="sm"
          onClick={() => void onRequestRematch()}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {view.yourWantsRematch ? 'Waiting...' : 'Rematch'}
        </Button>
      </Panel>

      {/* Replay Controls */}
      <Panel className="px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={step <= 0}
            onClick={() => {
              setAutoPlay(false);
              setStep((s) => Math.max(0, s - 1));
            }}
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              if (step >= totalSteps) setStep(0);
              setAutoPlay((p) => !p);
            }}
          >
            {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoPlay ? 'Pause' : 'Play'}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            disabled={step >= totalSteps}
            onClick={() => {
              setAutoPlay(false);
              setStep((s) => Math.min(totalSteps, s + 1));
            }}
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </Button>

          <span className="font-coord-mono text-xs text-[#7F9BAA] ml-1">
            Step {step} / {totalSteps}
          </span>
        </div>

        <div className="flex-1 min-w-[200px] max-w-md flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={totalSteps}
            value={step}
            onChange={(e) => {
              setAutoPlay(false);
              setStep(Number(e.target.value));
            }}
            aria-label="Replay step scrubber"
            className="w-full accent-[#3DF2A6] cursor-pointer"
          />
        </div>

        <div className="font-ui text-xs sm:text-sm font-semibold text-[#FFB547] truncate max-w-md">
          {describeFrame(activeFrame, view.you)}
        </div>
      </Panel>

      {/* Unmasked Boards + Call Log */}
      <div className="flex-1 min-h-0 flex gap-3 items-stretch overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
          <Grid
            title="OPPONENT FLEET (UNMASKED)"
            titleColor="amber"
            mode="fair"
            units={oppBoard?.units ?? []}
            mines={oppBoard?.mines ?? []}
            decoys={oppBoard?.decoys ?? []}
            calls={oppBoard?.incomingCalls ?? {}}
            lastCalledCell={activeFrame?.actor === view.you ? activeFrame.cell ?? null : null}
            enablePinchZoom
            className="flex-1 min-h-0"
          />
        </div>

        <div className="hidden md:flex flex-1 min-w-0 min-h-0 flex-col">
          <Grid
            title="YOUR FLEET"
            titleColor="cyan"
            mode="fair"
            units={yourBoard?.units ?? []}
            mines={yourBoard?.mines ?? []}
            decoys={yourBoard?.decoys ?? []}
            calls={yourBoard?.incomingCalls ?? {}}
            lastCalledCell={activeFrame?.actor === opponentIndex ? activeFrame.cell ?? null : null}
            enablePinchZoom
            className="flex-1 min-h-0"
          />
        </div>

        <CallLogMargin logs={view.logs} you={view.you} />
      </div>
    </div>
  );
}
