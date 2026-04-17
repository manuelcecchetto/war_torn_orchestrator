export type TimeMode = 'local' | 'utc';

function timeZoneOption(mode: TimeMode) {
  return mode === 'utc' ? 'UTC' : undefined;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(Math.floor(ms / 1000), 0);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

export function formatCountdown(targetTimestamp?: number, now: number = Date.now()): string {
  if (!targetTimestamp) return '—';
  const delta = targetTimestamp - now;
  return formatDuration(delta);
}

export function formatRelativeTime(timestamp?: number): string {
  if (!timestamp) return '—';
  const now = Date.now();
  const delta = now - timestamp * 1000;
  if (delta < 60_000) return 'just now';
  const minutes = Math.floor(delta / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatTimestamp(timestamp?: number): string {
  if (!timestamp) return '—';
  return new Date(timestamp * 1000).toLocaleString();
}

export function formatTimeFull(timestamp: number, mode: TimeMode = 'local'): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: timeZoneOption(mode),
    hour12: false
  });
}

export function formatTimeShort(timestamp?: number, mode: TimeMode = 'local'): string {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timeZoneOption(mode),
    hour12: false
  });
}

export function formatCompactTime(timestampSeconds: number, mode: TimeMode = 'local'): string {
  return formatTimeShort(timestampSeconds * 1000, mode);
}

export function formatDateShort(timestamp?: number, mode: TimeMode = 'local'): string {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    timeZone: timeZoneOption(mode)
  });
}

export function formatIsoTime(iso: string | undefined, mode: TimeMode = 'local', includeSeconds = false): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    timeZone: timeZoneOption(mode),
    hour12: false
  });
}
