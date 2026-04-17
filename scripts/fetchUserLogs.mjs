#!/usr/bin/env node

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const API_BASE = 'https://api.torn.com/v2/user/log';
const PAGE_LIMIT = 100;
const MAX_PAGES = 50_000;

const BASE_COLUMNS = [
  'timestamp_iso',
  'timestamp_unix',
  'id',
  'details_id',
  'details_title',
  'details_category',
  'requested_category',
  'requested_log_type'
];

function getApiKey() {
  const envKey = process.env.TORN_USER_KEY ?? process.env.TORN_API_KEY;
  if (envKey && envKey.trim().length > 0) {
    return envKey.trim();
  }
  const candidateFiles = ['../docs/user-api-key.local.txt'];
  for (const rel of candidateFiles) {
    try {
      const key = readFileSync(new URL(rel, import.meta.url), 'utf8').trim();
      if (key.length > 0) {
        return key;
      }
    } catch {
      // ignore
    }
  }
  throw new Error(
    'No Torn user API key found. Set TORN_USER_KEY/TORN_API_KEY env vars or create docs/user-api-key.local.txt.'
  );
}

function parseTimestamp(value, fallback) {
  if (value === undefined || value === null) return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error(`Invalid timestamp provided: ${value}`);
  }
  return num;
}

const fromArg = process.argv[2];
const toArg = process.argv[3];
const catsArg = process.argv.length > 4 ? process.argv[4] : undefined;
const logsArg = process.argv.length > 5 ? process.argv[5] : undefined;

const DEFAULT_FROM = 1761403500; // 2025-10-25 14:45 UTC
const startTimestamp = parseTimestamp(fromArg, DEFAULT_FROM);
const endTimestamp = parseTimestamp(toArg, Math.floor(Date.now() / 1000));
function parseList(input, fallbackEnv) {
  const raw = input ?? fallbackEnv;
  if (!raw || raw.trim().length === 0 || raw.trim().toLowerCase() === 'all') {
    return [undefined];
  }
  const parts = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length === 0) {
    return [undefined];
  }
  return parts.map((part) => {
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0) {
      throw new Error(`Invalid numeric value: ${part}`);
    }
    return num;
  });
}

function parseCategories() {
  const raw = catsArg ?? process.env.TORN_LOG_CATEGORY;
  if (!raw || raw.trim().length === 0 || raw.trim().toLowerCase() === 'all') {
    return [undefined];
  }
  return parseList(raw, process.env.TORN_LOG_CATEGORY);
}

function parseLogTypes() {
  if (!logsArg || logsArg.trim().length === 0 || logsArg.trim().toLowerCase() === 'all') {
    return [undefined];
  }
  return parseList(logsArg, process.env.TORN_LOG_TYPES);
}

const categories = parseCategories();
const logTypes = parseLogTypes();

if (endTimestamp <= startTimestamp) {
  throw new Error(`End timestamp (${endTimestamp}) must be greater than start timestamp (${startTimestamp}).`);
}

const apiKey = getApiKey();

function buildInitialUrl(categoryId) {
  const url = new URL(API_BASE);
  url.searchParams.set('from', String(startTimestamp));
  url.searchParams.set('to', String(endTimestamp));
  url.searchParams.set('limit', String(PAGE_LIMIT));
  url.searchParams.set('comment', 'war-orchestrator-log-pull');
  url.searchParams.set('sort', 'desc');
  if (categoryId !== undefined) {
    url.searchParams.set('cat', String(categoryId));
  }
  url.searchParams.set('key', apiKey);
  return url;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MAX_RETRIES = 8;

async function fetchPage(url, attempt = 0) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'war-orchestrator-log-pull/1.0'
    }
  });
  if (!res.ok) {
    if (res.status === 429 && attempt < MAX_RETRIES) {
      const wait = 750 * (attempt + 1);
      console.warn(`HTTP 429 received. Waiting ${wait}ms before retrying (${attempt + 1}/${MAX_RETRIES}).`);
      await sleep(wait);
      return fetchPage(url, attempt + 1);
    }
    throw new Error(`HTTP error ${res.status} for URL ${url.toString()}`);
  }
  const payload = await res.json();
  if (payload.error) {
    if (payload.error.code === 5 && attempt < MAX_RETRIES) {
      const wait = 750 * (attempt + 1);
      console.warn(`Rate limited (error 5). Waiting ${wait}ms before retrying (${attempt + 1}/${MAX_RETRIES}).`);
      await sleep(wait);
      return fetchPage(url, attempt + 1);
    }
    throw new Error(`Torn API error ${payload.error.code}: ${payload.error.error}`);
  }
  return payload;
}

function buildInitialUrlForQuery(categoryId, logTypeId) {
  const url = buildInitialUrl(categoryId);
  if (logTypeId !== undefined) {
    url.searchParams.set('log', String(logTypeId));
  }
  return url;
}

async function collectLogsForQuery(categoryId, logTypeId, aggregate, seenIds) {
  let url = buildInitialUrlForQuery(categoryId, logTypeId);
  let page = 0;
  let previousNext;

  while (url && page < MAX_PAGES) {
    const payload = await fetchPage(url);
    const logs = Array.isArray(payload.log)
      ? payload.log
      : Array.isArray(payload.logs)
      ? payload.logs
      : [];

    let added = 0;
    for (const log of logs) {
      const id =
        log.id ??
        log.log_id ??
        `${log.timestamp}-${log.details?.id ?? 'unknown'}-${logTypeId ?? 'unknown'}-${categoryId ?? 'unknown'}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      aggregate.push({
        ...log,
        _category: categoryId ?? null,
        _log_type: logTypeId ?? null
      });
      added += 1;
    }

    page += 1;
    console.log(
      `Category ${categoryId ?? 'all'} & log ${logTypeId ?? 'all'} — page ${page} fetched ${logs.length} logs (${added} new, total unique ${aggregate.length}).`
    );

    const links = payload._metadata?.links ?? {};
    const nextLink = links.prev ?? links.next ?? null;
    if (!nextLink || logs.length === 0) {
      break;
    }
    if (nextLink === previousNext) {
      console.warn(`Category ${categoryId ?? 'all'} & log ${logTypeId ?? 'all'} — repeated next link, stopping pagination.`);
      break;
    }
    const nextUrl = new URL(nextLink);
    nextUrl.searchParams.set('key', apiKey);
    if (logTypeId !== undefined && !nextUrl.searchParams.has('log')) {
      nextUrl.searchParams.set('log', String(logTypeId));
    }
    url = nextUrl;
    previousNext = nextLink;
    await sleep(350);
  }
}

async function collectLogs() {
  const collected = [];
  const seenIds = new Set();

  const queries = [];
  if (categories.length === 1 && categories[0] === undefined && logTypes.length === 1 && logTypes[0] === undefined) {
    queries.push({ categoryId: undefined, logTypeId: undefined });
  } else if (logTypes.length === 1 && logTypes[0] === undefined) {
    for (const categoryId of categories) {
      queries.push({ categoryId, logTypeId: undefined });
    }
  } else if (categories.length === 1 && categories[0] === undefined) {
    for (const logTypeId of logTypes) {
      queries.push({ categoryId: undefined, logTypeId });
    }
  } else {
    for (const categoryId of categories) {
      for (const logTypeId of logTypes) {
        queries.push({ categoryId, logTypeId });
      }
    }
  }

  const seenQueries = new Set();
  for (const query of queries) {
    const key = `${query.categoryId ?? 'all'}::${query.logTypeId ?? 'all'}`;
    if (seenQueries.has(key)) continue;
    seenQueries.add(key);
    await collectLogsForQuery(query.categoryId, query.logTypeId, collected, seenIds);
    await sleep(500);
  }

  collected.sort((a, b) => {
    const ta = Number(a.timestamp ?? a.log_timestamp ?? 0);
    const tb = Number(b.timestamp ?? b.log_timestamp ?? 0);
    return ta - tb;
  });

  return collected;
}

function slugify(value) {
  if (!value) return '';
  return value
    .toString()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function normalizeValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if (value instanceof Date) {
      return value.toISOString();
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean') {
    return value ? '1' : '0';
  }
  return value;
}

function valueToString(value) {
  const normalized = normalizeValue(value);
  return normalized === undefined || normalized === null ? '' : String(normalized);
}

function escapeCsv(value) {
  const str = valueToString(value);
  if (str === '') return '';
  if (/[",\n\r]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function collectColumns(rows) {
  const dynamic = new Set();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      dynamic.add(key);
    }
  }

  const columns = [];
  for (const column of BASE_COLUMNS) {
    if (dynamic.has(column)) {
      columns.push(column);
      dynamic.delete(column);
    }
  }

  const remainder = Array.from(dynamic).sort();
  return columns.concat(remainder);
}

function flattenLog(log) {
  const row = {};
  const unixTs = Number(log.timestamp ?? log.log_timestamp ?? 0);
  if (Number.isFinite(unixTs) && unixTs > 0) {
    row.timestamp_unix = unixTs;
    row.timestamp_iso = new Date(unixTs * 1000).toISOString();
  } else if (log.timestamp) {
    row.timestamp_iso = valueToString(log.timestamp);
  }

  row.id = log.id ?? log.log_id ?? '';
  row.details_id = log.details?.id ?? '';
  row.details_title = log.details?.title ?? '';
  row.details_category = log.details?.category ?? '';
  row.requested_category = log._category ?? '';
  row.requested_log_type = log._log_type ?? '';

  if (log.data && typeof log.data === 'object') {
    for (const [key, value] of Object.entries(log.data)) {
      if (value !== undefined) {
        row[`data_${key}`] = normalizeValue(value);
      }
    }
    row.data_json = JSON.stringify(log.data);
  }

  if (log.params && typeof log.params === 'object') {
    for (const [key, value] of Object.entries(log.params)) {
      if (value !== undefined) {
        row[`param_${key}`] = normalizeValue(value);
      }
    }
    row.params_json = JSON.stringify(log.params);
  }

  if (log.extra && typeof log.extra === 'object') {
    for (const [key, value] of Object.entries(log.extra)) {
      if (value !== undefined) {
        row[`extra_${key}`] = normalizeValue(value);
      }
    }
    row.extra_json = JSON.stringify(log.extra);
  }

  return row;
}

function writeCsv(filePath, rows, columns) {
  const header = columns.join(',');
  const lines = [header];
  for (const row of rows) {
    const line = columns.map((column) => escapeCsv(row[column] ?? '')).join(',');
    lines.push(line);
  }
  writeFileSync(filePath, lines.join('\n'));
}

function writeCsvOutputs(logs, baseName, outputDir) {
  if (!Array.isArray(logs) || logs.length === 0) {
    console.warn('No logs collected; skipping CSV export.');
    return;
  }

  const flattened = logs.map((log) => flattenLog(log));
  const rawColumns = collectColumns(flattened);
  const rawPath = resolve(outputDir, `${baseName}-raw.csv`);
  writeCsv(rawPath, flattened, rawColumns);
  console.log(`Raw CSV written to ${rawPath}`);

  const rowsByType = new Map();
  for (let i = 0; i < logs.length; i += 1) {
    const log = logs[i];
    const row = flattened[i];
    const typeId = log.details?.id ?? log._log_type ?? 'unknown';
    const key = String(typeId);
    if (!rowsByType.has(key)) {
      rowsByType.set(key, {
        title: log.details?.title ?? '',
        category: log.details?.category ?? '',
        rows: []
      });
    }
    rowsByType.get(key).rows.push(row);
  }

  for (const [typeId, info] of rowsByType.entries()) {
    const columns = collectColumns(info.rows);
    const slugBits = [];
    if (info.title) slugBits.push(slugify(info.title));
    if (info.category) slugBits.push(slugify(info.category));
    const slug = slugBits.filter(Boolean).join('-');
    const fileName = slug
      ? `${baseName}-logtype-${typeId}-${slug}.csv`
      : `${baseName}-logtype-${typeId}.csv`;
    const csvPath = resolve(outputDir, fileName);
    writeCsv(csvPath, info.rows, columns);
    console.log(`Log type ${typeId} CSV written to ${csvPath} (${info.rows.length} rows).`);
  }

  const attackRows = flattened.filter((row) => {
    const category = (row.details_category ?? '').toString().toLowerCase();
    return category === 'attacking';
  });
  if (attackRows.length > 0) {
    const columns = collectColumns(attackRows);
    const csvPath = resolve(outputDir, `${baseName}-attacks.csv`);
    writeCsv(csvPath, attackRows, columns);
    console.log(`Combined attacks CSV written to ${csvPath} (${attackRows.length} rows).`);
  }
}

const logs = await collectLogs();

const outputDir = resolve(__dirname, '../data');
mkdirSync(outputDir, { recursive: true });
const baseName = `user-logs-${startTimestamp}-${endTimestamp}`;
const outputPath = resolve(outputDir, `${baseName}.json`);

const output = {
  fetched_at: new Date().toISOString(),
  from: startTimestamp,
  to: endTimestamp,
  categories,
  log_types: logTypes,
  log_count: logs.length,
  logs
};

writeFileSync(outputPath, JSON.stringify(output, null, 2));
console.log(`JSON written to ${outputPath}`);

writeCsvOutputs(logs, baseName, outputDir);
