import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import {
  collection,
  getDoc,
  getDocFromServer,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  setDoc,
  limit,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { SpeciesOption, ElementOption, LocationOption } from '../types/pony';
import { useAuth } from './AuthContext';
import { stripUndefined, sanitizeFirestoreId } from '../utils/firestoreHelpers';
import {
  FIELD_LIMITS,
  clampFiniteNumber,
  isValidCssColor,
  sanitizeAvatarIcon,
  sanitizeCssColor,
  sanitizeImageSrc,
  sanitizeText,
} from '../utils/inputValidation';

export interface ThemeSettings {
  networkBgImage: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
  borderHoverColor: string;
  buttonColor: string;
  buttonTextColor: string;
  transparentMapBorder: boolean;
  transparentAllBorders: boolean;
  graphCumulativeColor: string;
  graphDailyColor: string;
  graphMagicalColor: string;
  graphGridColor: string;
  connectionLineColor?: string;
  loveChannelColor?: string;
  friendshipColor?: string;
  sisterhoodColor?: string;
  magicalResonanceColor?: string;
  hiveNexusColor?: string;
  brotherhoodColor?: string;
  customConnectionColor?: string;
  borderEffectColor?: string;
  rainbowGlowColor?: string;
  bookmarkletBgOpacity?: number;
  bookmarkletTransparentBorders?: boolean;
}

export const DEFAULT_THEME: ThemeSettings = {
  networkBgImage: '',
  bgColor: '#030712',
  textColor: '#f9fafb',
  borderColor: '#06b6d4',
  borderHoverColor: '#38bdf8',
  buttonColor: '#3b82f6',
  buttonTextColor: '#ffffff',
  transparentMapBorder: false,
  transparentAllBorders: false,
  graphCumulativeColor: '#06b6d4',
  graphDailyColor: '#3b82f6',
  graphMagicalColor: '#818cf8',
  graphGridColor: 'rgba(6,182,212,0.12)',
  connectionLineColor: '#06b6d4',
  loveChannelColor: '#ec4899',
  friendshipColor: '#06b6d4',
  sisterhoodColor: '#facc15',
  magicalResonanceColor: '#818cf8',
  hiveNexusColor: '#10b981',
  brotherhoodColor: '#475569',
  customConnectionColor: '#3b82f6',
  borderEffectColor: '#06b6d4',
  rainbowGlowColor: '#06b6d4',
  bookmarkletBgOpacity: 1,
  bookmarkletTransparentBorders: false,
};

export interface SavedTheme {
  id: string;
  name: string;
  theme: ThemeSettings;
}

export interface AdminAppSettings {
  allowAvatarImageUpload: boolean;
  allowMyPoniesSort: boolean;
  profileUpdateCooldownHours: number;
  allowUserAddPony: boolean;
  maxPoniesPerUser: number;
  allowExchangeStore: boolean;
  allowMainPonySelection: boolean;
  allowLivePulseUpdates: boolean;
  allowLiveFlowAnimations: boolean;
  allowAutoDailyAccrual: boolean;
  allowProfileBorders: boolean;
  websiteBgImage: string;
  perkPrices: Record<string, number>;
}

export const DEFAULT_ADMIN_SETTINGS: AdminAppSettings = {
  allowAvatarImageUpload: true,
  allowMyPoniesSort: false,
  profileUpdateCooldownHours: 24,
  allowUserAddPony: false,
  maxPoniesPerUser: 1,
  allowExchangeStore: false,
  allowMainPonySelection: false,
  allowLivePulseUpdates: false,
  allowLiveFlowAnimations: true,
  allowAutoDailyAccrual: true,
  allowProfileBorders: true,
  websiteBgImage: '',
  perkPrices: {
    bgColor: 500,
    textColor: 500,
    borderColor: 500,
    borderHoverColor: 500,
    buttonColor: 500,
    bgImage: 1000,
    graphColors: 750,
    connectionLineColors: 750,
    savedThemes: 1000,
  },
};

export interface StoreBorderCatalogItem {
  id: string;
  name: string;
  price: number;
  icon: string;
  borderColor?: string;
  glowColor?: string;
  description?: string;
}

export const DEFAULT_STORE_BORDERS: StoreBorderCatalogItem[] = [
  { id: 'pulsing', name: 'Pulsing', price: 500, icon: '✨', borderColor: '#ec4899', glowColor: '#ec4899', description: 'Soft pulsing border highlight' },
  { id: 'double', name: 'Double', price: 750, icon: '🔳', borderColor: '#a855f7', glowColor: '#c084fc', description: 'Layered double-frame border' },
  { id: 'dashed', name: 'Dashed', price: 1000, icon: '⚡', borderColor: '#38bdf8', glowColor: '#06b6d4', description: 'Crisp dashed energy border' },
  { id: 'thick', name: 'Thick', price: 1250, icon: '🖼️', borderColor: '#f43f5e', glowColor: '#fb7185', description: 'Bold framed border' },
  { id: 'dotted', name: 'Dotted', price: 1500, icon: '📍', borderColor: '#eab308', glowColor: '#fbbf24', description: 'Sparkling dotted rim' },
  { id: 'neon', name: 'Neon', price: 2000, icon: '🌈', borderColor: '#06b6d4', glowColor: '#ec4899', description: 'High-contrast neon glow border' },
  { id: 'rainbow-glow', name: 'Rainbow Glow', price: 2500, icon: '🌟', borderColor: '#ec4899', glowColor: '#f43f5e', description: 'Vibrant pulsing rainbow halo border' },
  { id: 'golden-sparkle', name: 'Golden Sparkle', price: 2500, icon: '💫', borderColor: '#fbbf24', glowColor: '#f59e0b', description: 'Radiant sparkling gold border' },
  { id: 'neon-cyan', name: 'Neon Cyan', price: 2500, icon: '🌀', borderColor: '#06b6d4', glowColor: '#38bdf8', description: 'Electric neon cyan glow border' },
  { id: 'crystal-violet', name: 'Crystal Violet', price: 2500, icon: '🔮', borderColor: '#c084fc', glowColor: '#a855f7', description: 'Prismatic crystal purple border' },
];

interface SettingsContextType {
  speciesOptions: SpeciesOption[];
  elementOptions: ElementOption[];
  locationOptions: LocationOption[];
  addSpecies: (name: string) => Promise<void>;
  addElement: (name: string) => Promise<void>;
  addLocation: (name: string, code?: string) => Promise<void>;
  removeSpecies: (id: string) => Promise<void>;
  removeElement: (id: string) => Promise<void>;
  removeLocation: (id: string) => Promise<void>;
  loading: boolean;
  theme: ThemeSettings;
  updateTheme: (newTheme: Partial<ThemeSettings>) => void;
  resetTheme: () => void;
  savedThemes: SavedTheme[];
  saveCurrentTheme: (name: string) => void;
  deleteSavedTheme: (id: string) => void;
  applySavedTheme: (savedTheme: ThemeSettings) => void;
  adminSettings: AdminAppSettings;
  updateAdminSettings: (partial: Partial<AdminAppSettings>) => Promise<void>;
  storeBorders: StoreBorderCatalogItem[];
  addStoreBorder: (item: StoreBorderCatalogItem) => Promise<void>;
  updateStoreBorder: (id: string, partial: Partial<StoreBorderCatalogItem>) => Promise<void>;
  deleteStoreBorder: (id: string) => Promise<void>;
  unlockedBorders: string[];
  unlockedPerks: string[];
  unlockedBadges: string[];
  userSettingsLoaded: boolean;
  unlockStoreItems: (items: {
    borders?: string[];
    perks?: string[];
    badges?: string[];
    badgeProofPonyId?: string;
  }) => Promise<boolean>;
  dailyFreeGifts: Record<string, string>;
  recordDailyFreeGift: (viewerPonyId: string, targetPonyId: string, dateStr: string) => void;
  onboardingCompleted: boolean;
  markOnboardingCompleted: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const DEFAULT_SPECIES = ['Pegasus', 'Unicorn', 'Earth Pony', 'Alicorn', 'Changeling'];
const DEFAULT_ELEMENTS = ['Generosity', 'Kindness', 'Loyalty', 'Laughter', 'Honesty', 'Magic'];
const DEFAULT_COUNTRIES = [
  { name: 'United States', code: 'US' },
  { name: 'United Kingdom', code: 'GB' },
  { name: 'Canada', code: 'CA' },
  { name: 'Australia', code: 'AU' },
  { name: 'Germany', code: 'DE' },
  { name: 'France', code: 'FR' },
  { name: 'Japan', code: 'JP' },
  { name: 'Italy', code: 'IT' },
  { name: 'Brazil', code: 'BR' },
  { name: 'South Korea', code: 'KR' },
];

const STORAGE_KEY_ADMIN_SETTINGS = 'pony_network_admin_settings_v1';
const STORAGE_KEY_TAXONOMIES = 'pony_network_taxonomies_cache_v1';
const STORAGE_KEY_DEFAULTS_SEEDED = 'pony_network_defaults_seeded_v1';
const STORAGE_KEY_BORDERS_CACHE = 'store_custom_borders_v1';
const STORAGE_KEY_BORDERS_SEEDED = 'pony_network_borders_seeded_v1';

interface CachedTaxonomies {
  speciesOptions: SpeciesOption[];
  elementOptions: ElementOption[];
  locationOptions: LocationOption[];
  cachedAt: number;
}

function readCachedTaxonomies(): CachedTaxonomies | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TAXONOMIES);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedTaxonomies;
    if (
      Array.isArray(parsed?.speciesOptions) &&
      Array.isArray(parsed?.elementOptions) &&
      Array.isArray(parsed?.locationOptions)
    ) {
      return parsed;
    }
  } catch {}
  return null;
}

function writeCachedTaxonomies(
  speciesOptions: SpeciesOption[],
  elementOptions: ElementOption[],
  locationOptions: LocationOption[]
) {
  try {
    localStorage.setItem(
      STORAGE_KEY_TAXONOMIES,
      JSON.stringify({
        speciesOptions,
        elementOptions,
        locationOptions,
        cachedAt: Date.now(),
      })
    );
  } catch {}
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {}
  return fallback;
}

function sanitizeThemeSettings(
  partial: Partial<ThemeSettings> | undefined,
  base: ThemeSettings = DEFAULT_THEME
): ThemeSettings {
  const merged: ThemeSettings = { ...base, ...(partial || {}) };
  const optColor = (val: unknown, fallback?: string): string | undefined => {
    if (typeof val !== 'string' || !val.trim()) return fallback;
    return isValidCssColor(val) ? val.trim() : fallback;
  };
  return {
    ...merged,
    networkBgImage: sanitizeImageSrc(merged.networkBgImage),
    bgColor: sanitizeCssColor(merged.bgColor, base.bgColor),
    textColor: sanitizeCssColor(merged.textColor, base.textColor),
    borderColor: sanitizeCssColor(merged.borderColor, base.borderColor),
    borderHoverColor: sanitizeCssColor(merged.borderHoverColor, base.borderHoverColor),
    buttonColor: sanitizeCssColor(merged.buttonColor, base.buttonColor),
    buttonTextColor: sanitizeCssColor(merged.buttonTextColor, base.buttonTextColor),
    transparentMapBorder: Boolean(merged.transparentMapBorder),
    transparentAllBorders: Boolean(merged.transparentAllBorders),
    graphCumulativeColor: sanitizeCssColor(merged.graphCumulativeColor, base.graphCumulativeColor),
    graphDailyColor: sanitizeCssColor(merged.graphDailyColor, base.graphDailyColor),
    graphMagicalColor: sanitizeCssColor(merged.graphMagicalColor, base.graphMagicalColor),
    graphGridColor: sanitizeCssColor(merged.graphGridColor, base.graphGridColor),
    connectionLineColor: optColor(merged.connectionLineColor, base.connectionLineColor),
    loveChannelColor: optColor(merged.loveChannelColor, base.loveChannelColor),
    friendshipColor: optColor(merged.friendshipColor, base.friendshipColor),
    sisterhoodColor: optColor(merged.sisterhoodColor, base.sisterhoodColor),
    magicalResonanceColor: optColor(merged.magicalResonanceColor, base.magicalResonanceColor),
    hiveNexusColor: optColor(merged.hiveNexusColor, base.hiveNexusColor),
    brotherhoodColor: optColor(merged.brotherhoodColor, base.brotherhoodColor),
    customConnectionColor: optColor(merged.customConnectionColor, base.customConnectionColor),
    borderEffectColor: optColor(merged.borderEffectColor, base.borderEffectColor),
    rainbowGlowColor: optColor(merged.rainbowGlowColor, base.rainbowGlowColor),
    bookmarkletBgOpacity: clampFiniteNumber(merged.bookmarkletBgOpacity, 0.1, 1, 1),
    bookmarkletTransparentBorders: Boolean(merged.bookmarkletTransparentBorders),
  };
}

function sanitizeAdminSettings(
  partial: Partial<AdminAppSettings> | undefined,
  base: AdminAppSettings = DEFAULT_ADMIN_SETTINGS
): AdminAppSettings {
  const merged = { ...base, ...(partial || {}) };
  const nextPrices: Record<string, number> = { ...DEFAULT_ADMIN_SETTINGS.perkPrices };
  if (merged.perkPrices && typeof merged.perkPrices === 'object') {
    for (const [k, v] of Object.entries(merged.perkPrices)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const cleanKey = sanitizeText(k, 40, { trim: true });
      if (!cleanKey) continue;
      nextPrices[cleanKey] = clampFiniteNumber(v, 0, FIELD_LIMITS.loveAmountMax, nextPrices[cleanKey] ?? 500);
    }
  }
  return {
    ...merged,
    profileUpdateCooldownHours: clampFiniteNumber(merged.profileUpdateCooldownHours, 0, FIELD_LIMITS.cooldownHoursMax, 24),
    maxPoniesPerUser: clampFiniteNumber(merged.maxPoniesPerUser, 1, FIELD_LIMITS.maxPoniesPerUserMax, 1),
    websiteBgImage: sanitizeImageSrc(merged.websiteBgImage),
    perkPrices: nextPrices,
  };
}

function sanitizeStoreBorder(item: StoreBorderCatalogItem): StoreBorderCatalogItem {
  const safeId = sanitizeFirestoreId(item.id, 'border');
  return {
    ...item,
    id: safeId,
    name: sanitizeText(item.name, FIELD_LIMITS.shortField, { trim: true }) || 'Border',
    price: clampFiniteNumber(item.price, 0, FIELD_LIMITS.loveAmountMax, 500),
    icon: sanitizeAvatarIcon(item.icon, '✨'),
    ...(item.borderColor ? { borderColor: sanitizeCssColor(item.borderColor, '#ec4899') } : {}),
    ...(item.glowColor ? { glowColor: sanitizeCssColor(item.glowColor, '#ec4899') } : {}),
    ...(item.description !== undefined ? { description: sanitizeText(item.description, 200, { trim: true }) } : {}),
  };
}

function parsePopupBookmarkletThemeFromLocation(): Partial<ThemeSettings> | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const popupVal = params.get('popup')?.trim().toLowerCase();
    if (popupVal !== '1' && popupVal !== 'true') return null;

    let rawPt = '';
    const hash = window.location.hash || '';
    const hashMatch = hash.match(/(?:^|[#&])pt=([^&]+)/);
    if (hashMatch && hashMatch[1]) {
      rawPt = decodeURIComponent(hashMatch[1]);
    } else if (params.get('pt')) {
      rawPt = params.get('pt') || '';
    }
    if (!rawPt) return null;

    const b64 = rawPt.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const jsonStr = decodeURIComponent(escape(atob(b64 + pad)));
    const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    const isSafeColor = (v: unknown): v is string =>
      typeof v === 'string' &&
      /^(?:#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s]{3,40}\)|transparent)$/i.test(v.trim());

    const override: Partial<ThemeSettings> = {};
    if (isSafeColor(parsed.bgColor)) override.bgColor = parsed.bgColor.trim();
    if (isSafeColor(parsed.textColor)) override.textColor = parsed.textColor.trim();
    if (isSafeColor(parsed.borderColor)) override.borderColor = parsed.borderColor.trim();
    if (isSafeColor(parsed.borderHoverColor)) override.borderHoverColor = parsed.borderHoverColor.trim();
    if (isSafeColor(parsed.buttonColor)) override.buttonColor = parsed.buttonColor.trim();
    if (isSafeColor(parsed.buttonTextColor)) override.buttonTextColor = parsed.buttonTextColor.trim();
    if (typeof parsed.bookmarkletBgOpacity === 'number' && Number.isFinite(parsed.bookmarkletBgOpacity)) {
      override.bookmarkletBgOpacity = Math.max(0.1, Math.min(1, parsed.bookmarkletBgOpacity));
    }
    if (typeof parsed.bookmarkletTransparentBorders === 'boolean') {
      override.bookmarkletTransparentBorders = parsed.bookmarkletTransparentBorders;
      override.transparentAllBorders = parsed.bookmarkletTransparentBorders;
    }
    return Object.keys(override).length > 0 ? override : null;
  } catch {
    return null;
  }
}

interface UserSettingsDoc {
  uid: string;
  theme?: ThemeSettings;
  savedThemes?: SavedTheme[];
  unlockedBorders?: string[];
  unlockedPerks?: string[];
  unlockedBadges?: string[];
  badgeProofPonyId?: string;
  dailyFreeGifts?: Record<string, string>;
  onboardingCompleted?: boolean;
  updatedAt?: string;
}

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialTaxonomies = readCachedTaxonomies();
  const [speciesOptions, setSpeciesOptions] = useState<SpeciesOption[]>(
    () => initialTaxonomies?.speciesOptions || []
  );
  const [elementOptions, setElementOptions] = useState<ElementOption[]>(
    () => initialTaxonomies?.elementOptions || []
  );
  const [locationOptions, setLocationOptions] = useState<LocationOption[]>(
    () => initialTaxonomies?.locationOptions || []
  );
  const [loading, setLoading] = useState(() => !initialTaxonomies);
  const { user, loading: authLoading, isAdmin } = useAuth();

  const [adminSettings, setAdminSettings] = useState<AdminAppSettings>(() =>
    sanitizeAdminSettings(readLocalJson<Partial<AdminAppSettings>>(STORAGE_KEY_ADMIN_SETTINGS, {}))
  );

  const [storeBorders, setStoreBorders] = useState<StoreBorderCatalogItem[]>(() => {
    const cached = readLocalJson<{ items: StoreBorderCatalogItem[]; cachedAt?: number } | StoreBorderCatalogItem[]>(
      STORAGE_KEY_BORDERS_CACHE,
      DEFAULT_STORE_BORDERS
    );
    if (Array.isArray(cached) && cached.length > 0) return cached.map(sanitizeStoreBorder);
    if (!Array.isArray(cached) && Array.isArray(cached?.items) && cached.items.length > 0) {
      return cached.items.map(sanitizeStoreBorder);
    }
    return DEFAULT_STORE_BORDERS;
  });

  const [popupBookmarkletTheme] = useState<Partial<ThemeSettings> | null>(() =>
    parsePopupBookmarkletThemeFromLocation()
  );

  const [theme, setTheme] = useState<ThemeSettings>(() =>
    sanitizeThemeSettings(readLocalJson<Partial<ThemeSettings>>('pony_network_custom_theme_v1', {}))
  );

  const effectiveTheme: ThemeSettings = popupBookmarkletTheme
    ? sanitizeThemeSettings(popupBookmarkletTheme, theme)
    : theme;

  const [savedThemes, setSavedThemes] = useState<SavedTheme[]>(() => {
    const raw = readLocalJson<SavedTheme[]>('pony_network_saved_themes_v1', []);
    return Array.isArray(raw)
      ? raw.slice(0, 25).map((st) => ({
          id: sanitizeFirestoreId(st?.id || 'theme', 'theme'),
          name: sanitizeText(st?.name, FIELD_LIMITS.themeName, { trim: true }) || 'Saved Theme',
          theme: sanitizeThemeSettings(st?.theme),
        }))
      : [];
  });

  const [unlockedBorders, setUnlockedBorders] = useState<string[]>(() =>
    readLocalJson<string[]>('unlocked_borders', [])
  );
  const [unlockedPerks, setUnlockedPerks] = useState<string[]>(() =>
    readLocalJson<string[]>('unlocked_perks', [])
  );
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>(() =>
    readLocalJson<string[]>('unlocked_badges', [])
  );
  const [dailyFreeGifts, setDailyFreeGifts] = useState<Record<string, string>>(() =>
    readLocalJson<Record<string, string>>('pony_free_gifts_map_v1', {})
  );
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pony_network_onboarding_completed') === 'true';
    } catch {
      return false;
    }
  });

  const [userSettingsLoaded, setUserSettingsLoaded] = useState<boolean>(false);
  const unlockedBordersRef = useRef<string[]>(unlockedBorders);
  unlockedBordersRef.current = unlockedBorders;
  const unlockedPerksRef = useRef<string[]>(unlockedPerks);
  unlockedPerksRef.current = unlockedPerks;
  const unlockedBadgesRef = useRef<string[]>(unlockedBadges);
  unlockedBadgesRef.current = unlockedBadges;

  // Debounced & deduplicated sync helper for /userSettings/{uid}
  const userSettingsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingUserSettingsRef = useRef<Partial<UserSettingsDoc> | null>(null);
  const lastUserSettingsHashRef = useRef<string>('');

  const flushUserSettings = useCallback(
    async (uidOverride?: string): Promise<boolean> => {
      const targetUid = uidOverride || user?.uid;
      const pending = pendingUserSettingsRef.current;
      pendingUserSettingsRef.current = null;
      if (userSettingsTimerRef.current) {
        clearTimeout(userSettingsTimerRef.current);
        userSettingsTimerRef.current = null;
      }
      if (!targetUid || !pending || !auth.currentUser || auth.currentUser.uid !== targetUid) return false;

      const cleanPayload = stripUndefined({
        uid: targetUid,
        ...pending,
      });
      let hash = '';
      try {
        hash = JSON.stringify(cleanPayload);
        if (hash === lastUserSettingsHashRef.current) return true;
      } catch {}

      try {
        await setDoc(
          doc(db, 'userSettings', targetUid),
          {
            ...cleanPayload,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        if (hash) lastUserSettingsHashRef.current = hash;
        return true;
      } catch (err) {
        console.warn('Failed syncing userSettings:', err);
        return false;
      }
    },
    [user?.uid]
  );

  const queueUserSettingsSync = useCallback(
    (partial: Partial<UserSettingsDoc>, immediate = false): Promise<boolean> => {
      if (!user?.uid) return Promise.resolve(false);
      pendingUserSettingsRef.current = {
        ...(pendingUserSettingsRef.current || {}),
        ...partial,
      };
      if (immediate) {
        return flushUserSettings(user.uid);
      }
      if (userSettingsTimerRef.current) clearTimeout(userSettingsTimerRef.current);
      userSettingsTimerRef.current = setTimeout(() => {
        void flushUserSettings(user.uid);
      }, 800);
      return Promise.resolve(true);
    },
    [user?.uid, flushUserSettings]
  );

  useEffect(() => {
    const onPageHide = () => {
      void flushUserSettings();
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      void flushUserSettings();
    };
  }, [flushUserSettings]);

  const seedDefaults = async () => {
    if (!isAdmin) return;
    try {
      if (localStorage.getItem(STORAGE_KEY_DEFAULTS_SEEDED) === '1') return;
    } catch {}

    try {
      const speciesSnap = await getDocs(query(collection(db, 'species'), limit(1)));
      if (speciesSnap.empty) {
        for (const name of DEFAULT_SPECIES) {
          await addDoc(collection(db, 'species'), { name, createdAt: new Date().toISOString() });
        }
      }

      const elementSnap = await getDocs(query(collection(db, 'elements'), limit(1)));
      if (elementSnap.empty) {
        for (const name of DEFAULT_ELEMENTS) {
          await addDoc(collection(db, 'elements'), { name, createdAt: new Date().toISOString() });
        }
      }

      const locationSnap = await getDocs(query(collection(db, 'locations'), limit(1)));
      if (locationSnap.empty) {
        for (const country of DEFAULT_COUNTRIES) {
          await addDoc(collection(db, 'locations'), { ...country, createdAt: new Date().toISOString() });
        }
      }

      try {
        localStorage.setItem(STORAGE_KEY_DEFAULTS_SEEDED, '1');
      } catch {}
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'taxonomies-seed');
    }
  };

  const seedDefaultStoreBorders = async () => {
    if (!isAdmin) return;
    try {
      if (localStorage.getItem(STORAGE_KEY_BORDERS_SEEDED) === '1') return;
      const snap = await getDocs(query(collection(db, 'storeBorders'), limit(1)));
      if (snap.empty) {
        for (const item of DEFAULT_STORE_BORDERS) {
          await setDoc(doc(db, 'storeBorders', item.id), stripUndefined(item));
        }
      }
      try {
        localStorage.setItem(STORAGE_KEY_BORDERS_SEEDED, '1');
      } catch {}
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeBorders-seed');
    }
  };

  const didSeedGlobalSettingsRef = useRef(false);
  const ensureGlobalAdminSettings = useCallback(async () => {
    if (!isAdmin || !user || didSeedGlobalSettingsRef.current) return;
    didSeedGlobalSettingsRef.current = true;
    try {
      const globalRef = doc(db, 'appSettings', 'global');
      const snap = await getDoc(globalRef);
      if (!snap.exists()) {
        await setDoc(
          globalRef,
          stripUndefined({
            ...DEFAULT_ADMIN_SETTINGS,
            updatedAt: new Date().toISOString(),
            updatedBy: user.uid,
          }),
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('Could not ensure initial appSettings/global:', err);
    }
  }, [isAdmin, user]);

  useEffect(() => {
    if (user && isAdmin) {
      void seedDefaults();
      void seedDefaultStoreBorders();
      void ensureGlobalAdminSettings();
    }
  }, [user, isAdmin, ensureGlobalAdminSettings]);

  // Keep latest taxonomy slices in refs so any individual real-time snapshot updates cache accurately
  const taxonomiesLatestRef = useRef({
    speciesOptions,
    elementOptions,
    locationOptions,
  });
  taxonomiesLatestRef.current = { speciesOptions, elementOptions, locationOptions };

  // Real-time public listeners for shared global admin settings, store borders, and taxonomies
  useEffect(() => {
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) {
        setLoading(false);
      }
    };

    const unsubAdminSettings = onSnapshot(
      doc(db, 'appSettings', 'global'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<AdminAppSettings>;
          const merged = sanitizeAdminSettings(data);
          setAdminSettings(merged);
          try {
            localStorage.setItem(STORAGE_KEY_ADMIN_SETTINGS, JSON.stringify(merged));
          } catch {}
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'appSettings/global');
      }
    );

    const unsubStoreBorders = onSnapshot(
      collection(db, 'storeBorders'),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs
            .map((d) => sanitizeStoreBorder({ id: d.id, ...d.data() } as StoreBorderCatalogItem))
            .sort((a, b) => (a.price || 0) - (b.price || 0) || (a.name || '').localeCompare(b.name || ''));
          setStoreBorders(items);
          try {
            localStorage.setItem(STORAGE_KEY_BORDERS_CACHE, JSON.stringify({ items, cachedAt: Date.now() }));
          } catch {}
        }
      },
      (err) => {
        console.warn('Could not load storeBorders from Firestore:', err);
      }
    );

    const unsubSpecies = onSnapshot(
      query(collection(db, 'species'), orderBy('name')),
      (snap) => {
        const nextSp = snap.docs.map((d) => ({ id: d.id, ...d.data() } as SpeciesOption));
        taxonomiesLatestRef.current.speciesOptions = nextSp;
        setSpeciesOptions(nextSp);
        writeCachedTaxonomies(
          nextSp,
          taxonomiesLatestRef.current.elementOptions,
          taxonomiesLatestRef.current.locationOptions
        );
        markLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'species');
        setLoading(false);
      }
    );

    const unsubElements = onSnapshot(
      query(collection(db, 'elements'), orderBy('name')),
      (snap) => {
        const nextEl = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ElementOption));
        taxonomiesLatestRef.current.elementOptions = nextEl;
        setElementOptions(nextEl);
        writeCachedTaxonomies(
          taxonomiesLatestRef.current.speciesOptions,
          nextEl,
          taxonomiesLatestRef.current.locationOptions
        );
        markLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'elements');
        setLoading(false);
      }
    );

    const unsubLocations = onSnapshot(
      query(collection(db, 'locations'), orderBy('name')),
      (snap) => {
        const nextLoc = snap.docs.map((d) => ({ id: d.id, ...d.data() } as LocationOption));
        taxonomiesLatestRef.current.locationOptions = nextLoc;
        setLocationOptions(nextLoc);
        writeCachedTaxonomies(
          taxonomiesLatestRef.current.speciesOptions,
          taxonomiesLatestRef.current.elementOptions,
          nextLoc
        );
        markLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'locations');
        setLoading(false);
      }
    );

    return () => {
      unsubAdminSettings();
      unsubStoreBorders();
      unsubSpecies();
      unsubElements();
      unsubLocations();
    };
  }, []);

  const lastLoadedUidRef = useRef<string | null>(null);
  const hasSettledAuthRef = useRef<boolean>(false);

  const resetUserScopedSettings = useCallback((clearLocalStorage: boolean) => {
    if (userSettingsTimerRef.current) {
      clearTimeout(userSettingsTimerRef.current);
      userSettingsTimerRef.current = null;
    }
    pendingUserSettingsRef.current = null;
    lastUserSettingsHashRef.current = '';
    setTheme(DEFAULT_THEME);
    setSavedThemes([]);
    setOnboardingCompleted(false);
    setUnlockedBorders([]);
    setUnlockedPerks([]);
    setUnlockedBadges([]);
    setDailyFreeGifts({});
    if (clearLocalStorage) {
      try {
        localStorage.removeItem('pony_network_custom_theme_v1');
        localStorage.removeItem('pony_network_saved_themes_v1');
        localStorage.removeItem('pony_network_onboarding_completed');
        localStorage.removeItem('unlocked_borders');
        localStorage.removeItem('unlocked_perks');
        localStorage.removeItem('unlocked_badges');
        localStorage.removeItem('pony_free_gifts_map_v1');
      } catch {}
    }
  }, []);

  // User-specific settings sync (/userSettings/{uid})
  const currentUserUid = user?.uid || null;
  useEffect(() => {
    if (authLoading) return;

    if (!currentUserUid) {
      hasSettledAuthRef.current = true;
      lastLoadedUidRef.current = null;
      setUserSettingsLoaded(false);
      resetUserScopedSettings(true);
      return;
    }

    const isAccountSwitch =
      lastLoadedUidRef.current !== null && lastLoadedUidRef.current !== currentUserUid;
    if (isAccountSwitch) {
      resetUserScopedSettings(true);
    } else if (hasSettledAuthRef.current && lastLoadedUidRef.current === null) {
      if (userSettingsTimerRef.current) {
        clearTimeout(userSettingsTimerRef.current);
        userSettingsTimerRef.current = null;
      }
      pendingUserSettingsRef.current = null;
      lastUserSettingsHashRef.current = '';
    }

    hasSettledAuthRef.current = true;
    lastLoadedUidRef.current = currentUserUid;

    let cancelled = false;
    setUserSettingsLoaded(false);

    const loadUserSettingsOnce = async () => {
      try {
        const userSettingsRef = doc(db, 'userSettings', currentUserUid);
        let snap;
        try {
          snap = await getDocFromServer(userSettingsRef);
        } catch {
          snap = await getDoc(userSettingsRef);
        }
        if (cancelled) return;

        if (!snap.exists()) {
          resetUserScopedSettings(true);
          return;
        }

        const data = snap.data() as UserSettingsDoc;
        if (data.theme) {
          const mergedTheme = sanitizeThemeSettings(data.theme);
          setTheme(mergedTheme);
          try {
            localStorage.setItem('pony_network_custom_theme_v1', JSON.stringify(mergedTheme));
          } catch {}
        } else {
          setTheme(DEFAULT_THEME);
          try {
            localStorage.removeItem('pony_network_custom_theme_v1');
          } catch {}
        }

        if (Array.isArray(data.savedThemes)) {
          const cleanSaved = data.savedThemes.slice(0, 25).map((st) => ({
            id: sanitizeFirestoreId(st?.id || 'theme', 'theme'),
            name: sanitizeText(st?.name, FIELD_LIMITS.themeName, { trim: true }) || 'Saved Theme',
            theme: sanitizeThemeSettings(st?.theme),
          }));
          setSavedThemes(cleanSaved);
          try {
            localStorage.setItem('pony_network_saved_themes_v1', JSON.stringify(cleanSaved));
          } catch {}
        } else {
          setSavedThemes([]);
          try {
            localStorage.removeItem('pony_network_saved_themes_v1');
          } catch {}
        }

        if (Array.isArray(data.unlockedBorders)) {
          setUnlockedBorders(data.unlockedBorders);
          try {
            localStorage.setItem('unlocked_borders', JSON.stringify(data.unlockedBorders));
          } catch {}
        } else {
          setUnlockedBorders([]);
          try {
            localStorage.removeItem('unlocked_borders');
          } catch {}
        }

        if (Array.isArray(data.unlockedPerks)) {
          setUnlockedPerks(data.unlockedPerks);
          try {
            localStorage.setItem('unlocked_perks', JSON.stringify(data.unlockedPerks));
          } catch {}
        } else {
          setUnlockedPerks([]);
          try {
            localStorage.removeItem('unlocked_perks');
          } catch {}
        }

        if (Array.isArray(data.unlockedBadges)) {
          setUnlockedBadges(data.unlockedBadges);
          try {
            localStorage.setItem('unlocked_badges', JSON.stringify(data.unlockedBadges));
          } catch {}
        } else {
          setUnlockedBadges([]);
          try {
            localStorage.removeItem('unlocked_badges');
          } catch {}
        }

        if (data.dailyFreeGifts && typeof data.dailyFreeGifts === 'object') {
          setDailyFreeGifts(data.dailyFreeGifts);
          try {
            localStorage.setItem('pony_free_gifts_map_v1', JSON.stringify(data.dailyFreeGifts));
          } catch {}
        } else {
          setDailyFreeGifts({});
          try {
            localStorage.removeItem('pony_free_gifts_map_v1');
          } catch {}
        }

        if (typeof data.onboardingCompleted === 'boolean') {
          setOnboardingCompleted(data.onboardingCompleted);
          try {
            if (data.onboardingCompleted) {
              localStorage.setItem('pony_network_onboarding_completed', 'true');
            } else {
              localStorage.removeItem('pony_network_onboarding_completed');
            }
          } catch {}
        } else {
          setOnboardingCompleted(false);
          try {
            localStorage.removeItem('pony_network_onboarding_completed');
          } catch {}
        }
      } catch (err) {
        console.warn('Could not load userSettings from Firestore:', err);
      } finally {
        if (!cancelled) {
          setUserSettingsLoaded(true);
        }
      }
    };

    void loadUserSettingsOnce();

    return () => {
      cancelled = true;
    };
  }, [currentUserUid, authLoading, resetUserScopedSettings]);

  const updateAdminSettings = async (partial: Partial<AdminAppSettings>) => {
    if (!isAdmin) return;
    const nextSettings = sanitizeAdminSettings(partial, adminSettings);
    setAdminSettings(nextSettings);
    try {
      localStorage.setItem(STORAGE_KEY_ADMIN_SETTINGS, JSON.stringify(nextSettings));
    } catch {}
    if (user) {
      try {
        await setDoc(
          doc(db, 'appSettings', 'global'),
          stripUndefined({
            ...nextSettings,
            updatedAt: new Date().toISOString(),
            updatedBy: user.uid,
          }),
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'appSettings/global');
      }
    }
  };

  const addStoreBorder = async (item: StoreBorderCatalogItem) => {
    if (!isAdmin) return;
    const cleanItem = sanitizeStoreBorder(item);
    const safeId = cleanItem.id;
    const next = [...storeBorders.filter((b) => b.id !== safeId), cleanItem];
    setStoreBorders(next);
    try {
      localStorage.setItem(STORAGE_KEY_BORDERS_CACHE, JSON.stringify({ items: next, cachedAt: Date.now() }));
    } catch {}
    try {
      await setDoc(doc(db, 'storeBorders', safeId), stripUndefined(cleanItem));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `storeBorders/${safeId}`);
    }
  };

  const updateStoreBorder = async (id: string, partial: Partial<StoreBorderCatalogItem>) => {
    if (!isAdmin) return;
    const existingItem = storeBorders.find((b) => b.id === id);
    if (!existingItem) return;
    const updatedItem = sanitizeStoreBorder({ ...existingItem, ...partial, id });
    const next = storeBorders.map((b) => (b.id === id ? updatedItem : b));
    setStoreBorders(next);
    try {
      localStorage.setItem(STORAGE_KEY_BORDERS_CACHE, JSON.stringify({ items: next, cachedAt: Date.now() }));
    } catch {}
    try {
      await setDoc(doc(db, 'storeBorders', id), stripUndefined(updatedItem), { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `storeBorders/${id}`);
    }
  };

  const deleteStoreBorder = async (id: string) => {
    if (!isAdmin) return;
    const next = storeBorders.filter((b) => b.id !== id);
    setStoreBorders(next);
    try {
      localStorage.setItem(STORAGE_KEY_BORDERS_CACHE, JSON.stringify({ items: next, cachedAt: Date.now() }));
    } catch {}
    try {
      await deleteDoc(doc(db, 'storeBorders', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `storeBorders/${id}`);
    }
  };

  const addSpecies = async (name: string) => {
    if (!isAdmin) return;
    const cleanName = sanitizeText(name, FIELD_LIMITS.shortField, { trim: true });
    if (!cleanName) return;
    try {
      const createdAt = new Date().toISOString();
      const docRef = await addDoc(collection(db, 'species'), { name: cleanName, createdAt });
      const next = [...speciesOptions, { id: docRef.id, name: cleanName } as SpeciesOption].sort((a, b) => a.name.localeCompare(b.name));
      setSpeciesOptions(next);
      writeCachedTaxonomies(next, elementOptions, locationOptions);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'species');
    }
  };

  const addElement = async (name: string) => {
    if (!isAdmin) return;
    const cleanName = sanitizeText(name, FIELD_LIMITS.shortField, { trim: true });
    if (!cleanName) return;
    try {
      const createdAt = new Date().toISOString();
      const docRef = await addDoc(collection(db, 'elements'), { name: cleanName, createdAt });
      const next = [...elementOptions, { id: docRef.id, name: cleanName } as ElementOption].sort((a, b) => a.name.localeCompare(b.name));
      setElementOptions(next);
      writeCachedTaxonomies(speciesOptions, next, locationOptions);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'elements');
    }
  };

  const addLocation = async (name: string, code?: string) => {
    if (!isAdmin) return;
    const cleanName = sanitizeText(name, FIELD_LIMITS.shortField, { trim: true });
    const cleanCode = sanitizeText(code || '', 12, { trim: true }).toUpperCase();
    if (!cleanName) return;
    try {
      const createdAt = new Date().toISOString();
      const docRef = await addDoc(collection(db, 'locations'), { name: cleanName, code: cleanCode, createdAt });
      const next = [...locationOptions, { id: docRef.id, name: cleanName, code: cleanCode } as LocationOption].sort((a, b) => a.name.localeCompare(b.name));
      setLocationOptions(next);
      writeCachedTaxonomies(speciesOptions, elementOptions, next);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'locations');
    }
  };

  const removeSpecies = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'species', id));
      const next = speciesOptions.filter((s) => s.id !== id);
      setSpeciesOptions(next);
      writeCachedTaxonomies(next, elementOptions, locationOptions);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `species/${id}`);
    }
  };

  const removeElement = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'elements', id));
      const next = elementOptions.filter((el) => el.id !== id);
      setElementOptions(next);
      writeCachedTaxonomies(speciesOptions, next, locationOptions);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `elements/${id}`);
    }
  };

  const removeLocation = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'locations', id));
      const next = locationOptions.filter((l) => l.id !== id);
      setLocationOptions(next);
      writeCachedTaxonomies(speciesOptions, elementOptions, next);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `locations/${id}`);
    }
  };

  useEffect(() => {
    if (!currentUserUid) return;
    try {
      localStorage.setItem('pony_network_custom_theme_v1', JSON.stringify(theme));
    } catch {}
  }, [theme, currentUserUid]);

  useEffect(() => {
    try {
      const root = document.documentElement;
      root.style.setProperty('--theme-bg', effectiveTheme.bgColor);
      root.style.setProperty('--theme-text', effectiveTheme.textColor);
      const isTransparent = Boolean(
        effectiveTheme.transparentAllBorders ||
          (popupBookmarkletTheme && effectiveTheme.bookmarkletTransparentBorders)
      );
      const effBorder = isTransparent ? 'transparent' : (effectiveTheme.borderColor || '#a855f7');
      root.style.setProperty('--theme-border', effBorder);
      root.style.setProperty(
        '--theme-border-hover',
        isTransparent ? 'transparent' : (effectiveTheme.borderHoverColor || '#ec4899')
      );
      root.style.setProperty('--theme-button', effectiveTheme.buttonColor);
      root.style.setProperty('--theme-button-text', effectiveTheme.buttonTextColor || '#ffffff');
    } catch {}
  }, [effectiveTheme, popupBookmarkletTheme]);

  const updateTheme = (newTheme: Partial<ThemeSettings>) => {
    setTheme((prev) => {
      const next = sanitizeThemeSettings(newTheme, prev);
      queueUserSettingsSync({ theme: next });
      return next;
    });
  };

  const resetTheme = () => {
    setTheme(DEFAULT_THEME);
    queueUserSettingsSync({ theme: DEFAULT_THEME }, true);
  };

  const saveCurrentTheme = (name: string) => {
    const cleanName = sanitizeText(name, FIELD_LIMITS.themeName, { trim: true });
    if (!cleanName) return;
    const newSaved: SavedTheme = {
      id: `theme-${Date.now()}`,
      name: cleanName,
      theme: sanitizeThemeSettings(theme),
    };
    const updated = [...savedThemes.slice(-24), newSaved];
    setSavedThemes(updated);
    try {
      localStorage.setItem('pony_network_saved_themes_v1', JSON.stringify(updated));
    } catch {}
    queueUserSettingsSync({ savedThemes: updated }, true);
  };

  const deleteSavedTheme = (id: string) => {
    const updated = savedThemes.filter((t) => t.id !== id);
    setSavedThemes(updated);
    try {
      localStorage.setItem('pony_network_saved_themes_v1', JSON.stringify(updated));
    } catch {}
    queueUserSettingsSync({ savedThemes: updated }, true);
  };

  const applySavedTheme = (savedTheme: ThemeSettings) => {
    const next = sanitizeThemeSettings(savedTheme, DEFAULT_THEME);
    setTheme(next);
    queueUserSettingsSync({ theme: next }, true);
  };

  const unlockStoreItems = useCallback(
    async (items: {
      borders?: string[];
      perks?: string[];
      badges?: string[];
      badgeProofPonyId?: string;
    }): Promise<boolean> => {
      const syncPayload: Partial<UserSettingsDoc> = {};
      if (items.borders && items.borders.length > 0) {
        const nextBorders = Array.from(new Set([...unlockedBordersRef.current, ...items.borders]));
        unlockedBordersRef.current = nextBorders;
        setUnlockedBorders(nextBorders);
        syncPayload.unlockedBorders = nextBorders;
        try {
          localStorage.setItem('unlocked_borders', JSON.stringify(nextBorders));
        } catch {}
      }
      if (items.perks && items.perks.length > 0) {
        const nextPerks = Array.from(new Set([...unlockedPerksRef.current, ...items.perks]));
        unlockedPerksRef.current = nextPerks;
        setUnlockedPerks(nextPerks);
        syncPayload.unlockedPerks = nextPerks;
        try {
          localStorage.setItem('unlocked_perks', JSON.stringify(nextPerks));
        } catch {}
      }
      if (items.badges && items.badges.length > 0) {
        const nextBadges = Array.from(new Set([...unlockedBadgesRef.current, ...items.badges]));
        unlockedBadgesRef.current = nextBadges;
        setUnlockedBadges(nextBadges);
        syncPayload.unlockedBadges = nextBadges;
        if (items.badgeProofPonyId) {
          syncPayload.badgeProofPonyId = items.badgeProofPonyId;
        }
        try {
          localStorage.setItem('unlocked_badges', JSON.stringify(nextBadges));
        } catch {}
      }
      if (Object.keys(syncPayload).length > 0) {
        return queueUserSettingsSync(syncPayload, true);
      }
      return true;
    },
    [queueUserSettingsSync]
  );

  const recordDailyFreeGift = useCallback(
    (viewerPonyId: string, targetPonyId: string, dateStr: string) => {
      const key = `${viewerPonyId}__${targetPonyId}`;
      const next = {
        ...dailyFreeGifts,
        [key]: dateStr,
        [targetPonyId]: dateStr,
      };
      setDailyFreeGifts(next);
      try {
        localStorage.setItem('pony_free_gifts_map_v1', JSON.stringify(next));
      } catch {}
      queueUserSettingsSync({ dailyFreeGifts: next }, true);
    },
    [dailyFreeGifts, queueUserSettingsSync]
  );

  const markOnboardingCompleted = useCallback(() => {
    if (onboardingCompleted) return;
    setOnboardingCompleted(true);
    try {
      localStorage.setItem('pony_network_onboarding_completed', 'true');
    } catch {}
    queueUserSettingsSync({ onboardingCompleted: true }, true);
  }, [onboardingCompleted, queueUserSettingsSync]);

  return (
    <SettingsContext.Provider
      value={{
        speciesOptions,
        elementOptions,
        locationOptions,
        addSpecies,
        addElement,
        addLocation,
        removeSpecies,
        removeElement,
        removeLocation,
        loading,
        theme: effectiveTheme,
        updateTheme,
        resetTheme,
        savedThemes,
        saveCurrentTheme,
        deleteSavedTheme,
        applySavedTheme,
        adminSettings,
        updateAdminSettings,
        storeBorders,
        addStoreBorder,
        updateStoreBorder,
        deleteStoreBorder,
        unlockedBorders,
        unlockedPerks,
        unlockedBadges,
        userSettingsLoaded,
        unlockStoreItems,
        dailyFreeGifts,
        recordDailyFreeGift,
        onboardingCompleted,
        markOnboardingCompleted,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
