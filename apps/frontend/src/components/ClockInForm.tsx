import { type FormEvent, type ChangeEvent, useMemo, useState } from 'react';
import { KeyIcon } from '@heroicons/react/24/outline';

export const CLOCK_IN_KEY_STORAGE = 'war-orchestrator-api-key';
const CLOCK_IN_REMEMBER_KEY_STORAGE = 'war-orchestrator-remember-key';

interface ClockInFormProps {
  onSubmit: (apiKey: string) => Promise<void>;
  loading: boolean;
  error?: string;
}

export function ClockInForm({ onSubmit, loading, error }: ClockInFormProps) {
  const storage = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        get remember() {
          return false;
        },
        getKey() {
          return '';
        },
        setKey(value: string, remember?: boolean) {
          void value;
          void remember;
        },
        clearKey() {}
      };
    }
    return {
      get remember() {
        try {
          return window.localStorage.getItem(CLOCK_IN_REMEMBER_KEY_STORAGE) === 'true';
        } catch {
          return false;
        }
      },
      getKey() {
        try {
          if (this.remember) {
            return window.localStorage.getItem(CLOCK_IN_KEY_STORAGE) ?? '';
          }
          return window.sessionStorage.getItem(CLOCK_IN_KEY_STORAGE) ?? '';
        } catch {
          return '';
        }
      },
      setKey(value: string, remember: boolean) {
        try {
          if (remember) {
            window.localStorage.setItem(CLOCK_IN_KEY_STORAGE, value);
            window.sessionStorage.setItem(CLOCK_IN_KEY_STORAGE, value);
            window.localStorage.setItem(CLOCK_IN_REMEMBER_KEY_STORAGE, 'true');
          } else {
            window.sessionStorage.setItem(CLOCK_IN_KEY_STORAGE, value);
            window.localStorage.removeItem(CLOCK_IN_KEY_STORAGE);
            window.localStorage.removeItem(CLOCK_IN_REMEMBER_KEY_STORAGE);
          }
        } catch (error) {
          console.warn('Failed to persist API key preference', error);
        }
      },
      clearKey() {
        try {
          window.sessionStorage.removeItem(CLOCK_IN_KEY_STORAGE);
          window.localStorage.removeItem(CLOCK_IN_KEY_STORAGE);
          window.localStorage.removeItem(CLOCK_IN_REMEMBER_KEY_STORAGE);
        } catch (error) {
          console.warn('Failed to clear API key storage', error);
        }
      }
    };
  }, []);

  const [rememberKey, setRememberKey] = useState<boolean>(() => storage.remember);
  const [apiKey, setApiKey] = useState(() => storage.getKey());

  function handleKeyChange(value: string) {
    setApiKey(value);
    storage.setKey(value, rememberKey);
  }

  function handleRememberChange(event: ChangeEvent<HTMLInputElement>) {
    const checked = event.target.checked;
    setRememberKey(checked);
    storage.setKey(apiKey, checked);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed) return;
    storage.setKey(trimmed, rememberKey);
    await onSubmit(trimmed);
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl bg-slate-900/70 p-8 shadow-lg backdrop-blur">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-full bg-sky-500/10 text-sky-400">
          <KeyIcon className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-semibold text-white">Clock In</h1>
        <p className="mt-2 text-sm text-slate-300">
          Paste your limited Torn API key to access the war dashboard. Keys are stored encrypted and only the last four
          characters are displayed.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block text-sm font-medium text-slate-200" htmlFor="apiKey">
          Limited API Key
        </label>
        <input
          id="apiKey"
          type="password"
          required
          value={apiKey}
          onChange={(event) => handleKeyChange(event.target.value)}
          placeholder="Enter your limited key"
          className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-3 text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
        />
        {error ? <p className="text-sm text-rose-400">{error}</p> : null}
        <label className="flex items-center gap-2 text-xs text-slate-400">
          <input
            type="checkbox"
            checked={rememberKey}
            onChange={handleRememberChange}
            className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-sky-500 focus:ring-sky-400/40"
          />
          Remember key on this device
        </label>
        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center rounded-lg bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-600"
        >
          {loading ? 'Clocking in…' : 'Clock In'}
        </button>
      </form>
    </div>
  );
}
