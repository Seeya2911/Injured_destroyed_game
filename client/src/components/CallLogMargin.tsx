import { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { UNIT_META, type PlayerIndex, type PublicLogEntry } from '@injured-destroyed/shared';

interface CallLogMarginProps {
  logs: PublicLogEntry[];
  you: PlayerIndex;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

type LogFilter = 'all' | 'you' | 'enemy';

export function formatLogLine(entry: PublicLogEntry, you: PlayerIndex): {
  text: string;
  outcome: string;
  tone: 'blue' | 'red' | 'pencil' | 'amber' | 'green';
} {
  const isMe = entry.actor === you;
  const who = isMe ? 'You' : 'Opponent';

  switch (entry.kind) {
    case 'call': {
      const injured =
        entry.injuredTypes && entry.injuredTypes.length > 0
          ? entry.injuredTypes.map((t) => UNIT_META[t].label).join(' and ') + ' injured'
          : '';
      if (entry.hit === 'unit' && entry.destroyedUnitType) {
        const base = `${UNIT_META[entry.destroyedUnitType].label} destroyed! Extra turn`;
        return {
          text: `${who} called ${entry.cell} — ${injured ? `${base} · ${injured}` : base}`,
          outcome: injured ? `${base} · ${injured}` : base,
          tone: 'red',
        };
      }
      if (entry.hit === 'mine') {
        const outcome = `Mine hit! Turn skipped${injured ? ` · ${injured}` : ''}`;
        return {
          text: `${who} called ${entry.cell} — ${outcome}`,
          outcome,
          tone: 'red',
        };
      }
      if (entry.hit === 'decoy') {
        const outcome = `Decoy hit!${injured ? ` ${injured}` : ''}`;
        return {
          text: `${who} called ${entry.cell} — ${outcome}`,
          outcome,
          tone: 'amber',
        };
      }
      const outcome = injured
        ? isMe
          ? injured
          : `Your ${injured.replace(' injured', ' is injured')}`
        : 'Nothing';
      return {
        text: `${who} called ${entry.cell}: ${outcome}`,
        outcome,
        tone: injured ? 'amber' : 'pencil',
      };
    }
    case 'submarine_relocate':
      return {
        text: `${who} relocated a Submarine`,
        outcome: `${who} relocated Submarine`,
        tone: 'blue',
      };
    case 'tank_scan': {
      const targetLabel =
        entry.scanAxis === 'row' ? `Row ${entry.scanTarget}` : `Col ${entry.scanTarget}`;
      const resultLabel = entry.scanDetected ? 'Something here' : 'Nothing here';
      return {
        text: `${who} scanned ${targetLabel} — ${resultLabel}`,
        outcome: `Scan ${targetLabel}: ${resultLabel}`,
        tone: entry.scanDetected ? 'amber' : 'pencil',
      };
    }
    case 'trap_placed':
      return {
        text: `${who} placed a hidden trap`,
        outcome: `${who} placed a trap`,
        tone: 'blue',
      };
    case 'turn_skipped':
      return {
        text: `${isMe ? 'Your' : "Opponent's"} turn skipped (Mine!)`,
        outcome: 'Turn skipped (Mine)',
        tone: 'red',
      };
    case 'turn_timeout':
      return {
        text: `${who} ran out of time`,
        outcome: 'Time expired',
        tone: 'amber',
      };
    case 'game_over':
      return {
        text: isMe ? 'Victory! All 8 enemy units destroyed!' : 'Defeat — all your units destroyed.',
        outcome: isMe ? 'Victory!' : 'Defeat',
        tone: isMe ? 'green' : 'red',
      };
  }
}

const OUTCOME_COLOR: Record<'blue' | 'red' | 'pencil' | 'amber' | 'green', string> = {
  blue: '#4CC9F0',
  red: '#FF4D5E',
  pencil: '#E8F1F5',
  amber: '#FFB547',
  green: '#3DF2A6',
};

export function CallLogMargin({
  logs,
  you,
  collapsed = false,
  onToggleCollapse,
}: CallLogMarginProps) {
  const [filter, setFilter] = useState<LogFilter>('all');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const filteredLogs = useMemo(() => {
    if (filter === 'you') return logs.filter((l) => l.actor === you);
    if (filter === 'enemy') return logs.filter((l) => l.actor !== you);
    return logs;
  }, [logs, filter, you]);

  const latest = logs[0];
  const latestFormatted = latest ? formatLogLine(latest, you) : null;

  return (
    <>
      {/* DESKTOP: Slim collapsed rail (4b) OR Expanded Call Log panel (4a) */}
      {collapsed ? (
        <aside
          aria-label="Call log collapsed"
          className="hidden md:flex flex-col items-center justify-between w-11 shrink-0 bg-[#112230]/95 border border-[#25475A] rounded-2xl py-3 px-1.5"
        >
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleCollapse}
              data-testid="call-log-toggle"
              aria-label="Expand call log"
              title="Expand call log"
              className="w-7 h-7 rounded-lg bg-[#17303F] border border-[#25475A] text-[#E8F1F5] hover:border-[#3DF2A6]/60 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-coord-mono text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFB547]/20 text-[#FFB547] border border-[#FFB547]/40">
              {logs.length}
            </span>
          </div>

          <span
            className="font-ui text-[11px] font-bold uppercase tracking-[0.28em] text-[#7F9BAA] select-none"
            style={{ writingMode: 'vertical-rl', textOrientation: 'upright' }}
          >
            CALL LOG
          </span>

          <span className="w-2.5 h-2.5 rounded-full bg-[#FFB547] shadow-[0_0_8px_#FFB547]" />
        </aside>
      ) : (
        <aside
          aria-label="Call log"
          className="hidden md:flex w-[260px] xl:w-[280px] shrink-0 bg-[#112230]/95 border border-[#25475A] rounded-2xl p-3 flex-col gap-2.5 min-h-0"
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="font-ui text-xs font-bold uppercase tracking-[0.14em] text-[#E8F1F5]">
                CALL LOG
              </span>
              <span className="font-coord-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFB547]/20 text-[#FFB547] border border-[#FFB547]/40">
                {logs.length}
              </span>
            </div>
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                data-testid="call-log-toggle"
                aria-label="Collapse call log"
                title="Collapse call log"
                className="w-7 h-7 rounded-lg bg-[#17303F] border border-[#25475A] text-[#E8F1F5] hover:border-[#3DF2A6]/60 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter pills: All / You / Enemy */}
          <div className="flex items-center gap-1.5 shrink-0">
            {(['all', 'you', 'enemy'] as const).map((key) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-2.5 py-0.5 rounded-full font-ui text-[11px] font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                    active
                      ? 'border-[#FFB547] text-[#FFB547] bg-[#FFB547]/15'
                      : 'border-[#25475A] text-[#7F9BAA] bg-[#17303F]/60 hover:text-[#E8F1F5]'
                  }`}
                >
                  {key === 'all' ? 'ALL' : key === 'you' ? 'YOU' : 'ENEMY'}
                </button>
              );
            })}
          </div>

          {/* Scrollable ALL calls list (newest first) */}
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            {filteredLogs.length === 0 ? (
              <p className="font-ui text-xs text-[#7F9BAA] py-4 text-center">
                No calls yet. Pick a cell to fire!
              </p>
            ) : (
              filteredLogs.map((entry, idx) => {
                const { outcome, tone } = formatLogLine(entry, you);
                const isLatest = idx === 0;
                const who = entry.actor === you ? 'You' : 'Opponent';
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl px-2.5 py-2 border transition-colors ${
                      isLatest
                        ? 'bg-[#253632]/70 border-[#FFB547]/35'
                        : 'bg-[#0A1520]/65 border-[#25475A]/60'
                    }`}
                  >
                    <div className="font-coord-mono text-[10px] text-[#7F9BAA] flex items-center gap-1.5">
                      <span>#{entry.turnNumber}</span>
                      <span>·</span>
                      <span>{who}</span>
                      {entry.cell && (
                        <>
                          <span>·</span>
                          <span className="text-[#E8F1F5]">{entry.cell}</span>
                        </>
                      )}
                    </div>
                    <div
                      className="font-ui text-xs sm:text-[13px] font-bold leading-snug mt-0.5"
                      style={{ color: OUTCOME_COLOR[tone] }}
                    >
                      {outcome}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="text-center font-ui text-[10px] text-[#7F9BAA] pt-1 border-t border-[#25475A]/50 shrink-0">
            Scroll for older calls
          </div>
        </aside>
      )}

      {/* MOBILE (<768px): Compact bottom bar that opens Call Log Bottom Sheet (M6) */}
      <div className="md:hidden shrink-0">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          data-testid="open-full-log-btn"
          className="w-full bg-[#112230] border border-[#25475A] rounded-xl px-3 py-2 flex items-center justify-between gap-2 cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-ui text-[11px] font-bold uppercase tracking-[0.12em] text-[#7F9BAA] shrink-0">
              CALL LOG
            </span>
            <span className="font-coord-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFB547]/20 text-[#FFB547] shrink-0">
              {logs.length}
            </span>
            {latest && latestFormatted && (
              <span
                className="font-ui text-xs font-semibold truncate"
                style={{ color: OUTCOME_COLOR[latestFormatted.tone] }}
              >
                {latest.actor === you ? 'You' : 'Opponent'}
                {latest.cell ? ` · ${latest.cell}` : ''} · {latestFormatted.outcome}
              </span>
            )}
          </div>
          <ChevronUp className="w-4 h-4 text-[#7F9BAA] shrink-0" />
        </button>
      </div>

      {/* MOBILE BOTTOM SHEET (M6) */}
      {mobileSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Full call log"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[82dvh] bg-[#112230] border-t border-[#25475A] rounded-t-3xl p-4 flex flex-col gap-3 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-[#25475A] mx-auto shrink-0" />

            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="font-display text-2xl tracking-[0.06em] text-[#E8F1F5] leading-none">
                  CALL LOG
                </span>
                <span className="font-coord-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FFB547]/20 text-[#FFB547]">
                  {logs.length} calls
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#17303F] border border-[#25475A] font-ui text-xs font-bold text-[#E8F1F5] cursor-pointer"
              >
                Collapse <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(['all', 'you', 'enemy'] as const).map((key) => {
                const active = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`px-3.5 py-1 rounded-full font-ui text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                      active
                        ? 'border-[#FFB547] text-[#FFB547] bg-[#FFB547]/15'
                        : 'border-[#25475A] text-[#7F9BAA] bg-[#17303F]/60'
                    }`}
                  >
                    {key === 'all' ? 'ALL' : key === 'you' ? 'YOU' : 'ENEMY'}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
              {filteredLogs.map((entry, idx) => {
                const { outcome, tone } = formatLogLine(entry, you);
                const who = entry.actor === you ? 'You' : 'Opponent';
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl px-3 py-2.5 border flex items-center gap-3 ${
                      idx === 0
                        ? 'bg-[#253632]/75 border-[#FFB547]/35'
                        : 'bg-[#0A1520]/70 border-[#25475A]/60'
                    }`}
                  >
                    <span className="font-coord-mono text-xs text-[#7F9BAA] shrink-0 w-8">
                      #{entry.turnNumber}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-coord-mono text-[11px] text-[#7F9BAA]">
                        {who}
                        {entry.cell ? ` · ${entry.cell}` : ''}
                      </div>
                      <div
                        className="font-ui text-sm font-bold leading-snug"
                        style={{ color: OUTCOME_COLOR[tone] }}
                      >
                        {outcome}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
