import { useEffect, useState } from 'react';
import { ClockInForm, CLOCK_IN_KEY_STORAGE } from './components/ClockInForm';
import { Dashboard } from './components/Dashboard';
import { useNow } from './hooks/useNow';
import { clockIn, createEventStream, fetchMe, fetchSnapshots, type StreamEventPayload } from './lib/api';
import type { AttacksSnapshot, ChainSnapshot, MeResponse, RankedWarSnapshot, RosterSnapshot } from './types';

interface SnapshotState {
  chain: ChainSnapshot | null;
  rankedWar: RankedWarSnapshot | null;
  enemyRoster: RosterSnapshot | null;
  friendlyRoster: RosterSnapshot | null;
  attacks: AttacksSnapshot | null;
}

const STORAGE_TOKEN = 'war-orchestrator-session';
const STORAGE_KEY_LAST4 = 'war-orchestrator-key-last4';

export default function App() {
  const [sessionToken, setSessionToken] = useState<string | null>(() => localStorage.getItem(STORAGE_TOKEN));
  const [apiKeyLast4, setApiKeyLast4] = useState<string | undefined>(() => {
    const stored = localStorage.getItem(STORAGE_KEY_LAST4);
    return stored ?? undefined;
  });
  const [clockInLoading, setClockInLoading] = useState(false);
  const [clockInError, setClockInError] = useState<string>();
  const [player, setPlayer] = useState<MeResponse['player']>();
  const [readyToHit, setReadyToHit] = useState(false);
  const [snapshots, setSnapshots] = useState<SnapshotState>({
    chain: null,
    rankedWar: null,
    enemyRoster: null,
    friendlyRoster: null,
    attacks: null
  });
  const [initialising, setInitialising] = useState(true);
  const now = useNow();

  useEffect(() => {
    if (!sessionToken) {
      setInitialising(false);
      return;
    }
    const token = sessionToken;
    let cancelled = false;

    async function loadProfile() {
      try {
        const data = await fetchMe(token);
        if (cancelled) return;
        setPlayer(data.player);
        setReadyToHit(data.readyToHit);
        setInitialising(false);
      } catch (error) {
        console.error('Failed to fetch profile', error);
        if (!cancelled) {
          handleLogout();
        }
      }
    }

    loadProfile();
    const interval = window.setInterval(() => {
      fetchMe(token)
        .then((data) => {
          if (cancelled) return;
          setPlayer(data.player);
          setReadyToHit(data.readyToHit);
        })
        .catch((error) => {
          console.error('Failed to refresh profile', error);
          if (!cancelled) {
            handleLogout();
          }
        });
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [sessionToken]);

  useEffect(() => {
    if (!sessionToken) return;

    fetchSnapshots()
      .then((data) =>
        setSnapshots({
          chain: data.chain,
          rankedWar: data.rankedWar,
          enemyRoster: data.enemyRoster,
          friendlyRoster: data.friendlyRoster,
          attacks: data.attacks
        })
      )
      .catch((error) => console.error('Failed to fetch snapshots', error));

    const source = createEventStream();
    const chainHandler = (message: MessageEvent) => {
      try {
        const data = JSON.parse(message.data) as StreamEventPayload['chain:update'];
        setSnapshots((previous) => ({ ...previous, chain: data }));
      } catch (error) {
        console.error('Failed to parse chain payload', error);
      }
    };
    const warHandler = (message: MessageEvent) => {
      try {
        const data = JSON.parse(message.data) as StreamEventPayload['war:update'];
        setSnapshots((previous) => ({ ...previous, rankedWar: data }));
      } catch (error) {
        console.error('Failed to parse war payload', error);
      }
    };
    const rosterHandler = (message: MessageEvent) => {
      try {
        const data = JSON.parse(message.data) as StreamEventPayload['roster:update'];
        setSnapshots((previous) => ({ ...previous, enemyRoster: data }));
      } catch (error) {
        console.error('Failed to parse roster payload', error);
      }
    };
    const friendlyRosterHandler = (message: MessageEvent) => {
      try {
        const data = JSON.parse(message.data) as StreamEventPayload['friendly-roster:update'];
        setSnapshots((previous) => ({ ...previous, friendlyRoster: data }));
      } catch (error) {
        console.error('Failed to parse friendly roster payload', error);
      }
    };
    const attacksHandler = (message: MessageEvent) => {
      try {
        const data = JSON.parse(message.data) as StreamEventPayload['attacks:update'];
        setSnapshots((previous) => ({ ...previous, attacks: data }));
      } catch (error) {
        console.error('Failed to parse attacks payload', error);
      }
    };

    source.addEventListener('chain:update', chainHandler as EventListener);
    source.addEventListener('war:update', warHandler as EventListener);
    source.addEventListener('roster:update', rosterHandler as EventListener);
    source.addEventListener('friendly-roster:update', friendlyRosterHandler as EventListener);
    source.addEventListener('attacks:update', attacksHandler as EventListener);

    return () => {
      source.removeEventListener('chain:update', chainHandler as EventListener);
      source.removeEventListener('war:update', warHandler as EventListener);
      source.removeEventListener('roster:update', rosterHandler as EventListener);
      source.removeEventListener('friendly-roster:update', friendlyRosterHandler as EventListener);
      source.removeEventListener('attacks:update', attacksHandler as EventListener);
      source.close();
    };
  }, [sessionToken]);

  async function handleClockIn(apiKey: string) {
    setClockInError(undefined);
    setClockInLoading(true);
    try {
      const response = await clockIn(apiKey);
      localStorage.setItem(STORAGE_TOKEN, response.sessionToken);
      localStorage.setItem(STORAGE_KEY_LAST4, response.apiKeyLast4);
      setSessionToken(response.sessionToken);
      setApiKeyLast4(response.apiKeyLast4);
      setPlayer(response.player);
      setReadyToHit(response.player.energy.current >= 25);
    } catch (error) {
      console.error(error);
      setClockInError(error instanceof Error ? error.message : 'Unable to clock in');
    } finally {
      setClockInLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem(STORAGE_TOKEN);
    localStorage.removeItem(STORAGE_KEY_LAST4);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(CLOCK_IN_KEY_STORAGE);
        window.localStorage.removeItem(CLOCK_IN_KEY_STORAGE);
        window.localStorage.removeItem('war-orchestrator-remember-key');
      } catch (error) {
        console.warn('Failed to clear stored API key', error);
      }
    }
    setSessionToken(null);
    setApiKeyLast4(undefined);
    setPlayer(undefined);
    setReadyToHit(false);
    setSnapshots({ chain: null, rankedWar: null, enemyRoster: null, friendlyRoster: null, attacks: null });
    setInitialising(false);
  }

  if (!sessionToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 px-4 py-12">
        <ClockInForm onSubmit={handleClockIn} loading={clockInLoading} error={clockInError} />
      </div>
    );
  }

  if (initialising) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-slate-200">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-800 border-t-sky-400" />
        <p className="text-sm text-slate-400">Loading your dashboard…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Dashboard
        player={player}
        readyToHit={readyToHit}
        apiKeyLast4={apiKeyLast4}
        chain={snapshots.chain}
        rankedWar={snapshots.rankedWar}
        enemyRoster={snapshots.enemyRoster}
        friendlyRoster={snapshots.friendlyRoster}
        attacks={snapshots.attacks}
        onLogout={handleLogout}
        now={now}
      />
    </div>
  );
}
