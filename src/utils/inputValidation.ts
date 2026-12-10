import {
  CustomStatus,
  EditableHeaders,
  LoveSplitAllocation,
  PonyNode,
  WebConnection,
} from '../types/pony';

export const FIELD_LIMITS = {
  ponyName: 80,
  shortField: 80,
  cutieMark: 120,
  cutieMarkMeaning: 200,
  backstory: 1000,
  notes: 1500,
  connectionNotes: 300,
  emoticon: 24,
  badgeTitle: 80,
  badgeText: 2000,
  badgeRowsMax: 20,
  displayName: 64,
  email: 254,
  password: 128,
  themeName: 40,
  headerTitle: 80,
  searchQuery: 100,
  colorString: 32,
  imageUrl: 2048,
  imageDataUrl: 320000,
  customDataMaxEntries: 30,
  customDataKey: 64,
  customDataValue: 500,
  loveRateMax: 1000000,
  daysOverrideMax: 36500,
  loveAmountMax: 1000000000,
  cooldownHoursMax: 8760,
  maxPoniesPerUserMax: 100,
  importMaxBytes: 2 * 1024 * 1024,
  importMaxItems: 2000,
} as const;

const SAFE_HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_RGB_RE = /^rgba?\(\s*(?:\d{1,3}\s*,\s*){2}\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Strips ASCII control characters (preserving tabs/newlines only when multiline is enabled)
 * and Unicode BiDi / zero-width spoofing characters.
 */
export function stripDangerousChars(raw: unknown, multiline: boolean = false): string {
  if (typeof raw !== 'string') return '';
  let out = raw
    // Remove C0/C1 control characters except \t (\u0009), \n (\u000A), \r (\u000D)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    // Remove BiDi overrides & invisible formatting characters
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');

  if (multiline) {
    out = out.replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  } else {
    out = out.replace(/[\r\n\t]+/g, ' ');
  }
  return out;
}

/**
 * Live input sanitizer suitable for controlled onChange handlers (does NOT trim edges while typing).
 */
export function sanitizeLiveInput(
  raw: string,
  maxLen: number,
  multiline: boolean = false
): string {
  return stripDangerousChars(raw, multiline).slice(0, maxLen);
}

/**
 * Final text sanitizer suitable for saves, submissions, and persistence.
 */
export function sanitizeText(
  raw: unknown,
  maxLen: number,
  options?: { multiline?: boolean; trim?: boolean }
): string {
  const multiline = options?.multiline ?? false;
  const trim = options?.trim ?? true;
  const cleaned = stripDangerousChars(raw, multiline);
  const sliced = cleaned.slice(0, maxLen);
  return trim ? sliced.trim() : sliced;
}

export function clampFiniteNumber(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function sanitizeId(raw: unknown, maxLen: number = 128): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen || !VALID_ID_RE.test(trimmed)) return '';
  return trimmed;
}

export function sanitizeDateString(raw: unknown, fallback?: string): string {
  const today = fallback || new Date().toISOString().split('T')[0];
  if (typeof raw !== 'string') return today;
  const trimmed = raw.trim();
  if (!DATE_RE.test(trimmed)) return today;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return today;
  return trimmed;
}

/**
 * Strictly validates image sources so only raster data URLs (PNG/JPEG/WebP/GIF) or http(s) URLs are permitted.
 * Explicitly blocks javascript:, vbscript:, data:image/svg+xml, data:text/html, and CSS/HTML breakout chars.
 */
export function sanitizeImageSrc(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = stripDangerousChars(raw, false).trim();
  if (!trimmed) return '';
  if (/[\s"'\\<>]/.test(trimmed)) return '';

  if (trimmed.toLowerCase().startsWith('data:')) {
    if (trimmed.length > FIELD_LIMITS.imageDataUrl) return '';
    return SAFE_DATA_IMAGE_RE.test(trimmed) ? trimmed : '';
  }

  if (trimmed.length > FIELD_LIMITS.imageUrl) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function isSafeImageSrc(raw: unknown): boolean {
  return sanitizeImageSrc(raw) !== '';
}

/**
 * Validates that an HTTP(S) URL is safe (used for user-entered external image URLs).
 */
export function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = stripDangerousChars(raw, false).trim();
  if (!trimmed || trimmed.length > FIELD_LIMITS.imageUrl) return '';
  if (/[\s"'\\<>]/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Converts a stored image URL/data URL into a CSS `url("...")` value only if safe and free of breakout characters.
 */
export function toSafeCssUrl(raw: unknown): string | undefined {
  const safe = sanitizeImageSrc(raw);
  if (!safe) return undefined;
  if (/["'\\()\n\r<>]/.test(safe)) return undefined;
  return `url("${safe}")`;
}

export function isValidCssColor(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > FIELD_LIMITS.colorString) return false;
  if (trimmed === 'transparent') return true;
  if (SAFE_HEX_RE.test(trimmed)) return true;
  if (SAFE_RGB_RE.test(trimmed)) {
    const nums = trimmed.match(/[\d.]+/g);
    if (!nums || (nums.length !== 3 && nums.length !== 4)) return false;
    const r = Number(nums[0]);
    const g = Number(nums[1]);
    const b = Number(nums[2]);
    if (r > 255 || g > 255 || b > 255) return false;
    if (nums.length === 4 && (Number(nums[3]) < 0 || Number(nums[3]) > 1)) return false;
    return true;
  }
  return false;
}

export function sanitizeCssColor(raw: unknown, fallback: string): string {
  if (isValidCssColor(raw)) {
    return (raw as string).trim();
  }
  return fallback;
}

export function sanitizeAvatarIcon(raw: unknown, fallback: string = '💖'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:') || lower.startsWith('http:') || lower.startsWith('https:') || lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    const safeUrl = sanitizeImageSrc(trimmed);
    return safeUrl || fallback;
  }
  const safeEmoticon = sanitizeText(trimmed, FIELD_LIMITS.emoticon, { multiline: false, trim: true });
  return safeEmoticon || fallback;
}

export function sanitizeCustomData(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = Object.create(null);
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= FIELD_LIMITS.customDataMaxEntries) break;
    if (UNSAFE_KEYS.has(k)) continue;
    const cleanKey = sanitizeText(k, FIELD_LIMITS.customDataKey, { trim: true });
    if (!cleanKey || UNSAFE_KEYS.has(cleanKey)) continue;
    // Allow slightly longer values only for equipped/stored system keys, still bounded
    const maxValLen = cleanKey === 'equippedBorder' ? 128 : FIELD_LIMITS.customDataValue;
    const cleanVal = sanitizeText(String(v ?? ''), maxValLen, { trim: true });
    result[cleanKey] = cleanVal;
    count++;
  }
  return { ...result };
}

export function sanitizeLoveSplits(raw: unknown): LoveSplitAllocation[] {
  if (!Array.isArray(raw)) return [];
  const splits: LoveSplitAllocation[] = [];
  for (const item of raw) {
    if (splits.length >= 100) break;
    if (!item || typeof item !== 'object') continue;
    const recipientId = sanitizeId((item as LoveSplitAllocation).recipientId);
    if (!recipientId) continue;
    const amount = clampFiniteNumber((item as LoveSplitAllocation).amount, 0, FIELD_LIMITS.loveRateMax, 0);
    splits.push({ recipientId, amount });
  }
  return splits;
}

export function sanitizePonyPayload(
  pony: PonyNode,
  fallbackName: string = 'Pony',
  options?: { trim?: boolean }
): PonyNode {
  const shouldTrim = options?.trim ?? true;
  const rawCleanName = sanitizeText(pony.name, FIELD_LIMITS.ponyName, { trim: shouldTrim });
  const cleanName = shouldTrim
    ? (rawCleanName || sanitizeText(fallbackName, FIELD_LIMITS.ponyName, { trim: true }) || 'Pony')
    : rawCleanName;

  const cleanTags = Array.isArray(pony.tags)
    ? pony.tags
        .map((t) => sanitizeText(t, 40, { trim: true }))
        .filter(Boolean)
        .slice(0, 20)
    : undefined;

  const cleanPurchasedBadges = Array.isArray(pony.purchasedBadges)
    ? Array.from(
        new Set(
          pony.purchasedBadges
            .map((b) => sanitizeText(b, 128, { trim: true }))
            .filter(Boolean)
        )
      ).slice(0, 100)
    : undefined;

  const cleanAcceptedBadges = Array.isArray(pony.acceptedBadges)
    ? Array.from(
        new Set(
          pony.acceptedBadges
            .map((b) => sanitizeId(b) || sanitizeText(b, 128, { trim: true }))
            .filter(Boolean)
        )
      ).slice(0, 100)
    : undefined;

  const cleanAllowedViewers = Array.isArray(pony.allowedViewerPonyIds)
    ? Array.from(
        new Set(
          pony.allowedViewerPonyIds
            .map((id) => sanitizeId(id))
            .filter(Boolean)
        )
      ).slice(0, 200)
    : undefined;

  const sanitized: PonyNode = {
    ...pony,
    id: sanitizeId(pony.id) || pony.id,
    name: cleanName,
    species: sanitizeText(pony.species, FIELD_LIMITS.shortField, { trim: shouldTrim }),
    element: sanitizeText(pony.element, FIELD_LIMITS.shortField, { trim: shouldTrim }),
    location: sanitizeText(pony.location, FIELD_LIMITS.shortField, { trim: shouldTrim }),
    color: sanitizeCssColor(pony.color, '#ec4899'),
    accentColor: pony.accentColor ? sanitizeCssColor(pony.accentColor, '#f472b6') : undefined,
    avatarIcon: shouldTrim
      ? sanitizeAvatarIcon(pony.avatarIcon, '💖')
      : (typeof pony.avatarIcon === 'string' &&
          (pony.avatarIcon.trim().toLowerCase().startsWith('data:') ||
           pony.avatarIcon.trim().toLowerCase().startsWith('http:') ||
           pony.avatarIcon.trim().toLowerCase().startsWith('https:') ||
           pony.avatarIcon.trim().toLowerCase().startsWith('javascript:') ||
           pony.avatarIcon.trim().toLowerCase().startsWith('vbscript:'))
          ? sanitizeImageSrc(pony.avatarIcon) || '💖'
          : sanitizeLiveInput(String(pony.avatarIcon ?? ''), FIELD_LIMITS.emoticon, false)),
    notes: sanitizeText(pony.notes, FIELD_LIMITS.notes, { multiline: true, trim: shouldTrim }),
    x: clampFiniteNumber(pony.x, -100000, 100000, 450),
    y: clampFiniteNumber(pony.y, -100000, 100000, 300),
    loveRatePerDay: clampFiniteNumber(pony.loveRatePerDay, 0, FIELD_LIMITS.loveRateMax, 1000),
    startDate: sanitizeDateString(pony.startDate),
    customDaysOverride:
      pony.customDaysOverride === null || pony.customDaysOverride === undefined
        ? null
        : clampFiniteNumber(pony.customDaysOverride, 0, FIELD_LIMITS.daysOverrideMax, 0),
    status: sanitizeId(pony.status) || sanitizeText(pony.status, 64, { trim: true }) || 'active',
    ownerName: pony.ownerName !== undefined ? sanitizeText(pony.ownerName, FIELD_LIMITS.displayName, { trim: true }) : undefined,
    favoriteTreat: pony.favoriteTreat !== undefined ? sanitizeText(pony.favoriteTreat, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    hobby: pony.hobby !== undefined ? sanitizeText(pony.hobby, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    personality: pony.personality !== undefined ? sanitizeText(pony.personality, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    magicalAffinity: pony.magicalAffinity !== undefined ? sanitizeText(pony.magicalAffinity, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    friendshipLevel: pony.friendshipLevel !== undefined ? sanitizeText(pony.friendshipLevel, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    cutieMark: pony.cutieMark !== undefined ? sanitizeText(pony.cutieMark, FIELD_LIMITS.cutieMark, { trim: true }) : undefined,
    cutieMarkMeaning: pony.cutieMarkMeaning !== undefined ? sanitizeText(pony.cutieMarkMeaning, FIELD_LIMITS.cutieMarkMeaning, { trim: true }) : undefined,
    residence: pony.residence !== undefined ? sanitizeText(pony.residence, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    backstory: pony.backstory !== undefined ? sanitizeText(pony.backstory, FIELD_LIMITS.backstory, { multiline: true, trim: true }) : undefined,

    // Secret fields
    secretSpecies: pony.secretSpecies !== undefined ? sanitizeText(pony.secretSpecies, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    secretElement: pony.secretElement !== undefined ? sanitizeText(pony.secretElement, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    secretLocation: pony.secretLocation !== undefined ? sanitizeText(pony.secretLocation, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    secretFavoriteTreat: pony.secretFavoriteTreat !== undefined ? sanitizeText(pony.secretFavoriteTreat, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    secretHobby: pony.secretHobby !== undefined ? sanitizeText(pony.secretHobby, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    secretPersonality: pony.secretPersonality !== undefined ? sanitizeText(pony.secretPersonality, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    secretMagicalAffinity: pony.secretMagicalAffinity !== undefined ? sanitizeText(pony.secretMagicalAffinity, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    secretFriendshipLevel: pony.secretFriendshipLevel !== undefined ? sanitizeText(pony.secretFriendshipLevel, FIELD_LIMITS.shortField, { trim: true }) : undefined,
    secretCutieMark: pony.secretCutieMark !== undefined ? sanitizeText(pony.secretCutieMark, FIELD_LIMITS.cutieMark, { trim: true }) : undefined,
    secretBackstory: pony.secretBackstory !== undefined ? sanitizeText(pony.secretBackstory, FIELD_LIMITS.backstory, { multiline: true, trim: true }) : undefined,
    secretNotes: pony.secretNotes !== undefined ? sanitizeText(pony.secretNotes, FIELD_LIMITS.notes, { multiline: true, trim: true }) : undefined,

    // Custom theme overrides on profile
    profileTextColor: pony.profileTextColor ? (isValidCssColor(pony.profileTextColor) ? pony.profileTextColor.trim() : '') : pony.profileTextColor,
    profileBorderColor: pony.profileBorderColor ? (isValidCssColor(pony.profileBorderColor) ? pony.profileBorderColor.trim() : '') : pony.profileBorderColor,
    profileBgImage: pony.profileBgImage ? sanitizeImageSrc(pony.profileBgImage) : '',

    // Numeric balances clamped safely
    totalOverallLove: pony.totalOverallLove !== undefined ? clampFiniteNumber(pony.totalOverallLove, 0, FIELD_LIMITS.loveAmountMax, 0) : undefined,
    currentLoveTotal: pony.currentLoveTotal !== undefined ? clampFiniteNumber(pony.currentLoveTotal, 0, FIELD_LIMITS.loveAmountMax, 0) : undefined,
    totalLoveSpent: pony.totalLoveSpent !== undefined ? clampFiniteNumber(pony.totalLoveSpent, 0, FIELD_LIMITS.loveAmountMax, 0) : undefined,
    totalLoveGiven: pony.totalLoveGiven !== undefined ? clampFiniteNumber(pony.totalLoveGiven, 0, FIELD_LIMITS.loveAmountMax, 0) : undefined,
    payoutPercentage: pony.payoutPercentage !== undefined ? clampFiniteNumber(pony.payoutPercentage, 0, 100, 0) : undefined,
    treatsReceived: pony.treatsReceived !== undefined ? clampFiniteNumber(pony.treatsReceived, 0, FIELD_LIMITS.loveAmountMax, 0) : undefined,
    resonanceMultiplier: pony.resonanceMultiplier !== undefined ? clampFiniteNumber(pony.resonanceMultiplier, 0, 100, 1) : undefined,

    customData: pony.customData !== undefined ? sanitizeCustomData(pony.customData) : {},
    ...(cleanTags !== undefined ? { tags: cleanTags } : {}),
    ...(cleanPurchasedBadges !== undefined ? { purchasedBadges: cleanPurchasedBadges } : {}),
    ...(cleanAcceptedBadges !== undefined ? { acceptedBadges: cleanAcceptedBadges } : {}),
    ...(cleanAllowedViewers !== undefined ? { allowedViewerPonyIds: cleanAllowedViewers } : {}),
    ...(pony.loveSplits !== undefined ? { loveSplits: sanitizeLoveSplits(pony.loveSplits) } : {}),
  };

  return sanitized;
}

export function sanitizeStatusPayload(status: CustomStatus): CustomStatus {
  const cleanIcon = status.badgeIcon
    ? (status.badgeIcon.trim().toLowerCase().startsWith('data:') || status.badgeIcon.trim().toLowerCase().startsWith('http')
        ? sanitizeImageSrc(status.badgeIcon) || '⭐'
        : sanitizeText(status.badgeIcon, FIELD_LIMITS.emoticon, { trim: true }) || '⭐')
    : undefined;

  const cleanRows = Array.isArray(status.badgeRows)
    ? status.badgeRows.slice(0, FIELD_LIMITS.badgeRowsMax).map((row) => {
        const cleanBlock = (block: { id: string; type: 'text' | 'image'; content: string }) => {
          const isImg = block?.type === 'image';
          return {
            id: sanitizeId(block?.id) || `blk-${Date.now()}`,
            type: (isImg ? 'image' : 'text') as 'text' | 'image',
            content: isImg
              ? sanitizeImageSrc(block?.content)
              : sanitizeText(block?.content, FIELD_LIMITS.badgeText, { multiline: true, trim: false }),
          };
        };
        return {
          left: cleanBlock(row.left),
          right: cleanBlock(row.right),
        };
      })
    : undefined;

  return {
    ...status,
    id: sanitizeId(status.id) || status.id,
    name: sanitizeText(status.name, FIELD_LIMITS.shortField, { trim: true }) || 'Status',
    multiplier: clampFiniteNumber(status.multiplier, 0, 100, 1),
    color: sanitizeCssColor(status.color, '#3b82f6'),
    price: status.price !== undefined ? clampFiniteNumber(status.price, 0, FIELD_LIMITS.loveAmountMax, 0) : 0,
    ...(cleanIcon !== undefined ? { badgeIcon: cleanIcon } : {}),
    ...(status.badgeTitle !== undefined ? { badgeTitle: sanitizeText(status.badgeTitle, FIELD_LIMITS.badgeTitle, { trim: true }) } : {}),
    ...(status.specialPageContent !== undefined ? { specialPageContent: sanitizeText(status.specialPageContent, FIELD_LIMITS.badgeText, { multiline: true, trim: true }) } : {}),
    ...(cleanRows !== undefined ? { badgeRows: cleanRows } : {}),
  };
}

export function sanitizeConnectionPayload(conn: WebConnection): WebConnection {
  return {
    ...conn,
    id: sanitizeId(conn.id) || conn.id,
    source: sanitizeId(conn.source) || conn.source,
    target: sanitizeId(conn.target) || conn.target,
    strength: clampFiniteNumber(conn.strength, 1, 5, 3),
    ...(conn.notes !== undefined ? { notes: sanitizeText(conn.notes, FIELD_LIMITS.connectionNotes, { multiline: true, trim: true }) } : {}),
    ...(conn.startDate !== undefined ? { startDate: sanitizeDateString(conn.startDate) } : {}),
    ...(conn.customDaysOverride !== undefined
      ? {
          customDaysOverride:
            conn.customDaysOverride === null
              ? null
              : clampFiniteNumber(conn.customDaysOverride, 0, FIELD_LIMITS.daysOverrideMax, 0),
        }
      : {}),
  };
}

export function sanitizeHeadersPayload(headers: EditableHeaders): EditableHeaders {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (UNSAFE_KEYS.has(k)) continue;
    clean[k] = sanitizeText(v ?? '', FIELD_LIMITS.headerTitle, { trim: false });
  }
  return clean as unknown as EditableHeaders;
}
