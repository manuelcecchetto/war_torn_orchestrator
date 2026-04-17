import { API_BASE } from '../config';
import type {
  AttacksSnapshot,
  ChainSnapshot,
  ClockInResponse,
  MeResponse,
  RankedWarSnapshot,
  RosterSnapshot,
  SnapshotsResponse
} from '../types';

function buildApiUrl(path: string): string {
  let base: URL;
  try {
    base = new URL(API_BASE);
  } catch {
    if (typeof window !== 'undefined') {
      base = new URL(API_BASE, window.location.origin);
    } else {
      base = new URL(API_BASE, 'http://localhost');
    }
  }
  const url = new URL(path, base);
  if (url.hostname.includes('ngrok')) {
    url.searchParams.set('ngrok-skip-browser-warning', 'true');
  }
  return url.toString();
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {})
    }
  });

  if (!response.ok) {
    const text = await response.text();
    let message = response.statusText;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.error) {
        message = parsed.error;
      }
    } catch {
      message = text || response.statusText;
    }
    throw new Error(message || 'Request failed');
  }

  return response.json() as Promise<T>;
}

export function clockIn(apiKey: string): Promise<ClockInResponse> {
  return apiFetch('/api/clock-in', {
    method: 'POST',
    body: JSON.stringify({ apiKey })
  });
}

export function fetchMe(sessionToken: string): Promise<MeResponse> {
  return apiFetch('/api/me', {
    headers: {
      'x-session-token': sessionToken
    }
  });
}

export function fetchSnapshots(): Promise<SnapshotsResponse> {
  return apiFetch('/api/snapshots');
}

export type StreamEventType =
  | 'chain:update'
  | 'war:update'
  | 'roster:update'
  | 'friendly-roster:update'
  | 'attacks:update';

export interface StreamEventPayload {
  'chain:update': ChainSnapshot;
  'war:update': RankedWarSnapshot;
  'roster:update': RosterSnapshot;
  'friendly-roster:update': RosterSnapshot;
  'attacks:update': AttacksSnapshot;
}

export function createEventStream(): EventSource {
  return new EventSource(buildApiUrl('/api/stream'));
}
