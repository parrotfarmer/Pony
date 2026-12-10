import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseConfig {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw) as FirebaseConfig;
  } catch {
    return { projectId: '', apiKey: '' };
  }
}

const firebaseConfig = loadFirebaseConfig();
const SYNC_SECRET_PATH = path.join(os.tmpdir(), 'pony-network-sync-secret.key');
function resolveSyncSecret(): string {
  const envSecret = process.env.BOOKMARKLET_SYNC_SECRET || process.env.SESSION_SECRET;
  if (envSecret && envSecret.trim()) {
    return envSecret.trim();
  }
  try {
    if (fs.existsSync(SYNC_SECRET_PATH)) {
      const existing = fs.readFileSync(SYNC_SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SYNC_SECRET_PATH, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}
const SYNC_SECRET = resolveSyncSecret();

interface RegisteredPonySummary {
  id: string;
  name: string;
  species: string;
  element: string;
  avatarIcon: string;
  ownerName: string;
  ownerId?: string;
  isMainPony?: boolean;
}

interface FirestoreConnectionSummary {
  id: string;
  source: string;
  target: string;
}

interface PendingFriendEvent {
  id: string;
  uid: string;
  sourcePonyId: string;
  username: string;
  targetPonyId: string;
  color: string;
  timestamp: number;
}

interface PendingGiftEvent {
  id: string;
  uid: string;
  sourcePonyId: string;
  targetPonyId: string;
  username: string;
  amount: number;
  dateStr: string;
  timestamp: number;
}

interface TokenPayload {
  uid: string;
  ponyId: string;
  exp: number;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const GIFT_PAIR_RE = /^([a-zA-Z0-9_-]{1,128})__([a-zA-Z0-9_-]{1,128})$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_COLOR_RE = /^(?:#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s]{3,40}\)|transparent)$/;
const DAILY_FREE_GIFT_AMOUNT = 100;
const BOOKMARKLET_STATE_PATH = path.join(os.tmpdir(), 'pony-network-bookmarklet-sync.json');

function stripDangerousServerChars(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeServerAvatar(raw: unknown): string {
  if (typeof raw !== 'string') return '💖';
  const cleaned = stripDangerousServerChars(raw, 512);
  if (!cleaned) return '💖';
  const lower = cleaned.toLowerCase();
  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    if (/[\s"'\\<>]/.test(cleaned)) return '💖';
    try {
      const parsed = new URL(cleaned);
      if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !/\.svg(?:$|\?)/i.test(parsed.pathname)) {
        return parsed.toString().slice(0, 512);
      }
    } catch {
      return '💖';
    }
    return '💖';
  }
  if (lower.startsWith('data:') || lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return '💖';
  }
  return cleaned.slice(0, 24) || '💖';
}

interface BookmarkletThemeSummary {
  bgColor: string;
  textColor: string;
  borderColor: string;
  borderHoverColor: string;
  buttonColor: string;
  buttonTextColor: string;
  bookmarkletBgOpacity?: number;
  bookmarkletTransparentBorders?: boolean;
}

let cachedRegisteredPonies: RegisteredPonySummary[] = [];
let cachedFirestoreConnections: FirestoreConnectionSummary[] = [];
let lastFirestoreFetchAt = 0;
let lastFirestoreConnsFetchAt = 0;
const pendingFriendsByUid = new Map<string, PendingFriendEvent[]>();
const pendingGiftsByUid = new Map<string, PendingGiftEvent[]>();
const dailyFreeGiftsByUid = new Map<string, Record<string, string>>();
const connectedPoniesByUid = new Map<string, string[]>();
const themeByUid = new Map<string, BookmarkletThemeSummary>();
const syncedTokenCache = new Map<string, { uid: string; expiresAt: number }>();

function getTodayUtcDateStr(): string {
  return new Date().toISOString().split('T')[0];
}

function getCutoffDateStr(daysBack = 3): string {
  const d = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);
  return d.toISOString().split('T')[0];
}

function loadPersistentBookmarkletState() {
  try {
    if (!fs.existsSync(BOOKMARKLET_STATE_PATH)) return;
    const raw = fs.readFileSync(BOOKMARKLET_STATE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as {
      pendingFriends?: Record<string, PendingFriendEvent[]>;
      pendingGifts?: Record<string, PendingGiftEvent[]>;
      dailyFreeGifts?: Record<string, Record<string, string>>;
      connectedPonies?: Record<string, string[]>;
      themes?: Record<string, BookmarkletThemeSummary>;
    };
    const cutoff = getCutoffDateStr(3);
    if (parsed.pendingFriends && typeof parsed.pendingFriends === 'object') {
      Object.entries(parsed.pendingFriends).forEach(([uid, arr]) => {
        if (Array.isArray(arr) && arr.length > 0) pendingFriendsByUid.set(uid, arr.slice(-100));
      });
    }
    if (parsed.pendingGifts && typeof parsed.pendingGifts === 'object') {
      Object.entries(parsed.pendingGifts).forEach(([uid, arr]) => {
        if (Array.isArray(arr) && arr.length > 0) pendingGiftsByUid.set(uid, arr.slice(-100));
      });
    }
    if (parsed.dailyFreeGifts && typeof parsed.dailyFreeGifts === 'object') {
      Object.entries(parsed.dailyFreeGifts).forEach(([uid, map]) => {
        if (!map || typeof map !== 'object') return;
        const clean: Record<string, string> = {};
        Object.entries(map).forEach(([k, dateVal]) => {
          const isValidKey = GIFT_PAIR_RE.test(k) || VALID_ID_RE.test(k);
          if (isValidKey && typeof dateVal === 'string' && DATE_RE.test(dateVal) && dateVal >= cutoff) {
            clean[k] = dateVal;
          }
        });
        if (Object.keys(clean).length > 0) dailyFreeGiftsByUid.set(uid, clean);
      });
    }
    if (parsed.connectedPonies && typeof parsed.connectedPonies === 'object') {
      Object.entries(parsed.connectedPonies).forEach(([uid, arr]) => {
        if (Array.isArray(arr)) connectedPoniesByUid.set(uid, arr);
      });
    }
    if (parsed.themes && typeof parsed.themes === 'object') {
      Object.entries(parsed.themes).forEach(([uid, th]) => {
        if (th && typeof th === 'object') themeByUid.set(uid, th);
      });
    }
  } catch {
    // Ignore corrupt cache cleanly
  }
}

function savePersistentBookmarkletState() {
  try {
    const payload = {
      pendingFriends: Object.fromEntries(pendingFriendsByUid.entries()),
      pendingGifts: Object.fromEntries(pendingGiftsByUid.entries()),
      dailyFreeGifts: Object.fromEntries(dailyFreeGiftsByUid.entries()),
      connectedPonies: Object.fromEntries(connectedPoniesByUid.entries()),
      themes: Object.fromEntries(themeByUid.entries()),
    };
    fs.writeFileSync(BOOKMARKLET_STATE_PATH, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Ignore disk write errors cleanly
  }
}

loadPersistentBookmarkletState();

function getScopedDailyGiftsForPony(uid: string, sourcePonyId?: string): Record<string, string> {
  if (!uid) return {};
  const map = dailyFreeGiftsByUid.get(uid) || {};
  const scoped: Record<string, string> = {};
  const cutoff = getCutoffDateStr(2);
  for (const [key, dateVal] of Object.entries(map)) {
    if (typeof dateVal === 'string' && dateVal >= cutoff) {
      scoped[key] = dateVal;
      if (key.includes('__')) {
        const targetId = key.split('__')[1];
        if (targetId) scoped[targetId] = dateVal;
      } else if (sourcePonyId) {
        scoped[`${sourcePonyId}__${key}`] = dateVal;
      }
    }
  }
  return scoped;
}

function mergeDailyFreeGiftsForUid(uid: string, incomingMap: Record<string, unknown>) {
  const existing = { ...(dailyFreeGiftsByUid.get(uid) || {}) };
  const cutoff = getCutoffDateStr(3);
  // Prune stale dates first
  for (const k of Object.keys(existing)) {
    if (!DATE_RE.test(existing[k]) || existing[k] < cutoff) {
      delete existing[k];
    }
  }
  let count = 0;
  for (const [k, v] of Object.entries(incomingMap)) {
    if (count >= 1000) break;
    const isValidKey = GIFT_PAIR_RE.test(k) || VALID_ID_RE.test(k);
    if (!isValidKey || typeof v !== 'string' || !DATE_RE.test(v) || v < cutoff) continue;
    if (!existing[k] || v > existing[k]) {
      existing[k] = v;
    }
    if (k.includes('__')) {
      const targetId = k.split('__')[1];
      if (targetId && (!existing[targetId] || v > existing[targetId])) {
        existing[targetId] = v;
      }
    }
    count++;
  }
  dailyFreeGiftsByUid.set(uid, existing);
}

function sanitizeColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return SAFE_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64').toString('utf8');
}

function signSyncToken(payload: TokenPayload): string {
  const data = base64UrlEncode(JSON.stringify(payload));
  const sig = base64UrlEncode(crypto.createHmac('sha256', SYNC_SECRET).update(data).digest());
  return `${data}.${sig}`;
}

function verifySyncToken(token: string): TokenPayload | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', SYNC_SECRET).update(data).digest()
  );
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(data)) as TokenPayload;
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(idToken: string): Promise<string | null> {
  if (!idToken || !firebaseConfig.apiKey) return null;

  const cached = syncedTokenCache.get(idToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.uid;
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { users?: Array<{ localId?: string }> };
    const uid = json?.users?.[0]?.localId;
    if (!uid) return null;
    syncedTokenCache.set(idToken, { uid, expiresAt: Date.now() + 5 * 60 * 1000 });
    if (syncedTokenCache.size > 500) {
      const firstKey = syncedTokenCache.keys().next().value;
      if (firstKey) syncedTokenCache.delete(firstKey);
    }
    return uid;
  } catch {
    return null;
  }
}

async function fetchPoniesFromFirestoreRest(): Promise<RegisteredPonySummary[]> {
  if (!firebaseConfig.projectId) return cachedRegisteredPonies;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const keyParam = firebaseConfig.apiKey ? `?key=${encodeURIComponent(firebaseConfig.apiKey)}` : '';
  const queryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery${keyParam}`;

  try {
    const list: RegisteredPonySummary[] = [];
    const batchSize = 500;
    for (let page = 0; page < 10; page++) {
      const res = await fetch(queryUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'ponies' }],
            limit: batchSize,
            offset: page * batchSize,
          },
        }),
      });
      if (!res.ok) return cachedRegisteredPonies;
      const rows = (await res.json()) as Array<{
        document?: {
          name?: string;
          fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>;
        };
      }>;
      if (!Array.isArray(rows)) break;
      let docCount = 0;
      for (const row of rows) {
        const docItem = row?.document;
        if (!docItem) continue;
        docCount++;
        const fields = docItem.fields || {};
        const idFromPath = (docItem.name || '').split('/').pop() || '';
        const id = stripDangerousServerChars(fields.id?.stringValue || idFromPath, 128);
        const name = stripDangerousServerChars(fields.name?.stringValue || '', 128);
        if (!id || !name || !VALID_ID_RE.test(id)) continue;
        const safeAvatar = sanitizeServerAvatar(fields.avatarIcon?.stringValue);
        list.push({
          id,
          name,
          species: stripDangerousServerChars(fields.species?.stringValue || '', 64),
          element: stripDangerousServerChars(fields.element?.stringValue || '', 64),
          avatarIcon: safeAvatar,
          ownerName: stripDangerousServerChars(fields.ownerName?.stringValue || '', 128),
          ownerId: stripDangerousServerChars(fields.ownerId?.stringValue || '', 128),
          isMainPony: fields.isMainPony?.booleanValue === true,
        });
      }
      if (docCount < batchSize) break;
    }
    cachedRegisteredPonies = list;
    lastFirestoreFetchAt = Date.now();
    return list;
  } catch {
    return cachedRegisteredPonies;
  }
}

async function fetchConnectionsFromFirestoreRest(): Promise<FirestoreConnectionSummary[]> {
  if (!firebaseConfig.projectId) return cachedFirestoreConnections;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const keyParam = firebaseConfig.apiKey ? `?key=${encodeURIComponent(firebaseConfig.apiKey)}` : '';
  const queryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery${keyParam}`;

  try {
    const list: FirestoreConnectionSummary[] = [];
    const batchSize = 500;
    for (let page = 0; page < 10; page++) {
      const res = await fetch(queryUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'connections' }],
            limit: batchSize,
            offset: page * batchSize,
          },
        }),
      });
      if (!res.ok) return cachedFirestoreConnections;
      const rows = (await res.json()) as Array<{
        document?: {
          name?: string;
          fields?: Record<string, { stringValue?: string }>;
        };
      }>;
      if (!Array.isArray(rows)) break;
      let docCount = 0;
      for (const row of rows) {
        const docItem = row?.document;
        if (!docItem) continue;
        docCount++;
        const fields = docItem.fields || {};
        const id = (docItem.name || '').split('/').pop() || fields.id?.stringValue || '';
        const source = (fields.source?.stringValue || '').trim();
        const target = (fields.target?.stringValue || '').trim();
        if (id && source && target) {
          list.push({ id, source, target });
        }
      }
      if (docCount < batchSize) break;
    }
    cachedFirestoreConnections = list;
    lastFirestoreConnsFetchAt = Date.now();
    return list;
  } catch {
    return cachedFirestoreConnections;
  }
}

function getUserMainPonyIdFromCached(uid: string, preferredPonyId?: string): string {
  if (!uid) return '';
  if (preferredPonyId && VALID_ID_RE.test(preferredPonyId)) {
    const preferred = cachedRegisteredPonies.find(
      (p) => p.id === preferredPonyId && (!p.ownerId || p.ownerId === uid)
    );
    if (preferred) return preferred.id;
  }
  const owned = cachedRegisteredPonies.filter((p) => p.ownerId === uid);
  const main = owned.find((p) => p.isMainPony) || owned[0];
  return main?.id || '';
}

function computeConnectedPonyIdsForOwner(uid: string, sourcePonyId: string): string[] {
  if (!sourcePonyId) return [];
  const connected = new Set<string>();
  for (const c of cachedFirestoreConnections) {
    if (c.source === sourcePonyId && c.target && c.target !== sourcePonyId) {
      connected.add(c.target);
    } else if (c.target === sourcePonyId && c.source && c.source !== sourcePonyId) {
      connected.add(c.source);
    }
  }
  // Apply recent optimistic pending add/remove events for this user & pony that haven't settled yet
  if (uid) {
    const now = Date.now();
    const pending = pendingFriendsByUid.get(uid) || [];
    for (const ev of pending) {
      if (now - ev.timestamp > 120_000) continue;
      if (ev.sourcePonyId && ev.sourcePonyId !== sourcePonyId) continue;
      if (!ev.targetPonyId || ev.targetPonyId === sourcePonyId) continue;
      if (ev.color === '#remove#') {
        connected.delete(ev.targetPonyId);
      } else {
        connected.add(ev.targetPonyId);
      }
    }
  }
  return Array.from(connected);
}

async function verifyPonyOwnership(uid: string, ponyId: string): Promise<boolean> {
  if (!ponyId || !VALID_ID_RE.test(ponyId) || !firebaseConfig.projectId) return false;
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const keyParam = firebaseConfig.apiKey ? `?key=${encodeURIComponent(firebaseConfig.apiKey)}` : '';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/ponies/${encodeURIComponent(ponyId)}${keyParam}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const data = (await res.json()) as { fields?: { ownerId?: { stringValue?: string } } };
    return data?.fields?.ownerId?.stringValue === uid;
  } catch {
    return false;
  }
}

function isAllowedBookmarkletOrigin(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const hostname = parsed.hostname.toLowerCase();
    if (hostname === 'pony.town' || hostname.endsWith('.pony.town')) {
      return true;
    }
    if (hostHeader && parsed.host.toLowerCase() === hostHeader.toLowerCase()) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

type SyncAccountStatus = 'active' | 'banned' | 'deleted';
const accountStatusCache = new Map<string, { status: SyncAccountStatus; expiresAt: number }>();
const adminCache = new Map<string, { isAdmin: boolean; expiresAt: number }>();

function purgeUserSyncState(uid: string, banRefreshOnly = false) {
  if (!uid) return;
  accountStatusCache.delete(uid);
  adminCache.delete(uid);
  for (const [tok, entry] of syncedTokenCache.entries()) {
    if (entry.uid === uid) {
      syncedTokenCache.delete(tok);
    }
  }
  if (!banRefreshOnly) {
    pendingFriendsByUid.delete(uid);
    pendingGiftsByUid.delete(uid);
    dailyFreeGiftsByUid.delete(uid);
    connectedPoniesByUid.delete(uid);
    themeByUid.delete(uid);
    savePersistentBookmarkletState();
  }
}

async function getSyncAccountStatus(uid: string): Promise<SyncAccountStatus> {
  if (!uid || uid === 'pt_guest' || !firebaseConfig.projectId) return 'active';
  const cached = accountStatusCache.get(uid);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.status;
  }
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const keyParam = firebaseConfig.apiKey ? `?key=${encodeURIComponent(firebaseConfig.apiKey)}` : '';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(uid)}${keyParam}`;
  try {
    const res = await fetch(url);
    if (res.status === 404) {
      purgeUserSyncState(uid, false);
      accountStatusCache.set(uid, { status: 'deleted', expiresAt: Date.now() + 60 * 1000 });
      return 'deleted';
    }
    if (!res.ok) return 'active';
    const data = (await res.json()) as { fields?: { banned?: { booleanValue?: boolean } } };
    const status: SyncAccountStatus = data?.fields?.banned?.booleanValue === true ? 'banned' : 'active';
    accountStatusCache.set(uid, { status, expiresAt: Date.now() + 60 * 1000 });
    return status;
  } catch {
    return 'active';
  }
}

async function isUserBannedCached(uid: string): Promise<boolean> {
  return (await getSyncAccountStatus(uid)) === 'banned';
}

async function isUserAdminCached(uid: string): Promise<boolean> {
  if (!uid || !firebaseConfig.projectId) return false;
  const cached = adminCache.get(uid);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.isAdmin;
  }
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const keyParam = firebaseConfig.apiKey ? `?key=${encodeURIComponent(firebaseConfig.apiKey)}` : '';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(uid)}${keyParam}`;
  try {
    const res = await fetch(url);
    const isAdmin = res.ok;
    adminCache.set(uid, { isAdmin, expiresAt: Date.now() + 2 * 60 * 1000 });
    return isAdmin;
  } catch {
    return false;
  }
}

function extractSyncToken(req: Request): string {
  // 1. Header: X-Sync-Token
  const customHeader = req.headers['x-sync-token'];
  if (typeof customHeader === 'string' && customHeader.trim()) {
    return customHeader.trim();
  }
  // 2. Header: Authorization (Bearer <token>)
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice(7).trim();
    if (candidate.includes('.') && candidate.split('.').length === 2) {
      return candidate;
    }
  }
  // 3. Request body (POST JSON or parsed object)
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {}
  }
  if (body && typeof body === 'object' && typeof (body as any).token === 'string' && (body as any).token.trim()) {
    return (body as any).token.trim();
  }
  // 4. Query string fallback (legacy callers and <img> beacon fallbacks)
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return '';
}

function applyBookmarkletCors(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host']?.toString() || req.headers.host;
  if (isAllowedBookmarkletOrigin(origin, host)) {
    res.setHeader('Access-Control-Allow-Origin', origin!);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Sync-Token, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

function queueFriendEvent(payload: TokenPayload, rawUsername: unknown, rawTargetPonyId: unknown, rawColor: unknown) {
  const username = stripDangerousServerChars(rawUsername, 128);
  if (!username) return null;

  let targetPonyId =
    typeof rawTargetPonyId === 'string' && VALID_ID_RE.test(rawTargetPonyId.trim())
      ? rawTargetPonyId.trim()
      : '';

  if (!targetPonyId) {
    const found = cachedRegisteredPonies.find(
      (p) => p.name.trim().toLowerCase() === username.toLowerCase()
    );
    if (found) targetPonyId = found.id;
  }

  if (!targetPonyId || (payload.ponyId && targetPonyId === payload.ponyId)) return null;

  const color =
    typeof rawColor === 'string' && HEX_COLOR_RE.test(rawColor.trim())
      ? rawColor.trim()
      : '#ec4899';

  const event: PendingFriendEvent = {
    id: crypto.randomUUID(),
    uid: payload.uid,
    sourcePonyId: payload.ponyId || '',
    username,
    targetPonyId,
    color,
    timestamp: Date.now(),
  };

  const existing = pendingFriendsByUid.get(payload.uid) || [];
  const filtered = existing.filter(
    (item) =>
      !(
        item.username.toLowerCase() === username.toLowerCase() ||
        item.targetPonyId === targetPonyId
      )
  );
  filtered.push(event);
  if (filtered.length > 100) {
    filtered.splice(0, filtered.length - 100);
  }
  pendingFriendsByUid.set(payload.uid, filtered);

  // Optimistically add to connected ponies for this user
  const userConns = connectedPoniesByUid.get(payload.uid) || [];
  if (!userConns.includes(targetPonyId)) {
    connectedPoniesByUid.set(payload.uid, [...userConns, targetPonyId]);
  }

  savePersistentBookmarkletState();
  return event;
}

function queueRemoveFriendEvent(payload: TokenPayload, rawUsername: unknown, rawTargetPonyId: unknown) {
  const username = stripDangerousServerChars(rawUsername, 128);
  let targetPonyId =
    typeof rawTargetPonyId === 'string' && VALID_ID_RE.test(rawTargetPonyId.trim())
      ? rawTargetPonyId.trim()
      : '';

  if (!targetPonyId && username) {
    const found = cachedRegisteredPonies.find(
      (p) => p.name.trim().toLowerCase() === username.toLowerCase()
    );
    if (found) targetPonyId = found.id;
  }

  if (!targetPonyId) return null;

  const event: PendingFriendEvent = {
    id: crypto.randomUUID(),
    uid: payload.uid,
    sourcePonyId: payload.ponyId || '',
    username,
    targetPonyId,
    color: '#remove#',
    timestamp: Date.now(),
  };

  const existing = pendingFriendsByUid.get(payload.uid) || [];
  const filtered = existing.filter(
    (item) =>
      !(
        item.targetPonyId === targetPonyId ||
        (username && item.username.toLowerCase() === username.toLowerCase())
      )
  );
  filtered.push(event);
  if (filtered.length > 100) {
    filtered.splice(0, filtered.length - 100);
  }
  pendingFriendsByUid.set(payload.uid, filtered);

  // Optimistically remove from connected ponies for this user
  const userConns = connectedPoniesByUid.get(payload.uid) || [];
  if (userConns.includes(targetPonyId)) {
    connectedPoniesByUid.set(
      payload.uid,
      userConns.filter((id) => id !== targetPonyId)
    );
  }

  savePersistentBookmarkletState();
  return event;
}

function attemptQueueFreeGift(
  payload: TokenPayload,
  rawTargetPonyId: unknown,
  rawUsername: unknown
): {
  status: 'ok' | 'already_sent' | 'invalid';
  reason?: string;
  dateStr?: string;
  event?: PendingGiftEvent;
  dailyFreeGifts?: Record<string, string>;
} {
  const sourcePonyId =
    payload.ponyId && VALID_ID_RE.test(payload.ponyId)
      ? payload.ponyId
      : `user_${payload.uid}`;

  let targetPonyId =
    typeof rawTargetPonyId === 'string' && VALID_ID_RE.test(rawTargetPonyId.trim())
      ? rawTargetPonyId.trim()
      : '';

  const cleanIncomingUsername = stripDangerousServerChars(rawUsername, 128);
  if (!targetPonyId && cleanIncomingUsername) {
    const found = cachedRegisteredPonies.find(
      (p) => p.name.trim().toLowerCase() === cleanIncomingUsername.toLowerCase()
    );
    if (found) targetPonyId = found.id;
  }

  if (!targetPonyId || targetPonyId === sourcePonyId) {
    return { status: 'invalid', reason: 'Invalid target pony' };
  }

  const registeredTarget = cachedRegisteredPonies.find((p) => p.id === targetPonyId);
  const username = cleanIncomingUsername || registeredTarget?.name || '';

  const today = getTodayUtcDateStr();
  const pairKey = `${sourcePonyId}__${targetPonyId}`;
  const uidCooldowns = dailyFreeGiftsByUid.get(payload.uid) || {};
  const existingQueue = pendingGiftsByUid.get(payload.uid) || [];

  const alreadySentToday =
    uidCooldowns[pairKey] === today ||
    uidCooldowns[targetPonyId] === today ||
    Object.entries(uidCooldowns).some(([k, v]) => (k === targetPonyId || k.endsWith(`__${targetPonyId}`)) && v === today) ||
    existingQueue.some(
      (ev) =>
        ev.targetPonyId === targetPonyId &&
        ev.dateStr === today
    );

  if (alreadySentToday) {
    if (uidCooldowns[pairKey] !== today || uidCooldowns[targetPonyId] !== today) {
      dailyFreeGiftsByUid.set(payload.uid, {
        ...uidCooldowns,
        [pairKey]: today,
        [targetPonyId]: today,
      });
      savePersistentBookmarkletState();
    }
    return {
      status: 'already_sent',
      dateStr: today,
      dailyFreeGifts: getScopedDailyGiftsForPony(payload.uid, sourcePonyId),
    };
  }

  const giftEvent: PendingGiftEvent = {
    id: crypto.randomUUID(),
    uid: payload.uid,
    sourcePonyId,
    targetPonyId,
    username,
    amount: DAILY_FREE_GIFT_AMOUNT,
    dateStr: today,
    timestamp: Date.now(),
  };

  dailyFreeGiftsByUid.set(payload.uid, {
    ...uidCooldowns,
    [pairKey]: today,
    [targetPonyId]: today,
    [`user_${payload.uid}__${targetPonyId}`]: today,
  });
  const nextQueue = existingQueue.slice(-99);
  nextQueue.push(giftEvent);
  pendingGiftsByUid.set(payload.uid, nextQueue);
  savePersistentBookmarkletState();

  return {
    status: 'ok',
    dateStr: today,
    event: giftEvent,
    dailyFreeGifts: getScopedDailyGiftsForPony(payload.uid, sourcePonyId),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));
  app.use(express.text({ type: 'text/plain', limit: '64kb' }));
  const apiRateLimits = new Map<string, { count: number; resetAt: number }>();
  app.use('/api', (req, res, next) => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'OPTIONS' && req.path !== '/health') {
      const forwarded = req.headers['x-forwarded-for'];
      const clientIp =
        (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
        req.socket.remoteAddress ||
        'unknown';
      const now = Date.now();
      let entry = apiRateLimits.get(clientIp);
      if (!entry || now > entry.resetAt) {
        entry = { count: 1, resetAt: now + 60_000 };
        if (apiRateLimits.size > 5000) {
          for (const [k, v] of apiRateLimits.entries()) {
            if (now > v.resetAt) apiRateLimits.delete(k);
          }
        }
        apiRateLimits.set(clientIp, entry);
      } else {
        entry.count++;
        if (entry.count > 180) {
          res.status(429).json({ error: 'Too many requests' });
          return;
        }
      }
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public registered ponies directory (+ scoped connected IDs & theme) for bookmarklet/userscript lookup
  const handleRegisteredPonies = async (req: Request, res: Response) => {
    if (Date.now() - lastFirestoreFetchAt > 2_000 || cachedRegisteredPonies.length === 0) {
      await fetchPoniesFromFirestoreRest();
    }
    if (Date.now() - lastFirestoreConnsFetchAt > 2_000 || cachedFirestoreConnections.length === 0) {
      await fetchConnectionsFromFirestoreRest();
    }
    const token = extractSyncToken(req);
    const verified = token ? verifySyncToken(token) : null;
    const reqSourceId =
      typeof req.query.sourcePonyId === 'string' && VALID_ID_RE.test(req.query.sourcePonyId.trim())
        ? req.query.sourcePonyId.trim()
        : '';
    const reqOwnerId =
      typeof req.query.ownerId === 'string' && VALID_ID_RE.test(req.query.ownerId.trim())
        ? req.query.ownerId.trim()
        : '';
    let effectiveUid = '';
    let effectivePonyId = '';

    if (verified) {
      const acctStatus = await getSyncAccountStatus(verified.uid);
      if (acctStatus === 'active') {
        effectiveUid = verified.uid;
        effectivePonyId = getUserMainPonyIdFromCached(verified.uid, verified.ponyId || reqSourceId);
      }
    } else {
      // Check if site administrator or owner called with Firebase ID token
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (idToken) {
        const callerUid = await verifyFirebaseIdToken(idToken);
        if (callerUid && !(await isUserBannedCached(callerUid))) {
          const isAdmin = await isUserAdminCached(callerUid);
          const targetUid =
            isAdmin && typeof req.query.targetUid === 'string' && VALID_ID_RE.test(req.query.targetUid)
              ? req.query.targetUid
              : callerUid;
          effectiveUid = targetUid;
          effectivePonyId = getUserMainPonyIdFromCached(targetUid, reqSourceId);
        }
      }
    }

    // Public fallback for ponies/connections (both collections are public-read in Firestore)
    // when syncToken is absent or expired across server restarts
    let publicPonyId = effectivePonyId;
    if (!publicPonyId) {
      if (reqSourceId && cachedRegisteredPonies.some((p) => p.id === reqSourceId)) {
        publicPonyId = reqSourceId;
      } else if (reqOwnerId) {
        publicPonyId = getUserMainPonyIdFromCached(reqOwnerId, reqSourceId);
      }
    }

    const activeTheme = effectiveUid ? (themeByUid.get(effectiveUid) || null) : null;
    const resolvedConnectedIds = publicPonyId
      ? computeConnectedPonyIdsForOwner(effectiveUid, publicPonyId)
      : (effectiveUid ? (connectedPoniesByUid.get(effectiveUid) || []) : undefined);

    const publicPonies = cachedRegisteredPonies.map(({ ownerId: _ownerId, isMainPony: _isMain, ...rest }) => rest);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ponies: publicPonies,
      todayStr: getTodayUtcDateStr(),
      ...(activeTheme ? { theme: activeTheme } : {}),
      ...(publicPonyId || effectiveUid
        ? {
            sourcePonyId: publicPonyId || '',
            connectedPonyIds: resolvedConnectedIds ?? [],
          }
        : {}),
      ...(effectiveUid
        ? {
            dailyFreeGifts: getScopedDailyGiftsForPony(effectiveUid, publicPonyId || `user_${effectiveUid}`),
          }
        : {}),
    });
  };

  app.options('/api/registered-ponies', applyBookmarkletCors);
  app.get('/api/registered-ponies', applyBookmarkletCors, handleRegisteredPonies);
  app.post('/api/registered-ponies', applyBookmarkletCors, handleRegisteredPonies);

  // Authenticated client pushes updated pony list snapshot, connected pony IDs, and theme settings
  app.post('/api/sync-ponies', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const uid = await verifyFirebaseIdToken(idToken);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (await isUserBannedCached(uid)) {
      res.status(403).json({ error: 'Account banned' });
      return;
    }

    const bodyPonies = Array.isArray(req.body?.ponies) ? req.body.ponies : null;
    if (!bodyPonies) {
      res.status(400).json({ error: 'Invalid ponies payload' });
      return;
    }
    if (bodyPonies.length > 2000) {
      res.status(400).json({ error: 'Payload exceeds maximum pony count' });
      return;
    }

    // Force fresh read on next /api/registered-ponies request after website edits
    lastFirestoreFetchAt = 0;
    lastFirestoreConnsFetchAt = 0;
    await Promise.all([fetchPoniesFromFirestoreRest(), fetchConnectionsFromFirestoreRest()]);

    if (Array.isArray(req.body?.connectedPonyIds)) {
      const connIds = (req.body.connectedPonyIds as unknown[])
        .filter((id): id is string => typeof id === 'string' && VALID_ID_RE.test(id))
        .slice(0, 500);
      connectedPoniesByUid.set(uid, connIds);
    }

    if (req.body?.theme && typeof req.body.theme === 'object') {
      const t = req.body.theme as Record<string, unknown>;
      const rawOpacity = typeof t.bookmarkletBgOpacity === 'number' ? t.bookmarkletBgOpacity : 1;
      const clampedOpacity = Math.max(0.1, Math.min(1, Number.isFinite(rawOpacity) ? rawOpacity : 1));
      themeByUid.set(uid, {
        bgColor: sanitizeColor(t.bgColor, '#030712'),
        textColor: sanitizeColor(t.textColor, '#f9fafb'),
        borderColor: sanitizeColor(t.borderColor, '#06b6d4'),
        borderHoverColor: sanitizeColor(t.borderHoverColor, '#38bdf8'),
        buttonColor: sanitizeColor(t.buttonColor, '#3b82f6'),
        buttonTextColor: sanitizeColor(t.buttonTextColor, '#ffffff'),
        bookmarkletBgOpacity: clampedOpacity,
        bookmarkletTransparentBorders: Boolean(t.bookmarkletTransparentBorders),
      });
    }

    if (req.body?.dailyFreeGifts && typeof req.body.dailyFreeGifts === 'object') {
      mergeDailyFreeGiftsForUid(uid, req.body.dailyFreeGifts as Record<string, unknown>);
    }

    savePersistentBookmarkletState();
    res.json({ ok: true, count: cachedRegisteredPonies.length });
  });

  // Issue a scoped HMAC bookmarklet sync token for the signed-in user
  app.post('/api/pony-friends/token', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const uid = await verifyFirebaseIdToken(idToken);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (await isUserBannedCached(uid)) {
      res.status(403).json({ error: 'Account banned' });
      return;
    }

    const requestedPonyId =
      typeof req.body?.sourcePonyId === 'string' ? req.body.sourcePonyId.trim() : '';
    let verifiedPonyId = '';
    if (requestedPonyId && VALID_ID_RE.test(requestedPonyId)) {
      const isOwner = await verifyPonyOwnership(uid, requestedPonyId);
      if (isOwner) {
        verifiedPonyId = requestedPonyId;
      }
    }

    const token = signSyncToken({
      uid,
      ponyId: verifiedPonyId,
      exp: Date.now() + 90 * 24 * 60 * 60 * 1000,
    });
    res.json({ token, sourcePonyId: verifiedPonyId });
  });

  // Receive friend-add event from Pony Friends bookmarklet (POST JSON/text or GET image beacon; supports pt_guest fallback when no token is provided)
  app.options('/api/add-friend', applyBookmarkletCors);
  app.post('/api/add-friend', applyBookmarkletCors, async (req, res) => {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        res.status(400).json({ error: 'Invalid JSON body' });
        return;
      }
    }

    const token = extractSyncToken(req);
    let effectivePayload: TokenPayload;
    if (token) {
      const verified = verifySyncToken(token);
      if (!verified) {
        res.status(401).json({ error: 'Invalid sync token' });
        return;
      }
      const acctStatus = await getSyncAccountStatus(verified.uid);
      if (acctStatus === 'banned') {
        res.status(403).json({ error: 'Account banned' });
        return;
      }
      if (acctStatus === 'deleted') {
        res.status(401).json({ error: 'Account deleted' });
        return;
      }
      effectivePayload = verified;
    } else {
      effectivePayload = { uid: 'pt_guest', ponyId: '', exp: Date.now() + 60_000 };
    }

    const queued = queueFriendEvent(effectivePayload, body?.username, body?.targetPonyId, body?.color);
    if (!queued) {
      res.status(400).json({ error: 'Missing username' });
      return;
    }
    res.json({ ok: true, queuedId: queued.id });
  });

  app.get('/api/add-friend', applyBookmarkletCors, async (req, res) => {
    const token = extractSyncToken(req);
    if (token) {
      const verified = verifySyncToken(token);
      if (verified && (await getSyncAccountStatus(verified.uid)) === 'active') {
        queueFriendEvent(verified, req.query.username, req.query.targetPonyId, req.query.color);
      }
    } else {
      const guestPayload: TokenPayload = { uid: 'pt_guest', ponyId: '', exp: Date.now() + 60_000 };
      queueFriendEvent(guestPayload, req.query.username, req.query.targetPonyId, req.query.color);
    }
    // Return 1x1 transparent GIF so Image beacon requests never fail
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(gif);
  });

  // Receive friend-remove event from Pony Friends bookmarklet (POST JSON/text or GET image beacon; requires valid syncToken)
  app.options('/api/remove-friend', applyBookmarkletCors);
  app.post('/api/remove-friend', applyBookmarkletCors, async (req, res) => {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        res.status(400).json({ error: 'Invalid JSON body' });
        return;
      }
    }

    const token = extractSyncToken(req);
    const verified = token ? verifySyncToken(token) : null;
    if (!verified) {
      res.status(401).json({ error: 'Invalid or missing sync token' });
      return;
    }
    const acctStatus = await getSyncAccountStatus(verified.uid);
    if (acctStatus === 'banned') {
      res.status(403).json({ error: 'Account banned' });
      return;
    }
    if (acctStatus === 'deleted') {
      res.status(401).json({ error: 'Account deleted' });
      return;
    }

    const queued = queueRemoveFriendEvent(verified, body?.username, body?.targetPonyId);
    if (!queued) {
      res.status(400).json({ error: 'Target pony not found' });
      return;
    }
    res.json({ ok: true, queuedId: queued.id });
  });

  app.get('/api/remove-friend', applyBookmarkletCors, async (req, res) => {
    const token = extractSyncToken(req);
    const verified = token ? verifySyncToken(token) : null;
    if (verified && (await getSyncAccountStatus(verified.uid)) === 'active') {
      queueRemoveFriendEvent(verified, req.query.username, req.query.targetPonyId);
    }
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(gif);
  });

  // Receive daily free gift event from Pony Friends bookmarklet (POST requires valid syncToken; GET falls back to pt_guest when no token is provided)
  app.options('/api/send-free-gift', applyBookmarkletCors);
  app.post('/api/send-free-gift', applyBookmarkletCors, async (req, res) => {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        res.status(400).json({ error: 'Invalid JSON body' });
        return;
      }
    }

    const token = extractSyncToken(req);
    const verified = token ? verifySyncToken(token) : null;
    if (!verified) {
      res.status(401).json({ error: 'Invalid or missing sync token' });
      return;
    }
    const acctStatus = await getSyncAccountStatus(verified.uid);
    if (acctStatus === 'banned') {
      res.status(403).json({ error: 'Account banned' });
      return;
    }
    if (acctStatus === 'deleted') {
      res.status(401).json({ error: 'Account deleted' });
      return;
    }

    let targetId = typeof body?.targetPonyId === 'string' ? body.targetPonyId.trim() : '';
    if (!targetId && typeof body?.username === 'string') {
      const found = cachedRegisteredPonies.find(
        (p) => p.name.trim().toLowerCase() === (body.username as string).trim().toLowerCase()
      );
      if (found) targetId = found.id;
    }
    if (targetId && !cachedRegisteredPonies.some((p) => p.id === targetId)) {
      await fetchPoniesFromFirestoreRest();
    }
    if (!targetId || !cachedRegisteredPonies.some((p) => p.id === targetId)) {
      res.status(404).json({ error: 'Registered target pony not found' });
      return;
    }

    const result = attemptQueueFreeGift(verified, targetId, body?.username);
    if (result.status === 'invalid') {
      res.status(400).json({ error: result.reason || 'Invalid gift request' });
      return;
    }

    res.json({
      ok: result.status === 'ok',
      alreadySent: result.status === 'already_sent',
      amount: DAILY_FREE_GIFT_AMOUNT,
      dateStr: result.dateStr,
      todayStr: result.dateStr,
      targetPonyId: targetId,
      queuedId: result.event?.id || null,
      dailyFreeGifts: result.dailyFreeGifts || {},
    });
  });

  app.get('/api/send-free-gift', applyBookmarkletCors, async (req, res) => {
    const token = extractSyncToken(req);
    let effectivePayload: TokenPayload | null = null;
    if (token) {
      const verified = verifySyncToken(token);
      if (verified && (await getSyncAccountStatus(verified.uid)) === 'active') {
        effectivePayload = verified;
      }
    } else {
      effectivePayload = { uid: 'pt_guest', ponyId: '', exp: Date.now() + 60_000 };
    }

    let targetId = typeof req.query.targetPonyId === 'string' ? req.query.targetPonyId.trim() : '';
    if (!targetId && typeof req.query.username === 'string') {
      const found = cachedRegisteredPonies.find(
        (p) => p.name.trim().toLowerCase() === (req.query.username as string).trim().toLowerCase()
      );
      if (found) targetId = found.id;
    }
    if (effectivePayload && targetId) {
      if (!cachedRegisteredPonies.some((p) => p.id === targetId)) {
        await fetchPoniesFromFirestoreRest();
      }
      if (cachedRegisteredPonies.some((p) => p.id === targetId)) {
        attemptQueueFreeGift(effectivePayload, targetId, req.query.username);
      }
    }
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(gif);
  });

  // Immediately clear sync state/caches when a user deletes or bans an account
  app.post('/api/pony-friends/purge-user', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const callerUid = await verifyFirebaseIdToken(idToken);
    if (!callerUid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const requestedTarget =
      typeof req.body?.targetUid === 'string' && VALID_ID_RE.test(req.body.targetUid.trim())
        ? req.body.targetUid.trim()
        : callerUid;

    if (requestedTarget !== callerUid) {
      const callerIsAdmin = await isUserAdminCached(callerUid);
      if (!callerIsAdmin) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
    }

    const banRefreshOnly = Boolean(req.body?.banRefreshOnly);
    purgeUserSyncState(requestedTarget, banRefreshOnly);
    res.json({ ok: true });
  });

  // Fetch pending friend-add & free gift events for the authenticated user
  app.get('/api/pony-friends/pending', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const uid = await verifyFirebaseIdToken(idToken);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (await isUserBannedCached(uid)) {
      res.status(403).json({ error: 'Account banned' });
      return;
    }

    const events = pendingFriendsByUid.get(uid) || [];
    const giftEvents = pendingGiftsByUid.get(uid) || [];
    res.json({ events, giftEvents });
  });

  // Acknowledge processed friend-add & free gift events for the authenticated user
  app.post('/api/pony-friends/ack', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const uid = await verifyFirebaseIdToken(idToken);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (await isUserBannedCached(uid)) {
      res.status(403).json({ error: 'Account banned' });
      return;
    }

    const ids: string[] = Array.isArray(req.body?.ids)
      ? req.body.ids
          .filter((id: unknown): id is string => typeof id === 'string' && VALID_ID_RE.test(id))
          .slice(0, 500)
      : [];
    const giftIds: string[] = Array.isArray(req.body?.giftIds)
      ? req.body.giftIds
          .filter((id: unknown): id is string => typeof id === 'string' && VALID_ID_RE.test(id))
          .slice(0, 500)
      : [];

    if (ids.length > 0) {
      const idSet = new Set(ids);
      const existing = pendingFriendsByUid.get(uid) || [];
      const remaining = existing.filter((ev) => !idSet.has(ev.id));
      if (remaining.length > 0) {
        pendingFriendsByUid.set(uid, remaining);
      } else {
        pendingFriendsByUid.delete(uid);
      }
    }

    if (giftIds.length > 0) {
      const giftIdSet = new Set(giftIds);
      const existingGifts = pendingGiftsByUid.get(uid) || [];
      const remainingGifts = existingGifts.filter((ev) => !giftIdSet.has(ev.id));
      if (remainingGifts.length > 0) {
        pendingGiftsByUid.set(uid, remainingGifts);
      } else {
        pendingGiftsByUid.delete(uid);
      }
    }

    if (ids.length > 0 || giftIds.length > 0) {
      savePersistentBookmarkletState();
    }

    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
