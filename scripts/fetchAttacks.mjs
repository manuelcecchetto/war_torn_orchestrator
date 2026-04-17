#!/usr/bin/env node

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const API_BASE = 'https://api.torn.com/v2/faction/attacks';
const MAX_RESULTS_PER_PAGE = 100;
const MAX_PAGES = 10_000;

function getApiKey() {
  const envKey = process.env.TORN_FACTION_KEY ?? process.env.TORN_API_KEY;
  if (envKey && envKey.trim().length > 0) {
    return envKey.trim();
  }
  const keyPath = new URL('../docs/faction-api-key.local.txt', import.meta.url);
  try {
    const key = readFileSync(keyPath, 'utf8').trim();
    if (!key) {
      throw new Error('docs/faction-api-key.local.txt is empty');
    }
    return key;
  } catch (err) {
    throw new Error(
      `Unable to read faction API key. Set TORN_FACTION_KEY/TORN_API_KEY or create docs/faction-api-key.local.txt. ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

function parseTimestamp(value, fallback) {
  if (value === undefined) return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error(`Invalid timestamp provided: ${value}`);
  }
  return num;
}

const factionId = Number(process.env.FACTION_ID ?? 53940);
if (!Number.isFinite(factionId) || factionId <= 0) {
  throw new Error(`Invalid FACTION_ID value: ${process.env.FACTION_ID}`);
}

const startTimestamp = parseTimestamp(process.argv[2], 1760776364);
const endTimestamp = parseTimestamp(process.argv[3], Math.floor(Date.now() / 1000));
const outputPathArgument = process.argv[4];
const filters = 'all';
const sortDirection = (process.env.TORN_ATTACK_SORT ?? 'asc').toLowerCase();

if (endTimestamp <= startTimestamp) {
  throw new Error(`End timestamp (${endTimestamp}) must be greater than start timestamp (${startTimestamp}).`);
}

const apiKey = getApiKey();

const outputDir = resolve(__dirname, '../data');
mkdirSync(outputDir, { recursive: true });
const outputPath =
  outputPathArgument && outputPathArgument.trim().length > 0
    ? resolve(outputPathArgument)
    : resolve(outputDir, `attacks-${factionId}-${startTimestamp}-${endTimestamp}.json`);

function buildInitialUrl() {
  const url = new URL(API_BASE);
  url.searchParams.set('limit', String(MAX_RESULTS_PER_PAGE));
  url.searchParams.set('sort', sortDirection === 'desc' ? 'desc' : 'asc');
  url.searchParams.set('filters', filters);
  if (startTimestamp) {
    url.searchParams.set('from', String(startTimestamp));
  }
  if (endTimestamp) {
    url.searchParams.set('to', String(endTimestamp));
  }
  url.searchParams.set('key', apiKey);
  return url;
}

async function fetchPage(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'war-orchestrator-fetch-attacks/1.0' } });
  if (!res.ok) {
    throw new Error(`HTTP error ${res.status} for URL ${url.toString()}`);
  }

  const payload = await res.json();
  if (payload.error) {
    throw new Error(
      `Torn API error ${payload.error.code}: ${payload.error.error} (URL ${url.toString().replace(apiKey, '***')})`
    );
  }

  return payload;
}

async function collectAttacks() {
  const seenIds = new Set();
  const collected = [];
  let pageCount = 0;
  let url = buildInitialUrl();
  let previousNext;

  while (url && pageCount < MAX_PAGES) {
    const payload = await fetchPage(url);
    const attacks = Array.isArray(payload.attacks) ? payload.attacks : [];

    if (attacks.length === 0) {
      break;
    }

    let addedThisPage = 0;
    for (const attack of attacks) {
      const key = attack.id ?? attack.code ?? `${attack.started ?? attack.timestamp_started}-${attack.attacker?.id ?? 'unknown'}-${attack.defender?.id ?? 'unknown'}`;
      if (seenIds.has(key)) continue;
      seenIds.add(key);
      collected.push(attack);
      addedThisPage += 1;
    }

    pageCount += 1;
    console.log(
      `Fetched page ${pageCount} with ${attacks.length} attacks (${addedThisPage} new, total unique ${collected.length}).`
    );

    if (addedThisPage === 0) {
      console.warn('Received page with no new attacks. Stopping to prevent redundant pagination.');
      break;
    }

    const nextLink = payload._metadata?.links?.next;
    if (!nextLink) {
      break;
    }

    if (nextLink === previousNext) {
      console.warn('Detected repeated next link, stopping to prevent infinite loop.');
      break;
    }

    const nextUrl = new URL(nextLink);
    nextUrl.searchParams.set('key', apiKey);
    url = nextUrl;
    previousNext = nextLink;
  }

  collected.sort((a, b) => {
    const aStart = Number(a.started ?? a.timestamp_started ?? 0);
    const bStart = Number(b.started ?? b.timestamp_started ?? 0);
    return aStart - bStart;
  });

  return collected;
}

const attacks = await collectAttacks();

const outputPayload = {
  faction_id: factionId,
  api_version: 'v2',
  filters,
  sort: sortDirection === 'desc' ? 'desc' : 'asc',
  fetched_at: new Date().toISOString(),
  start_timestamp: startTimestamp,
  end_timestamp: endTimestamp,
  attack_count: attacks.length,
  attacks
};

writeFileSync(outputPath, JSON.stringify(outputPayload, null, 2));

console.log(`Fetched ${attacks.length} attacks for faction ${factionId}.`);
console.log(`Saved output to ${outputPath}.`);
