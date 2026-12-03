import type { BotDifficulty } from '@injured-destroyed/shared';

export interface TurnBannerProps {
  isMyTurn: boolean;
  isExtraTurn?: boolean;
  mineBonusTurn?: boolean;
  mineSkipped?: boolean;
  isBotMatch?: boolean;
  botDifficulty?: BotDifficulty;
  secondsLeft?: number | null;
  subtitle?: string;
  className?: string;
}

function formatBotLabel(diff?: BotDifficulty): string {
  if (diff === 'easy') return 'Bot - Easy';
  if (diff === 'hard') return 'Bot - Hard';
  return 'Bot - Medium';
}

export function TurnBanner({
  isMyTurn,
  isExtraTurn = false,
  mineBonusTurn = false,
  mineSkipped = false,
  isBotMatch = false,
  botDifficulty,
  secondsLeft = null,
  subtitle,
  className = '',
}: TurnBannerProps) {
  if (mineSkipped) {
    return (
      <div
        className={`inline-flex items-center gap-2.5 px-4 py-1.5 rounded-xl border bg-[#FF4D5E]/15 border-[#FF4D5E] shadow-[0_0_20px_rgba(255,77,94,0.28)] ${className}`}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-[#FF4D5E] animate-pulse shrink-0" />
        <span className="font-display text-xl sm:text-2xl tracking-[0.06em] text-[#FF4D5E] leading-none">
          TURN SKIPPED
        </span>
        <span className="font-ui text-xs sm:text-sm font-semibold text-[#E8F1F5]/90 truncate">
          {subtitle ?? 'you hit a mine'}
        </span>
      </div>
    );
  }

  if (isMyTurn) {
    const sub =
      subtitle ??
      (mineBonusTurn
        ? 'Opponent hit your mine'
        : isExtraTurn
          ? 'Extra turn! Go again'
          : 'Pick a cell on the Enemy Waters');
    return (
      <div
        className={`inline-flex items-center gap-2.5 px-4 py-1.5 rounded-xl border border-[#3DF2A6] bg-gradient-to-r from-[#3DF2A6]/20 via-[#3DF2A6]/12 to-[#112230] shadow-[0_0_22px_rgba(61,242,166,0.28)] ${className}`}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-[#3DF2A6] shadow-[0_0_8px_#3DF2A6] animate-pulse shrink-0" />
        <span className="font-display text-xl sm:text-2xl tracking-[0.06em] text-[#3DF2A6] leading-none">
          {isExtraTurn || mineBonusTurn ? 'EXTRA TURN' : 'YOUR TURN'}
        </span>
        <span className="font-ui text-xs sm:text-sm font-medium text-[#E8F1F5]/90 truncate">
          {sub}
        </span>
        {secondsLeft !== null && (
          <span
            className={`font-coord-mono text-xs px-1.5 py-0.5 rounded bg-[#0A1520]/70 border ${
              secondsLeft <= 5
                ? 'border-[#FF4D5E] text-[#FF4D5E]'
                : 'border-[#3DF2A6]/40 text-[#3DF2A6]'
            }`}
          >
            {secondsLeft}s
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2.5 px-4 py-1.5 rounded-xl border border-[#25475A] bg-[#112230] ${className}`}
    >
      <span className="w-2.5 h-2.5 rounded-full bg-[#7F9BAA] shrink-0" />
      <span className="font-display text-xl sm:text-2xl tracking-[0.06em] text-[#E8F1F5] leading-none">
        {isBotMatch ? formatBotLabel(botDifficulty).toUpperCase() : "OPPONENT'S TURN"}
      </span>
      <span className="font-ui text-xs sm:text-sm font-medium text-[#7F9BAA] truncate">
        {subtitle ?? (isBotMatch ? `${formatBotLabel(botDifficulty)} is thinking...` : 'Choosing...')}
      </span>
      {secondsLeft !== null && (
        <span className="font-coord-mono text-xs px-1.5 py-0.5 rounded bg-[#0A1520]/60 border border-[#25475A] text-[#7F9BAA]">
          {secondsLeft}s
        </span>
      )}
    </div>
  );
}
