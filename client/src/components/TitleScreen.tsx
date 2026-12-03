import { useState } from 'react';
import { ChevronRight, HelpCircle, Volume2, VolumeX } from 'lucide-react';
import {
  ArmyIcon,
  FirefighterIcon,
  SubmarineIcon,
  TankIcon,
} from './UnitIcons';
import { Button, Stamp } from './ui';

export type MenuRoute = '/' | '/play' | '/friend' | '/join' | '/bot';

const env = (
  import.meta as unknown as { env?: { PROD?: boolean; VITE_AUTH_UI?: string } }
).env;
export const SHOW_AUTH_UI =
  env?.VITE_AUTH_UI !== undefined ? env.VITE_AUTH_UI === 'true' : !env?.PROD;

interface TitleScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onNavigate: (path: MenuRoute) => void;
  onOpenTutorial: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
}

export function TitleScreen({
  muted,
  onToggleMute,
  onNavigate,
  onOpenTutorial,
  onOpenAuth,
}: TitleScreenProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const menuItems: Array<{
    path: MenuRoute;
    title: string;
    subtitle: string;
    primary?: boolean;
    testId: string;
  }> = [
    {
      path: '/play',
      title: 'PLAY ONLINE',
      subtitle: 'Find a random opponent',
      primary: true,
      testId: 'menu-play-online',
    },
    {
      path: '/friend',
      title: 'PLAY WITH A FRIEND',
      subtitle: 'Create a room and share the code',
      testId: 'menu-play-friend',
    },
    {
      path: '/join',
      title: 'JOIN WITH CODE',
      subtitle: "Enter your friend's room code",
      testId: 'menu-join-code',
    },
    {
      path: '/bot',
      title: 'PLAY VS BOT',
      subtitle: 'Choose Easy, Medium or Hard',
      testId: 'menu-play-bot',
    },
  ];

  return (
    <div className="relative h-full w-full overflow-y-auto md:overflow-hidden bg-[#0A1520] flex flex-col justify-between px-5 sm:px-8 py-4 sm:py-6">
      {/* Ambient radial glow + concentric radar rings */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 68% 48%, rgba(61,242,166,0.12) 0%, rgba(10,21,32,0) 58%)',
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-[8%] top-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full border border-[#3DF2A6]/10 hidden md:block"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-[2%] top-1/2 -translate-y-1/2 w-[740px] h-[740px] rounded-full border border-[#3DF2A6]/6 hidden md:block"
        aria-hidden="true"
      />

      {/* Top Bar: Eyebrow + Optional Auth Buttons */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between gap-3 shrink-0">
        <span className="font-coord-mono text-xs uppercase tracking-[0.22em] text-[#3DF2A6]">
          A GAME OF HIDDEN FORCES
        </span>

        {SHOW_AUTH_UI && (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              data-testid="open-login-btn"
              onClick={() => onOpenAuth('login')}
            >
              LOG IN
            </Button>
            <Button
              variant="primary"
              size="sm"
              data-testid="open-signup-btn"
              onClick={() => onOpenAuth('signup')}
            >
              SIGN UP
            </Button>
          </div>
        )}
      </header>

      {/* Main Two-Column Hero */}
      <div className="relative z-10 max-w-6xl w-full mx-auto my-auto grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-12 items-center py-2">
        {/* Preview Grid + Stamps + Unit Strip (Top on mobile, Right on desktop) */}
        <div className="order-1 md:order-2 flex flex-col items-center justify-center gap-5">
          <div className="relative w-full max-w-[330px] sm:max-w-[420px] bg-[#112230]/90 border border-[#25475A] rounded-2xl p-3 sm:p-4 shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
            <div className="absolute -top-4 left-6 z-20">
              <Stamp text="ARMY INJURED" tone="amber" size="sm" tilt="left" />
            </div>
            <div className="grid grid-cols-12 gap-1">
              {Array.from({ length: 120 }, (_, i) => {
                const isMiss = i === 14 || i === 55 || i === 99;
                const isDestroyed = i === 42;
                const isInjured = i === 31 || i === 41 || i === 54;
                const isSelected = i === 79;
                return (
                  <div
                    key={i}
                    className={`aspect-square rounded-[3px] border flex items-center justify-center text-[9px] ${
                      isSelected
                        ? 'border-2 border-dashed border-[#3DF2A6] bg-[#3DF2A6]/15 shadow-[0_0_8px_rgba(61,242,166,0.4)]'
                        : isDestroyed
                          ? 'border-[#FF4D5E] bg-[#FF4D5E]/20'
                          : 'border-[#25475A]/80 bg-[#0A1520]/60'
                    }`}
                  >
                    {isMiss && <span className="text-[#7F9BAA]/60 font-bold">×</span>}
                    {isDestroyed && (
                      <span className="w-2.5 h-2.5 rounded-full border-2 border-[#FF4D5E] bg-[#B8E04A]/70" />
                    )}
                    {isInjured && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FFB547]" />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="absolute -bottom-4 right-8 z-20">
              <Stamp text="TANK DESTROYED!" tone="red" size="sm" tilt="left" />
            </div>
          </div>

          {/* 4 Unit Icons Strip */}
          <div className="flex items-center justify-center gap-6 sm:gap-8 pt-1">
            {[
              { label: 'Submarine', icon: <SubmarineIcon className="w-6 h-6" /> },
              { label: 'Tank', icon: <TankIcon className="w-6 h-6" /> },
              { label: 'Firefighter', icon: <FirefighterIcon className="w-6 h-6" /> },
              { label: 'Army', icon: <ArmyIcon className="w-6 h-6" /> },
            ].map((u) => (
              <div key={u.label} className="flex flex-col items-center gap-1">
                {u.icon}
                <span className="font-ui text-[11px] text-[#7F9BAA]">{u.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Left / Bottom Hero Copy & 4 Stacked Menu Buttons */}
        <div className="order-2 md:order-1 flex flex-col items-center md:items-start text-center md:text-left space-y-3">
          <h1 className="font-display leading-[0.86] tracking-[0.03em]">
            <span className="block text-6xl sm:text-7xl lg:text-[84px] text-[#E8F1F5]">
              INJURED
            </span>
            <span className="block text-4xl sm:text-5xl lg:text-[56px] text-[#FFB547] mt-1">
              &amp; DESTROYED
            </span>
          </h1>

          <p className="font-ui text-sm sm:text-base text-[#7F9BAA] max-w-md leading-snug">
            Hide your forces. Read the clues. Hunt down the enemy before they find you.
          </p>

          <div className="w-full max-w-md space-y-2 pt-1">
            {menuItems.map((item) => (
              <button
                key={item.path}
                type="button"
                data-testid={item.testId}
                onClick={() => onNavigate(item.path)}
                className={`w-full rounded-[10px] px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                  item.primary
                    ? 'bg-[#3DF2A6] text-[#0A1520] border border-[#3DF2A6] shadow-[0_0_24px_rgba(61,242,166,0.35)] hover:brightness-105'
                    : 'bg-[#17303F] text-[#E8F1F5] border border-[#25475A] hover:border-[#3DF2A6]/60 hover:bg-[#1b394b]'
                }`}
              >
                <div>
                  <div className="font-ui font-bold text-sm sm:text-base tracking-[0.08em] leading-tight">
                    {item.title}
                  </div>
                  <div
                    className={`font-ui text-xs leading-tight ${
                      item.primary ? 'text-[#0A1520]/80 font-semibold' : 'text-[#7F9BAA]'
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 opacity-75" />
              </button>
            ))}

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <Button variant="secondary" size="md" onClick={onOpenTutorial}>
                <HelpCircle className="w-4 h-4" /> HOW TO PLAY
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => setSettingsOpen((s) => !s)}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                SETTINGS
              </Button>
            </div>

            {settingsOpen && (
              <div className="rounded-xl border border-[#25475A] bg-[#112230] px-3 py-2 flex items-center justify-between text-xs font-ui">
                <span className="text-[#E8F1F5]">Sound Effects</span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="px-2.5 py-1 rounded-md bg-[#17303F] border border-[#25475A] text-[#3DF2A6] font-bold cursor-pointer"
                >
                  {muted ? 'Muted (Click to unmute)' : 'On (Click to mute)'}
                </button>
              </div>
            )}
          </div>

          {SHOW_AUTH_UI && (
            <p className="font-ui text-xs text-[#7F9BAA] pt-0.5">
              Playing as guest ·{' '}
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="text-[#3DF2A6] hover:underline font-semibold cursor-pointer"
              >
                Log in
              </button>{' '}
              to save your wins and rivalries (optional)
            </p>
          )}
        </div>
      </div>

      {/* Tidy SEO & Rules Footer */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto pt-2 border-t border-[#25475A]/40 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-ui text-[#7F9BAA] shrink-0">
        <span>
          Free to play · No account needed · Played with a friend through a 5-character room code.
        </span>
        <details className="text-left sm:text-right">
          <summary className="cursor-pointer text-[#4CC9F0] hover:underline select-none list-none">
            How to play (5 rules)
          </summary>
          <p className="mt-1 max-w-xl text-[11px] text-[#7F9BAA]">
            1. Hide 8 units (2 Submarines, 2 Tanks, 2 Firefighters, 2 Armies) on your 12×10 grid.
            2. Call coordinates on Enemy Waters. 3. &ldquo;Injured&rdquo; signals an adjacent matching unit;
            &ldquo;Nothing&rdquo; means all 8 neighbors are clear. 4. Direct hits destroy the unit and
            grant an Extra Turn. 5. Use Tank Scan, Mines, and Decoys—destroy all 8 enemy units first to win.
          </p>
        </details>
      </footer>
    </div>
  );
}
