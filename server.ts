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
const SYNC_SECRET =
  process.env.BOOKMARKLET_SYNC_SECRET ||
  process.env.SESSION_SECRET ||
  firebaseConfig.apiKey ||
  firebaseConfig.projectId ||
  'pony-network-secure-sync-secret';

interface RegisteredPonySummary {
  id: string;
  name: string;
  species: string;
  element: string;
  avatarIcon: string;
  ownerName: string;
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
let lastFirestoreFetchAt = 0;
const pendingFriendsByUid = new Map<string, PendingFriendEvent[]>();
const pendingGiftsByUid = new Map<string, PendingGiftEvent[]>();
const dailyFreeGiftsByUid = new Map<string, Record<string, string>>();
const connectedPoniesByUid = new Map<string, string[]>();
const themeByUid = new Map<string, BookmarkletThemeSummary>();
const syncedTokenCache = new Map<string, { uid: string; expiresAt: number }>();
const ONLINE_TTL_MS = 3 * 60 * 1000;
const onlinePoniesById = new Map<string, number>();
const verifiedOwnershipCache = new Map<string, { owned: boolean; expiresAt: number }>();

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
    fs.writeFileSync(BOOKMARKLET_STATE_PATH, JSON.stringify(payload), 'utf8');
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
  const keyParam = firebaseConfig.apiKey ? `&key=${encodeURIComponent(firebaseConfig.apiKey)}` : '';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/ponies?pageSize=500${keyParam}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return cachedRegisteredPonies;
    const data = (await res.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, { stringValue?: string }> }>;
    };
    if (!Array.isArray(data.documents)) return cachedRegisteredPonies;

    const list: RegisteredPonySummary[] = [];
    for (const docItem of data.documents) {
      const fields = docItem.fields || {};
      const idFromPath = (docItem.name || '').split('/').pop() || '';
      const id = fields.id?.stringValue || idFromPath;
      const name = (fields.name?.stringValue || '').trim();
      if (!id || !name) continue;
      const rawAvatar = fields.avatarIcon?.stringValue || '💖';
      const safeAvatar = rawAvatar.startsWith('data:image') ? '💖' : rawAvatar.slice(0, 24);
      list.push({
        id: id.slice(0, 128),
        name: name.slice(0, 128),
        species: (fields.species?.stringValue || '').slice(0, 64),
        element: (fields.element?.stringValue || '').slice(0, 64),
        avatarIcon: safeAvatar,
        ownerName: (fields.ownerName?.stringValue || '').slice(0, 128),
      });
    }
    cachedRegisteredPonies = list;
    lastFirestoreFetchAt = Date.now();
    return list;
  } catch {
    return cachedRegisteredPonies;
  }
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

async function verifyPonyOwnershipCached(uid: string, ponyId: string): Promise<boolean> {
  if (!uid || !ponyId || !VALID_ID_RE.test(ponyId)) return false;
  const cacheKey = `${uid}:${ponyId}`;
  const cached = verifiedOwnershipCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.owned;
  }
  const owned = await verifyPonyOwnership(uid, ponyId);
  verifiedOwnershipCache.set(cacheKey, { owned, expiresAt: Date.now() + 5 * 60 * 1000 });
  if (verifiedOwnershipCache.size > 500) {
    const firstKey = verifiedOwnershipCache.keys().next().value;
    if (firstKey) verifiedOwnershipCache.delete(firstKey);
  }
  return owned;
}

function markPonyOnline(ponyId: string): void {
  if (!ponyId || !VALID_ID_RE.test(ponyId)) return;
  const now = Date.now();
  onlinePoniesById.set(ponyId, now);
  if (onlinePoniesById.size > 1000) {
    for (const [id, seenAt] of onlinePoniesById.entries()) {
      if (now - seenAt > ONLINE_TTL_MS) {
        onlinePoniesById.delete(id);
      }
    }
  }
}

function getActiveOnlinePonyIds(): string[] {
  const now = Date.now();
  const online: string[] = [];
  for (const [pid, lastSeen] of onlinePoniesById.entries()) {
    if (now - lastSeen <= ONLINE_TTL_MS) {
      online.push(pid);
    } else {
      onlinePoniesById.delete(pid);
    }
  }
  return online;
}

function getOnlineConnectedPonyIds(uid: string): string[] {
  const connected = connectedPoniesByUid.get(uid) || [];
  if (connected.length === 0) return [];
  const now = Date.now();
  const online: string[] = [];
  for (const pid of connected) {
    const lastSeen = onlinePoniesById.get(pid);
    if (typeof lastSeen === 'number') {
      if (now - lastSeen <= ONLINE_TTL_MS) {
        online.push(pid);
      } else {
        onlinePoniesById.delete(pid);
      }
    }
  }
  return online;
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

function applyBookmarkletCors(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host']?.toString() || req.headers.host;
  if (isAllowedBookmarkletOrigin(origin, host)) {
    res.setHeader('Access-Control-Allow-Origin', origin!);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

function queueFriendEvent(payload: TokenPayload, rawUsername: unknown, rawTargetPonyId: unknown, rawColor: unknown) {
  const username = typeof rawUsername === 'string' ? rawUsername.trim().slice(0, 128) : '';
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
  const username = typeof rawUsername === 'string' ? rawUsername.trim().slice(0, 128) : '';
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

  if (!targetPonyId && typeof rawUsername === 'string') {
    const found = cachedRegisteredPonies.find(
      (p) => p.name.trim().toLowerCase() === (rawUsername as string).trim().toLowerCase()
    );
    if (found) targetPonyId = found.id;
  }

  if (!targetPonyId || targetPonyId === sourcePonyId) {
    return { status: 'invalid', reason: 'Invalid target pony' };
  }

  const registeredTarget = cachedRegisteredPonies.find((p) => p.id === targetPonyId);
  const username =
    (typeof rawUsername === 'string' && rawUsername.trim().slice(0, 128)) ||
    registeredTarget?.name ||
    '';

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

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public registered ponies directory (+ optional token-scoped connected IDs, online IDs & theme) for bookmarklet lookup
  app.options('/api/registered-ponies', applyBookmarkletCors);
  app.get('/api/registered-ponies', applyBookmarkletCors, async (req, res) => {
    if (Date.now() - lastFirestoreFetchAt > 10_000 || cachedRegisteredPonies.length === 0) {
      await fetchPoniesFromFirestoreRest();
    }
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const verified = token ? verifySyncToken(token) : null;
    if (verified && verified.ponyId && req.query.ptLoggedIn === '1') {
      markPonyOnline(verified.ponyId);
    }
    const allOnlinePonyIds = getActiveOnlinePonyIds();
    res.json({
      ponies: cachedRegisteredPonies,
      todayStr: getTodayUtcDateStr(),
      onlinePonyIds: allOnlinePonyIds,
      ...(verified
        ? {
            connectedPonyIds: connectedPoniesByUid.get(verified.uid) || [],
            theme: themeByUid.get(verified.uid) || null,
            dailyFreeGifts: getScopedDailyGiftsForPony(
              verified.uid,
              verified.ponyId || `user_${verified.uid}`
            ),
          }
        : {}),
    });
  });

  // Authenticated client pushes updated pony list snapshot, connected pony IDs, and theme settings
  app.post('/api/sync-ponies', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const uid = await verifyFirebaseIdToken(idToken);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const bodyPonies = Array.isArray(req.body?.ponies) ? req.body.ponies : null;
    if (!bodyPonies) {
      res.status(400).json({ error: 'Invalid ponies payload' });
      return;
    }

    const sanitized: RegisteredPonySummary[] = [];
    for (const item of bodyPonies.slice(0, 1000)) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' && VALID_ID_RE.test(item.id) ? item.id : '';
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 128) : '';
      if (!id || !name) continue;
      const rawAvatar = typeof item.avatarIcon === 'string' ? item.avatarIcon : '💖';
      sanitized.push({
        id,
        name,
        species: typeof item.species === 'string' ? item.species.slice(0, 64) : '',
        element: typeof item.element === 'string' ? item.element.slice(0, 64) : '',
        avatarIcon: rawAvatar.startsWith('data:image') ? '💖' : rawAvatar.slice(0, 24),
        ownerName: typeof item.ownerName === 'string' ? item.ownerName.slice(0, 128) : '',
      });
    }
    cachedRegisteredPonies = sanitized;
    lastFirestoreFetchAt = Date.now();

    if (Array.isArray(req.body?.connectedPonyIds)) {
      const connIds = (req.body.connectedPonyIds as unknown[])
        .filter((id): id is string => typeof id === 'string' && VALID_ID_RE.test(id))
        .slice(0, 500);
      connectedPoniesByUid.set(uid, connIds);
    }

    const sourcePonyId = typeof req.body?.sourcePonyId === 'string' ? req.body.sourcePonyId.trim() : '';
    if (sourcePonyId && VALID_ID_RE.test(sourcePonyId) && (await verifyPonyOwnershipCached(uid, sourcePonyId))) {
      markPonyOnline(sourcePonyId);
    }

    if (req.body?.theme && typeof req.body.theme === 'object') {
      const t = req.body.theme as Record<string, unknown>;
      const rawOpacity = typeof t.bookmarkletBgOpacity === 'number' ? t.bookmarkletBgOpacity : 1;
      const clampedOpacity = Math.max(0.1, Math.min(1, Number.isFinite(rawOpacity) ? rawOpacity : 1));
      themeByUid.set(uid, {
        bgColor: sanitizeColor(t.bgColor, '#0c0a1d'),
        textColor: sanitizeColor(t.textColor, '#f1f5f9'),
        borderColor: sanitizeColor(t.borderColor, '#a855f7'),
        borderHoverColor: sanitizeColor(t.borderHoverColor, '#ec4899'),
        buttonColor: sanitizeColor(t.buttonColor, '#db2777'),
        buttonTextColor: sanitizeColor(t.buttonTextColor, '#ffffff'),
        bookmarkletBgOpacity: clampedOpacity,
        bookmarkletTransparentBorders: Boolean(t.bookmarkletTransparentBorders),
      });
    }

    if (req.body?.dailyFreeGifts && typeof req.body.dailyFreeGifts === 'object') {
      mergeDailyFreeGiftsForUid(uid, req.body.dailyFreeGifts as Record<string, unknown>);
    }

    savePersistentBookmarkletState();
    res.json({ ok: true, count: sanitized.length });
  });

  // Presence heartbeat from signed-in Pony Network users
  app.post('/api/pony-friends/presence', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const uid = await verifyFirebaseIdToken(idToken);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const sourcePonyId = typeof req.body?.sourcePonyId === 'string' ? req.body.sourcePonyId.trim() : '';
    if (!sourcePonyId || !VALID_ID_RE.test(sourcePonyId)) {
      res.status(400).json({ error: 'Invalid sourcePonyId' });
      return;
    }

    const isOwner = await verifyPonyOwnershipCached(uid, sourcePonyId);
    if (!isOwner) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    markPonyOnline(sourcePonyId);
    res.json({ ok: true });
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

  // Receive friend-add event from Pony Friends bookmarklet (POST JSON/text or GET image beacon)
  app.options('/api/add-friend', applyBookmarkletCors);
  app.post('/api/add-friend', applyBookmarkletCors, (req, res) => {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        res.status(400).json({ error: 'Invalid JSON body' });
        return;
      }
    }

    const token = typeof body?.token === 'string' ? body.token : '';
    let verified = verifySyncToken(token);
    if (!verified) {
      verified = { uid: 'pt_guest', ponyId: 'pt_guest', exp: Date.now() + 86400000 };
    }

    const queued = queueFriendEvent(verified, body?.username, body?.targetPonyId, body?.color);
    if (!queued) {
      res.status(400).json({ error: 'Missing username' });
      return;
    }
    res.json({ ok: true, queuedId: queued.id });
  });

  app.get('/api/add-friend', applyBookmarkletCors, (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const verified = verifySyncToken(token);
    if (verified) {
      queueFriendEvent(verified, req.query.username, req.query.targetPonyId, req.query.color);
    }
    // Return 1x1 transparent GIF so Image beacon requests never fail
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(gif);
  });

  // Receive friend-remove event from Pony Friends bookmarklet (POST JSON/text or GET image beacon)
  app.options('/api/remove-friend', applyBookmarkletCors);
  app.post('/api/remove-friend', applyBookmarkletCors, (req, res) => {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        res.status(400).json({ error: 'Invalid JSON body' });
        return;
      }
    }

    const token = typeof body?.token === 'string' ? body.token : '';
    const verified = verifySyncToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or missing sync token' });
      return;
    }

    const queued = queueRemoveFriendEvent(verified, body?.username, body?.targetPonyId);
    if (!queued) {
      res.status(400).json({ error: 'Target pony not found' });
      return;
    }
    res.json({ ok: true, queuedId: queued.id });
  });

  app.get('/api/remove-friend', applyBookmarkletCors, (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const verified = verifySyncToken(token);
    if (verified) {
      queueRemoveFriendEvent(verified, req.query.username, req.query.targetPonyId);
    }
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(gif);
  });

  // Receive daily free gift event from Pony Friends bookmarklet (POST JSON or GET image beacon)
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

    const token = typeof body?.token === 'string' ? body.token : '';
    const verified = verifySyncToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or missing sync token' });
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
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    let verified = verifySyncToken(token);
    if (!verified) {
      verified = { uid: 'pt_guest', ponyId: 'pt_guest', exp: Date.now() + 86400000 };
    }
    let targetId = typeof req.query.targetPonyId === 'string' ? req.query.targetPonyId.trim() : '';
    if (!targetId && typeof req.query.username === 'string') {
      const found = cachedRegisteredPonies.find(
        (p) => p.name.trim().toLowerCase() === (req.query.username as string).trim().toLowerCase()
      );
      if (found) targetId = found.id;
    }
    if (verified && targetId) {
      if (!cachedRegisteredPonies.some((p) => p.id === targetId)) {
        await fetchPoniesFromFirestoreRest();
      }
      if (cachedRegisteredPonies.some((p) => p.id === targetId)) {
        attemptQueueFreeGift(verified, targetId, req.query.username);
      }
    }
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(gif);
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

    const events = pendingFriendsByUid.get(uid) || [];
    const userGifts = pendingGiftsByUid.get(uid) || [];
    const guestGifts = pendingGiftsByUid.get('pt_guest') || [];
    const giftEvents = [...userGifts, ...guestGifts];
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

    const ids: string[] = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    const giftIds: string[] = Array.isArray(req.body?.giftIds)
      ? req.body.giftIds.filter((id: unknown): id is string => typeof id === 'string')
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
      const guestGifts = pendingGiftsByUid.get('pt_guest') || [];
      const remainingGuest = guestGifts.filter((ev) => !giftIdSet.has(ev.id));
      if (remainingGuest.length > 0) {
        pendingGiftsByUid.set('pt_guest', remainingGuest);
      } else {
        pendingGiftsByUid.delete('pt_guest');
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
