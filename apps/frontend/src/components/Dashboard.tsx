import { useEffect, useMemo, useState } from "react";
import { CloudArrowUpIcon, PowerIcon } from "@heroicons/react/24/outline";
import type {
  AttacksSnapshot,
  ChainSnapshot,
  MeResponse,
  RankedWarSnapshot,
  RosterSnapshot,
} from "../types";
import type { TimeMode } from "../lib/time";
import { AttacksTable } from "./dashboard/AttacksTable";
import { ChainOverview } from "./dashboard/ChainOverview";
import { EnergyPanel } from "./dashboard/EnergyPanel";
import { RosterPanel } from "./dashboard/RosterPanel";
import { WarScores } from "./dashboard/WarScores";
import { isTesseractFaction } from "../lib/factions";

interface DashboardProps {
  player?: MeResponse["player"];
  readyToHit: boolean;
  apiKeyLast4?: string;
  chain?: ChainSnapshot | null;
  rankedWar?: RankedWarSnapshot | null;
  enemyRoster?: RosterSnapshot | null;
  friendlyRoster?: RosterSnapshot | null;
  attacks?: AttacksSnapshot | null;
  onLogout: () => void;
  now: number;
}

export function Dashboard({
  player,
  readyToHit,
  apiKeyLast4,
  chain,
  rankedWar,
  enemyRoster,
  friendlyRoster,
  attacks,
  onLogout,
  now,
}: DashboardProps) {
  const [timeMode, setTimeMode] = useState<TimeMode>("utc");
  const [rosterTab, setRosterTab] = useState<"enemy" | "friendly">(
    enemyRoster ? "enemy" : "friendly"
  );
  const playerStatus = player?.status.state;
  const playerStatusDescription = player?.status.description;

  useEffect(() => {
    if (rosterTab === "enemy" && !enemyRoster && friendlyRoster) {
      setRosterTab("friendly");
    } else if (rosterTab === "friendly" && !friendlyRoster && enemyRoster) {
      setRosterTab("enemy");
    }
  }, [enemyRoster, friendlyRoster, rosterTab]);

  const warFactionSummary = useMemo(() => {
    if (!rankedWar) return { enemy: undefined, friendly: undefined };
    const ourWarFaction =
      rankedWar.factions.find(
        (faction) => friendlyRoster && faction.id === friendlyRoster.faction.id
      ) ??
      rankedWar.factions.find(isTesseractFaction) ??
      rankedWar.factions[0];
    const enemyWarFaction =
      rankedWar.factions.find(
        (faction) => enemyRoster && faction.id === enemyRoster.faction.id
      ) ??
      rankedWar.factions.find((faction) => faction.id !== ourWarFaction?.id) ??
      rankedWar.factions[1];
    return { enemy: enemyWarFaction, friendly: ourWarFaction };
  }, [enemyRoster, friendlyRoster, rankedWar]);

  const rosterTabs = [
    {
      key: "enemy" as const,
      label:
        enemyRoster?.faction.name ??
        warFactionSummary.enemy?.name ??
        "Enemy Roster",
      score:
        warFactionSummary.enemy?.score ??
        (enemyRoster ? enemyRoster.members.length : undefined),
      accent: "text-rose-400",
    },
    {
      key: "friendly" as const,
      label:
        friendlyRoster?.faction.name ??
        warFactionSummary.friendly?.name ??
        "Our Roster",
      score:
        warFactionSummary.friendly?.score ??
        (friendlyRoster ? friendlyRoster.members.length : undefined),
      accent: "text-emerald-400",
    },
  ];

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-8">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-400">
            Faction War Console
          </p>
          <h1 className="text-2xl font-bold text-white">
            Ranked War Orchestrator
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Welcome back {player?.name ?? "Operative"} · Key ending with{" "}
            <span className="font-semibold">{apiKeyLast4}</span>
          </p>
        </div>
        <div className="flex flex-col gap-3 text-sm text-slate-300 lg:items-end">
          <div className="flex items-center gap-2">
            <PowerIcon
              className={`h-5 w-5 ${
                readyToHit ? "text-emerald-400" : "text-slate-500"
              }`}
            />
            <span>{readyToHit ? "Ready to chain" : "Waiting on energy"}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="uppercase tracking-wide">Time</span>
            <div className="flex overflow-hidden rounded-full border border-slate-700">
              <button
                onClick={() => setTimeMode("utc")}
                className={`px-3 py-1 font-semibold ${
                  timeMode === "utc"
                    ? "bg-sky-500 text-slate-900"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                TCT
              </button>
              <button
                onClick={() => setTimeMode("local")}
                className={`px-3 py-1 font-semibold ${
                  timeMode === "local"
                    ? "bg-slate-200 text-slate-900"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                Local
              </button>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-3 py-1 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-2">
        <WarScores rankedWar={rankedWar} />

        <ChainOverview chain={chain} now={now} timeMode={timeMode} />
        <EnergyPanel
          player={player}
          readyToHit={readyToHit}
          now={now}
          timeMode={timeMode}
        />
      </section>

      <section className="flex flex-col gap-6">
        <div className="space-y-6">
          <div className="flex flex-col gap-4">
            <div className="block rounded-xl border border-slate-800 bg-slate-950/70 p-4 lg:hidden">
              <div className="hidden grid-cols-2 gap-4 lg:grid">
                {rosterTabs.map((tab) => (
                  <div
                    key={`summary-${tab.key}`}
                    className="rounded-lg bg-slate-900/70 px-4 py-3"
                  >
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      {tab.label}
                    </p>
                    <p className={`text-2xl font-semibold ${tab.accent}`}>
                      {typeof tab.score === 'number'
                        ? tab.score.toLocaleString()
                        : '—'}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-3 lg:hidden">
                <div className="flex overflow-hidden rounded-lg border border-slate-800 bg-slate-950/80">
                  {rosterTabs.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setRosterTab(tab.key)}
                      className={`flex-1 px-4 py-3 text-left transition ${
                        rosterTab === tab.key
                          ? 'bg-slate-800/80 text-white shadow-inner'
                          : 'text-slate-300 hover:bg-slate-900'
                      }`}
                    >
                      <span className="block text-[11px] uppercase tracking-wide text-slate-400">
                        {tab.label}
                      </span>
                      <span className={`text-lg font-semibold ${tab.accent}`}>
                        {typeof tab.score === 'number'
                          ? tab.score.toLocaleString()
                          : '—'}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500">
                  Switch views to compare enemy and friendly members.
                </p>
              </div>
            </div>
            <div className="lg:hidden">
              {rosterTab === 'enemy' ? (
                <RosterPanel
                  key="enemy-mobile"
                  title="Enemy Roster"
                  roster={enemyRoster}
                  playerStatus={playerStatus}
                  playerStatusDescription={playerStatusDescription}
                  timeMode={timeMode}
                  now={now}
                  subtitleFallback="Live updates every 2s"
                  storageKey="dashboard:roster-filter:enemy"
                />
              ) : (
                <RosterPanel
                  key="friendly-mobile"
                  title="Our Roster"
                  roster={friendlyRoster}
                  playerStatus={playerStatus}
                  playerStatusDescription={playerStatusDescription}
                  timeMode={timeMode}
                  now={now}
                  subtitleFallback="Live updates every 30s"
                  storageKey="dashboard:roster-filter:friendly"
                />
              )}
            </div>
            <div className="hidden gap-6 lg:grid lg:grid-cols-2">
              <RosterPanel
                title="Enemy Roster"
                roster={enemyRoster}
                playerStatus={playerStatus}
                playerStatusDescription={playerStatusDescription}
                timeMode={timeMode}
                now={now}
                subtitleFallback="Live updates every 2s"
                className="h-full"
                storageKey="dashboard:roster-filter:enemy"
              />
              <RosterPanel
                title="Our Roster"
                roster={friendlyRoster}
                playerStatus={playerStatus}
                playerStatusDescription={playerStatusDescription}
                timeMode={timeMode}
                now={now}
                subtitleFallback="Live updates every 30s"
                className="h-full"
                storageKey="dashboard:roster-filter:friendly"
              />
            </div>
          </div>
        </div>
        <div className="space-y-6">
          <AttacksTable attacks={attacks} timeMode={timeMode} />
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-300">
            <div className="flex items-center gap-3">
              <CloudArrowUpIcon className="h-5 w-5 text-sky-400" />
              <div>
                <p className="font-medium text-white">Live Stream</p>
                <p>Automatic updates via SSE every few seconds.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
