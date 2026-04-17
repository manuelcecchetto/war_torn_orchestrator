import type { RankedWarSnapshot } from '../../types';
import { isTesseractFaction } from '../../lib/factions';

export function WarScores({ rankedWar }: { rankedWar?: RankedWarSnapshot | null }) {
  if (!rankedWar || rankedWar.factions.length < 2) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-300">
        <p>No ranked war data available yet.</p>
      </div>
    );
  }

  const factions = rankedWar.factions;
  const ourFactionIndex = factions.findIndex(isTesseractFaction);
  const ourFaction = factions[ourFactionIndex !== -1 ? ourFactionIndex : 0];
  const enemyFaction =
    factions[ourFactionIndex !== -1 ? (ourFactionIndex === 0 ? 1 : 0) : 1] ??
    factions.find((faction) => faction.id !== ourFaction.id) ??
    factions[0];
  const ourScore = ourFaction?.score ?? 0;
  const enemyScore = enemyFaction?.score ?? 0;
  const target = rankedWar.war.target || 0;
  const leadRaw = ourScore - enemyScore;
  const lead = Math.abs(leadRaw);
  const winning = leadRaw >= 0;
  const normalizedProgress = target > 0 ? Math.max(Math.min(leadRaw / target, 1), -1) : 0;
  const markerPercent = ((normalizedProgress + 1) / 2) * 100;
  const positivePercent = normalizedProgress > 0 ? normalizedProgress * 50 : 0;
  const negativePercent = normalizedProgress < 0 ? Math.abs(normalizedProgress) * 50 : 0;
  const tetherPercent = Math.min(Math.abs(markerPercent - 50), 50);

  return (
    <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">Ranked War</h2>
          <p className="text-xs text-slate-400">War ID {rankedWar.warId}</p>
        </div>
        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
          Target {target}
        </span>
      </div>
      <div className="mt-4 flex flex-col gap-4">
        <div className="flex items-center justify-between text-sm font-semibold">
          <div className="flex flex-col text-left">
            <span className="text-rose-400 text-lg">{enemyFaction.name}</span>
            <span className="text-rose-300 text-2xl">{enemyScore.toLocaleString()}</span>
          </div>
          <div className="text-center text-xs text-slate-300">
            <p>Lead Target</p>
            <p className="font-semibold text-slate-100">
              {lead.toLocaleString()} / {target.toLocaleString()}
            </p>
          </div>
          <div className="flex flex-col items-end text-right">
            <span className="text-emerald-400 text-lg">{ourFaction.name}</span>
            <span className="text-emerald-300 text-2xl">{ourScore.toLocaleString()}</span>
          </div>
        </div>
        <div className="relative h-6 overflow-hidden rounded-full border border-slate-800 bg-slate-950">
          <div className="absolute inset-0 z-0 bg-gradient-to-r from-rose-500/20 via-transparent to-emerald-500/20" />
          <div className="absolute inset-y-0 left-1/2 z-10 w-px bg-white/70" />
          {negativePercent > 0 ? (
            <div
              className="absolute inset-y-0 right-1/2 z-0 bg-rose-500/50"
              style={{ width: `${negativePercent}%` }}
            />
          ) : null}
          {positivePercent > 0 ? (
            <div
              className="absolute inset-y-0 left-1/2 z-0 bg-emerald-500/50"
              style={{ width: `${positivePercent}%` }}
            />
          ) : null}
          {tetherPercent > 0 ? (
            <div
              className={`absolute top-1/2 z-20 h-1 -translate-y-1/2 rounded-full ${
                winning
                  ? 'bg-gradient-to-r from-emerald-200 via-emerald-300 to-emerald-500'
                  : 'bg-gradient-to-l from-rose-200 via-rose-300 to-rose-500'
              }`}
              style={
                winning
                  ? { left: '50%', width: `${tetherPercent}%` }
                  : { right: '50%', width: `${tetherPercent}%` }
              }
            />
          ) : null}
          <div
            className={`absolute top-5 z-30 h-5 w-5 -translate-y-1/2 rounded-full border-2 border-slate-900 shadow-lg ${
              winning ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
            style={{ left: `${Math.min(Math.max(markerPercent, 0), 100)}%`, transform: 'translate(-50%, -50%)' }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Chain {enemyFaction.chain ?? 0}</span>
          <span>Chain {ourFaction.chain ?? 0}</span>
        </div>
      </div>
    </div>
  );
}
