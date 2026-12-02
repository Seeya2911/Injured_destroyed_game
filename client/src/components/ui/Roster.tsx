import {
  UNIT_TYPES,
  type BoardUnit,
  type UnitTypeRosterSummary,
} from '@injured-destroyed/shared';
import { UnitChip } from './UnitChip';

export interface RosterProps {
  yourRoster: BoardUnit[];
  opponentRoster: UnitTypeRosterSummary[];
  layout?: 'compact' | 'stacked' | 'summary';
  className?: string;
}

export function Roster({
  yourRoster,
  opponentRoster,
  layout = 'compact',
  className = '',
}: RosterProps) {
  const orderedYour = UNIT_TYPES.flatMap((t) =>
    yourRoster.filter((u) => u.type === t)
  );
  const orderedEnemy = opponentRoster.flatMap((summary) =>
    Array.from({ length: summary.total }, (_, idx) => ({
      key: `${summary.type}-${idx}`,
      type: summary.type,
      destroyed: idx < summary.destroyed,
    }))
  );

  const chipSize = layout === 'summary' ? 'md' : 'xs';

  if (layout === 'summary') {
    return (
      <div className={`flex flex-col items-center gap-2.5 ${className}`}>
        <div className="flex items-center gap-3 flex-wrap justify-center">
          <span className="font-ui text-[11px] font-bold uppercase tracking-[0.14em] text-[#7F9BAA] w-24 text-right">
            ENEMY FLEET
          </span>
          <div className="flex items-center gap-1.5">
            {orderedEnemy.map((item) => (
              <UnitChip
                key={item.key}
                type={item.type}
                destroyed={item.destroyed}
                size={chipSize}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap justify-center">
          <span className="font-ui text-[11px] font-bold uppercase tracking-[0.14em] text-[#7F9BAA] w-24 text-right">
            YOUR FLEET
          </span>
          <div className="flex items-center gap-1.5">
            {orderedYour.map((unit) => (
              <UnitChip
                key={unit.id}
                type={unit.type}
                destroyed={!unit.alive}
                size={chipSize}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex ${
        layout === 'stacked'
          ? 'flex-col gap-1'
          : 'flex-row flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:gap-4'
      } ${className}`}
    >
      <div className="flex items-center gap-1">
        <span className="font-ui text-[10px] font-bold uppercase tracking-[0.12em] text-[#7F9BAA] mr-0.5">
          YOU
        </span>
        <div className="flex items-center gap-0.5 sm:gap-1">
          {orderedYour.map((unit) => (
            <UnitChip
              key={unit.id}
              type={unit.type}
              destroyed={!unit.alive}
              size={chipSize}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <span className="font-ui text-[10px] font-bold uppercase tracking-[0.12em] text-[#7F9BAA] mr-0.5">
          ENEMY
        </span>
        <div className="flex items-center gap-0.5 sm:gap-1">
          {orderedEnemy.map((item) => (
            <UnitChip
              key={item.key}
              type={item.type}
              destroyed={item.destroyed}
              size={chipSize}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
