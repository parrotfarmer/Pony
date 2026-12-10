import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense, lazy } from 'react';
import { 
  PonyNode, 
  WebConnection, 
  ConnectionType, 
  CustomStatus, 
  EditableHeaders,
  DestinationFilterScope,
  PonyLoveFlowStats
} from './types/pony';
import { INITIAL_PONIES, INITIAL_CONNECTIONS, DEFAULT_STATUSES, DEFAULT_HEADERS } from './data/defaultPonies';
import { 
  calculatePonyDailyRate, 
  calculatePonyAccumulatedLove, 
  calculateDaysActive,
  getNormalizedPonySplits,
  calculateLoveFlowStats,
  sortPonies,
  filterPoniesBySearch,
  PONY_SORT_OPTIONS,
  PonySortKey,
  hasMagicAndAccountingAccess,
  getUserMainPony,
  getSortedStatuses,
  reconcilePoniesAccrual,
  getPonyTotalOverallLove,
  computeNetworkLayoutPositions,
  NetworkLayoutType
} from './utils/calculations';
import { resizeImageToMax } from './utils/imageUtils';
import { hasBackendSyncServer } from './utils/apiEnv';
import { Navbar } from './components/Navbar';
import { NetworkWeb } from './components/NetworkWeb';
import { PonyDetailModal } from './components/PonyDetailModal';
import { AddPonyModal } from './components/AddPonyModal';
import { ThemeSettingsModal } from './components/ThemeSettingsModal';
import { AuthModal } from './components/AuthModal';
import { AdminConfirmModal, AdminActionType } from './components/AdminConfirmModal';

import { StatusStoreModal } from './components/StatusStoreModal';
import { DownloadsModal } from './components/DownloadsModal';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { TermsOfServiceModal } from './components/TermsOfServiceModal';
const BulkEditorModal = lazy(() => import('./components/BulkEditorModal').then(m => ({ default: m.BulkEditorModal })));
const StatusManagerModal = lazy(() => import('./components/StatusManagerModal').then(m => ({ default: m.StatusManagerModal })));
const RankingsModal = lazy(() => import('./components/RankingsModal').then(m => ({ default: m.RankingsModal })));
const AdminControlModal = lazy(() => import('./components/AdminControlModal').then(m => ({ default: m.AdminControlModal })));
import { ReservoirAccounting } from './components/ReservoirAccounting';
import { OnboardingSplashModal } from './components/OnboardingSplashModal';
import { useAuth } from './context/AuthContext';
import { useSettings } from './context/SettingsContext';
import { doc, setDoc, deleteDoc, collection, onSnapshot, writeBatch, getDocs } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { stripUndefined, sanitizeFirestoreId } from './utils/firestoreHelpers';
import {
  FIELD_LIMITS,
  clampFiniteNumber,
  isSafeImageSrc,
  sanitizeConnectionPayload,
  sanitizeDateString,
  sanitizeHeadersPayload,
  sanitizeImageSrc,
  sanitizeLiveInput,
  sanitizePonyPayload,
  sanitizeStatusPayload,
  sanitizeText,
  toSafeCssUrl,
} from './utils/inputValidation';
import { Sparkles, Sliders, Plus, Eye, PieChart, ShieldCheck, Search, X, Upload } from 'lucide-react';

const STORAGE_KEY_PONIES = 'pony_network_nodes_clean_v5';
const STORAGE_KEY_CONNECTIONS = 'pony_network_connections_clean_v5';
const STORAGE_KEY_STATUSES = 'pony_network_statuses_v5';
const STORAGE_KEY_HEADERS = 'pony_network_headers_v5';
const STORAGE_KEY_RATIO = 'pony_network_ratio_v5';
const STORAGE_KEY_TARGET_DATE = 'pony_network_target_date_v5';
const STORAGE_KEY_SCOPE = 'pony_network_scope_v5';
const STORAGE_KEY_LAYOUT_LOCK = 'pony_network_layout_locked_v5';
const STORAGE_KEY_DEDUCTIONS = 'pony_network_reservoir_deductions_v5';

interface SecretBadgePageData {
  badgeRows?: CustomStatus['badgeRows'];
  specialPageContent?: string;
}

function stripBadgePageFields(status: CustomStatus): CustomStatus {
  const { badgeRows: _br, specialPageContent: _sp, ...publicStatus } = status;
  return publicStatus;
}

export default function App() {
  const {
    theme,
    adminSettings,
    onboardingCompleted,
    markOnboardingCompleted,
    dailyFreeGifts,
    recordDailyFreeGift,
    unlockedBadges,
    userSettingsLoaded,
    unlockStoreItems,
  } = useSettings();
  const [todayStr, setTodayStr] = useState<string>(() => new Date().toISOString().split('T')[0]);



  // 1. Core State
  const [ponies, setPonies] = useState<PonyNode[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PONIES);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn(e);
    }
    return INITIAL_PONIES;
  });

  const [connections, setConnections] = useState<WebConnection[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CONNECTIONS);
      if (saved) {
        const parsed: WebConnection[] = JSON.parse(saved);
        // Migration: Ensure all connections have a startDate. 
        // If missing, use today's date as a safe default for legacy data.
        return parsed.map(c => ({
          ...c,
          startDate: c.startDate || new Date().toISOString().split('T')[0]
        }));
      }
    } catch (e) {
      console.warn(e);
    }
    return INITIAL_CONNECTIONS;
  });

  const [statuses, setStatuses] = useState<CustomStatus[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_STATUSES);
      if (saved) return (JSON.parse(saved) as CustomStatus[]).map(stripBadgePageFields);
    } catch (e) {
      console.warn(e);
    }
    return DEFAULT_STATUSES.map(stripBadgePageFields);
  });
  const [badgePagesMap, setBadgePagesMap] = useState<Record<string, SecretBadgePageData>>({});
  const [legacyBadgePagesMap, setLegacyBadgePagesMap] = useState<Record<string, SecretBadgePageData>>({});

  const [headers, setHeaders] = useState<EditableHeaders>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_HEADERS);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_HEADERS,
          ...parsed,
          appTitle: !parsed.appTitle || parsed.appTitle === 'Pony Love Harvest & Network Matrix' ? 'Pony Network' : parsed.appTitle,
          cardInflow: !parsed.cardInflow || parsed.cardInflow === 'Love Rate' || parsed.cardInflow === 'Love Inflow Rate' ? 'LOVE RATE' : parsed.cardInflow,
          cardHarvested: !parsed.cardHarvested || parsed.cardHarvested === 'Total Love' || parsed.cardHarvested === 'Total Love Harvested' ? 'CURRENT LOVE' : parsed.cardHarvested,
          analyticsTitle: '',
          matrixTitle: '',
          flowsTitle: '',
        };
      }
    } catch (e) {
      console.warn(e);
    }
    return DEFAULT_HEADERS;
  });

  const [loveToPowerRatio, setLoveToPowerRatio] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_RATIO);
      if (saved) return Number(saved);
    } catch (e) {}
    return 3.5;
  });

  const [targetDate, setTargetDate] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TARGET_DATE);
      if (saved) {
        const savedTime = new Date(saved + 'T00:00:00Z').getTime();
        const nowTime = new Date(todayStr + 'T00:00:00Z').getTime();
        // If saved date is not in the future, use it; otherwise default to today
        if (!isNaN(savedTime) && savedTime <= nowTime + 86400000) {
          return saved;
        }
      }
    } catch (e) {}
    return todayStr;
  });

  // Love Destination Filter Scope (All Connections, General Reservoir, or Specific Pony ID)
  const [destinationScope, setDestinationScope] = useState<DestinationFilterScope>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SCOPE);
      if (saved) return saved;
    } catch (e) {}
    return 'all';
  });

  // Layout lock state (admin feature)
  const [isLayoutLocked, setIsLayoutLocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_LAYOUT_LOCK) === 'true';
    } catch (e) {
      return false;
    }
  });

  // 2. Modals and Inspection
  const [selectedPonyId, setSelectedPonyId] = useState<string | null>(null);
  const [centerTrigger, setCenterTrigger] = useState<number>(0);
  const [fullDetailPonyId, setFullDetailPonyId] = useState<string | null>(null);
  const [isBulkEditorOpen, setIsBulkEditorOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isStatusManagerOpen, setIsStatusManagerOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isStoreModalOpen, setIsStoreModalOpen] = useState(false);
  const [storeModalPonyId, setStoreModalPonyId] = useState<string | null>(null);
  const [isThemeSettingsOpen, setIsThemeSettingsOpen] = useState(false);
  const [isRankingsModalOpen, setIsRankingsModalOpen] = useState(false);
  const [isDownloadsOpen, setIsDownloadsOpen] = useState(false);
  const [isPrivacyPolicyOpen, setIsPrivacyPolicyOpen] = useState(false);
  const [isTermsOfServiceOpen, setIsTermsOfServiceOpen] = useState(false);

  const storeModalPony = useMemo(() => {
    if (!storeModalPonyId) return null;
    return ponies.find(p => p.id === storeModalPonyId) || null;
  }, [ponies, storeModalPonyId]);

  useEffect(() => {
    if (!adminSettings.allowExchangeStore && isStoreModalOpen) {
      setIsStoreModalOpen(false);
    }
  }, [adminSettings.allowExchangeStore, isStoreModalOpen]);

  const handleOpenStore = () => {
    if (!adminSettings.allowExchangeStore) return;
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    const userPony = getUserMainPony(ponies, user.uid);
    if (!userPony) {
      setIsOnboardingOpen(true);
      return;
    }
    setStoreModalPonyId(userPony.id);
    setIsStoreModalOpen(true);
  };
  const [isPopupMode, setIsPopupMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    const popupVal = params.get('popup')?.trim().toLowerCase();
    return popupVal === '1' || popupVal === 'true';
  });

  useEffect(() => {
    // When in popup mode (viewing another pony profile), NEVER sync the visited pony's theme back to the opener bookmarklet
    if (isPopupMode) return;
    if (typeof window !== 'undefined' && window.opener) {
      try {
        const themePayload = {
          type: 'PONY_NETWORK_THEME_SYNC',
          theme: {
            bgColor: theme.bgColor,
            textColor: theme.textColor,
            borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor,
            borderHoverColor: theme.transparentAllBorders ? 'transparent' : theme.borderHoverColor,
            buttonColor: theme.buttonColor,
            buttonTextColor: theme.buttonTextColor,
            bookmarkletBgOpacity: typeof theme.bookmarkletBgOpacity === 'number' ? theme.bookmarkletBgOpacity : 1,
            bookmarkletTransparentBorders: Boolean(theme.bookmarkletTransparentBorders || theme.transparentAllBorders),
          },
        };
        window.opener.postMessage(themePayload, '*');
      } catch {}
    }
  }, [isPopupMode, theme]);

  useEffect(() => {
    if (isPopupMode && typeof window !== 'undefined') {
      try {
        if (window.innerHeight && window.innerHeight < 567) {
          window.resizeBy(0, 567 - window.innerHeight);
        }
      } catch {}
    }
  }, [isPopupMode]);

  const [deepLinkNotFound, setDeepLinkNotFound] = useState(false);

  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const popupVal = params.get('popup')?.trim().toLowerCase();
        if (popupVal === '1' || popupVal === 'true' || params.get('pony') || params.get('ponyName')) {
          return false;
        }
      }
      return !localStorage.getItem('pony_network_onboarding_completed');
    } catch (e) {
      return false;
    }
  });
  const [addPonyInitialPos, setAddPonyInitialPos] = useState<{ x: number; y: number } | null>(null);

  // 2.1 Admin Confirmation Modal State
  const [adminPopup, setAdminPopup] = useState<{
    isOpen: boolean;
    type: AdminActionType;
    title: string;
    message: string;
    entityId?: string;
    entityName?: string;
    confirmLabel?: string;
    onConfirm: (val?: any) => void;
  }>({
    isOpen: false,
    type: 'delete',
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const { user, loading: authLoading, isAdmin: authIsAdmin, bannedNotice, clearBannedNotice } = useAuth();
  const [isSimulatingNonAdmin, setIsSimulatingNonAdmin] = useState(false);
  const isAdmin = authIsAdmin && !isSimulatingNonAdmin;
  const [networkNotice, setNetworkNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);


  // 3. Search & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState('');
  const [ledgerSortKey, setLedgerSortKey] = useState<PonySortKey>('name_asc');

  // Firestore Realtime Subscriptions & Sync Guards
  const latestConnectionsRef = useRef(connections);
  latestConnectionsRef.current = connections;
  const latestStatusesRef = useRef(statuses);
  latestStatusesRef.current = statuses;
  const didMigrateLocalPoniesRef = useRef(false);
  const didMigrateLocalConnsRef = useRef(false);
  const didSeedStatusesRef = useRef(false);
  const didMigrateLegacyBadgePagesRef = useRef(false);
  const didSeedNetworkStateRef = useRef(false);
  const [isFirestorePoniesReady, setIsFirestorePoniesReady] = useState(false);
  const [isFirestoreConnsReady, setIsFirestoreConnsReady] = useState(false);
  const [isFirestoreStatusesReady, setIsFirestoreStatusesReady] = useState(false);
  const isFirestoreConnsReadyRef = useRef(false);
  isFirestoreConnsReadyRef.current = isFirestoreConnsReady;
  const isFirestoreStatusesReadyRef = useRef(false);
  isFirestoreStatusesReadyRef.current = isFirestoreStatusesReady;
  const rawFirestorePoniesMapRef = useRef<Map<string, PonyNode>>(new Map());
  const serverConfirmedPoniesMapRef = useRef<Map<string, PonyNode>>(new Map());
  const [serverPoniesSyncTick, setServerPoniesSyncTick] = useState(0);
  const badgeUnlockSyncInFlightRef = useRef(false);
  const lastPersistedAccrualRef = useRef<Map<string, { totalOverallLove: number; currentLoveTotal: number; lastAccruedAt: string }>>(new Map());
  const lastPeriodicPersistAtRef = useRef<number>(0);

  // Close initial onboarding automatically if user already completed onboarding or owns a pony in Firestore
  useEffect(() => {
    if (!user) return;
    if (onboardingCompleted || ponies.some((p) => p.ownerId === user.uid)) {
      setIsOnboardingOpen(false);
      if (!onboardingCompleted) {
        markOnboardingCompleted();
      }
    }
  }, [user, onboardingCompleted, ponies, markOnboardingCompleted]);

  const livePulseTick = 0;

  // Debounced & idle-scheduled LocalStorage Sync for ponies (avoids main-thread stalls on accrual ticks/drags)
  const latestPoniesRef = useRef(ponies);
  latestPoniesRef.current = ponies;
  const lastStorageSavedPoniesRef = useRef<PonyNode[] | null>(null);
  const lastStorageStructuralSigRef = useRef<string>('');
  const lastStorageLoveTotalRef = useRef<number>(0);

  useEffect(() => {
    let structuralSig = '';
    let loveSum = 0;
    for (let i = 0; i < ponies.length; i++) {
      const p = ponies[i];
      structuralSig += `${p.id}:${p.name}:${p.species}:${p.element}:${p.location}:${p.color}:${p.status}:${Math.round(p.x)}:${Math.round(p.y)}:${p.treatsReceived || 0}:${p.totalLoveSpent || 0}:${p.totalLoveGiven || 0}:${p.ownerId || ''}:${p.purchasedBadges?.length || 0}:${p.acceptedBadges?.length || 0}:${p.avatarIcon?.length || 0}:${p.profileBgImage?.length || 0}:${p.backstory?.length || 0}:${p.notes?.length || 0}:${p.updatedAt || ''};`;
      loveSum += (p.totalOverallLove || 0) + (p.currentLoveTotal || 0);
    }

    const isStructuralChange = structuralSig !== lastStorageStructuralSigRef.current;
    const loveDelta = Math.abs(loveSum - lastStorageLoveTotalRef.current);
    // Skip expensive multi-MB JSON.stringify during tiny background accrual ticks unless >= 1 love accrued or structure changed
    if (!isStructuralChange && loveDelta < 1 && lastStorageSavedPoniesRef.current !== null) {
      return;
    }

    let cancelled = false;
    let idleHandle: number | null = null;
    const writeToStorage = () => {
      if (cancelled) return;
      try {
        localStorage.setItem(STORAGE_KEY_PONIES, JSON.stringify(latestPoniesRef.current));
        lastStorageSavedPoniesRef.current = latestPoniesRef.current;
        lastStorageStructuralSigRef.current = structuralSig;
        lastStorageLoveTotalRef.current = loveSum;
      } catch (e) {}
    };

    const timeoutId = setTimeout(() => {
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        idleHandle = (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(writeToStorage, { timeout: 2000 });
      } else {
        writeToStorage();
      }
    }, isStructuralChange ? 1000 : 2500);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      if (idleHandle !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        (window as unknown as { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleHandle);
      }
    };
  }, [ponies]);

  useEffect(() => {
    const flushPoniesToStorage = () => {
      if (lastStorageSavedPoniesRef.current === latestPoniesRef.current) return;
      try {
        localStorage.setItem(STORAGE_KEY_PONIES, JSON.stringify(latestPoniesRef.current));
        lastStorageSavedPoniesRef.current = latestPoniesRef.current;
      } catch (e) {}
    };
    window.addEventListener('pagehide', flushPoniesToStorage);
    return () => {
      window.removeEventListener('pagehide', flushPoniesToStorage);
      flushPoniesToStorage();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CONNECTIONS, JSON.stringify(connections));
    } catch (e) {}
  }, [connections]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STATUSES, JSON.stringify(statuses.map(stripBadgePageFields)));
    } catch (e) {}
  }, [statuses]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HEADERS, JSON.stringify(headers));
    } catch (e) {}
  }, [headers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_RATIO, String(loveToPowerRatio));
    } catch (e) {}
  }, [loveToPowerRatio]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TARGET_DATE, targetDate);
    } catch (e) {}
  }, [targetDate]);

  // Archived historical love yielded by deleted ponies
  const [archivedLove, setArchivedLove] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('PONY_APP_ARCHIVED_LOVE') || '0');
    } catch {
      return 0;
    }
  });

  // Global deductions from the general reservoir (e.g. treats given)
  const [reservoirDeductions, setReservoirDeductions] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DEDUCTIONS);
      if (saved) return Number(saved);
    } catch (e) {}
    return 0;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SCOPE, destinationScope);
    } catch (e) {}
  }, [destinationScope]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DEDUCTIONS, String(reservoirDeductions));
    } catch (e) {}
  }, [reservoirDeductions]);

  // Auto-connect all ponies owned by the currently signed-in user in Firebase (strictly own ponies only)
  const lastAutoConnectSigRef = useRef<string>('');
  useEffect(() => {
    if (!user || !db || !isFirestorePoniesReady || !isFirestoreConnsReady || ponies.length < 2) return;

    const ownedByUser = ponies.filter((p) => p.ownerId && p.ownerId === user.uid);
    if (ownedByUser.length < 2) return;

    const sig =
      `${user.uid}:` +
      ownedByUser.map((p) => p.id).join('|') +
      `||${connections.length}`;
    if (sig === lastAutoConnectSigRef.current) return;
    lastAutoConnectSigRef.current = sig;

    const ownerGroups = new Map<string, PonyNode[]>();
    ownerGroups.set(user.uid, ownedByUser);

    const existingPairs = new Set(
      connections.map((c) => [c.source, c.target].sort().join('--'))
    );

    const newConnsToCreate: WebConnection[] = [];

    ownerGroups.forEach((ownerPonies) => {
      if (ownerPonies.length < 2) return;
      for (let i = 0; i < ownerPonies.length; i++) {
        for (let j = i + 1; j < ownerPonies.length; j++) {
          const p1 = ownerPonies[i];
          const p2 = ownerPonies[j];
          const pairKey = [p1.id, p2.id].sort().join('--');
          if (!existingPairs.has(pairKey)) {
            existingPairs.add(pairKey);
            newConnsToCreate.push({
              id: sanitizeFirestoreId(`auto-owner-conn-${p1.id}-${p2.id}`, 'conn'),
              source: p1.id,
              target: p2.id,
              connectionType: 'friendship',
              strength: 3,
              startDate: targetDate || new Date().toISOString().split('T')[0],
            });
          }
        }
      }
    });

    if (newConnsToCreate.length > 0) {
      setConnections((prev) => [...prev, ...newConnsToCreate]);
      const batch = writeBatch(db);
      newConnsToCreate.forEach((c) => {
        batch.set(doc(db, 'connections', c.id), stripUndefined(c), { merge: true });
      });
      batch.commit().catch((err) => {
        console.warn('Firestore auto-connect sync error:', err);
      });
    }
  }, [user, authIsAdmin, isFirestorePoniesReady, isFirestoreConnsReady, ponies, connections, targetDate]);

  // Stop disabled/hidden Harvester Ledger sorting & stats when not admin
  const sortedAndFilteredLedgerPonies = useMemo(() => {
    if (!isAdmin) return [];
    const filtered = filterPoniesBySearch(ponies, ledgerSearchQuery);
    return sortPonies(filtered, ledgerSortKey, connections, statuses, targetDate, livePulseTick, reservoirDeductions);
  }, [isAdmin, ponies, ledgerSearchQuery, ledgerSortKey, connections, statuses, targetDate, livePulseTick, reservoirDeductions]);

  const ledgerFlowStatsMap = useMemo(() => {
    if (!isAdmin) return new Map<string, PonyLoveFlowStats>();
    const stats = calculateLoveFlowStats(ponies, targetDate, statuses, connections, livePulseTick);
    return new Map<string, PonyLoveFlowStats>(stats.map((s) => [s.pony.id, s]));
  }, [isAdmin, ponies, targetDate, statuses, connections, livePulseTick]);

  const ledgerPonyMap = useMemo(() => {
    if (!isAdmin) return new Map<string, PonyNode>();
    return new Map<string, PonyNode>(ponies.map((p) => [p.id, p]));
  }, [isAdmin, ponies]);

  // Debounced & deduplicated Firestore pony sync to minimize write operations under heavy traffic
  const pendingPonyTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingPonyPayloadsRef = useRef<Map<string, PonyNode>>(new Map());
  const lastSyncedPonyHashRef = useRef<Map<string, string>>(new Map());

  const persistAccruedBalancesToFirestore = useCallback(
    async (ponyList: PonyNode[], forceImmediate = false): Promise<number> => {
      if (!user || !db || authLoading || auth.currentUser?.uid !== user.uid) return 0;
      const nowMs = Date.now();
      const minGapMs = forceImmediate ? 10000 : 300000;
      if (nowMs - lastPeriodicPersistAtRef.current < minGapMs) {
        return 0;
      }

      const updates: PonyNode[] = [];
      for (let i = 0; i < ponyList.length; i++) {
        const p = ponyList[i];
        if (!p.id || p.id.length > 128) continue;
        const rawDoc = rawFirestorePoniesMapRef.current.get(p.id);
        if (!rawDoc) continue;
        const canWrite = authIsAdmin || rawDoc.ownerId === user.uid;
        if (!canWrite) continue;

        const currOverall = Number.isFinite(p.totalOverallLove) ? Math.max(0, Math.min(1000000000, p.totalOverallLove!)) : 0;
        const currCurrent = Number.isFinite(p.currentLoveTotal) ? Math.max(0, Math.min(1000000000, p.currentLoveTotal!)) : 0;
        const currAccruedAt = p.lastAccruedAt || '';
        const prevPersisted = lastPersistedAccrualRef.current.get(p.id);

        if (!prevPersisted) {
          const needsInitialWrite =
            !rawDoc.lastAccruedAt ||
            Math.abs(currOverall - (rawDoc.totalOverallLove ?? 0)) >= 0.01 ||
            Math.abs(currCurrent - (rawDoc.currentLoveTotal ?? 0)) >= 0.01;
          if (needsInitialWrite) {
            updates.push(p);
          }
        } else {
          const deltaOverall = Math.abs(currOverall - prevPersisted.totalOverallLove);
          const deltaCurrent = Math.abs(currCurrent - prevPersisted.currentLoveTotal);
          if (
            deltaOverall >= 0.5 ||
            deltaCurrent >= 0.5 ||
            (forceImmediate && currAccruedAt !== prevPersisted.lastAccruedAt && (deltaOverall >= 0.1 || deltaCurrent >= 0.1))
          ) {
            updates.push(p);
          }
        }
      }

      if (updates.length === 0) return 0;
      lastPeriodicPersistAtRef.current = nowMs;

      const nowIso = new Date(nowMs).toISOString();
      const todayIso = nowIso.split('T')[0];
      const MAX_BATCH_OPS = 400;
      let committedCount = 0;

      for (let start = 0; start < updates.length; start += MAX_BATCH_OPS) {
        const chunk = updates.slice(start, start + MAX_BATCH_OPS);
        const batch = writeBatch(db);
        chunk.forEach((p) => {
          const totalOverall = Number.isFinite(p.totalOverallLove) ? Math.max(0, Math.min(1000000000, p.totalOverallLove!)) : 0;
          const currentLove = Number.isFinite(p.currentLoveTotal) ? Math.max(0, Math.min(1000000000, p.currentLoveTotal!)) : 0;
          const payload = stripUndefined({
            totalOverallLove: totalOverall,
            currentLoveTotal: currentLove,
            lastAccruedDate: sanitizeDateString(p.lastAccruedDate, todayIso),
            lastAccruedAt: p.lastAccruedAt || nowIso,
            updatedAt: nowIso,
          });
          batch.set(doc(db, 'ponies', p.id), payload, { merge: true });
        });

        try {
          await batch.commit();
          chunk.forEach((p) => {
            lastPersistedAccrualRef.current.set(p.id, {
              totalOverallLove: p.totalOverallLove ?? 0,
              currentLoveTotal: p.currentLoveTotal ?? 0,
              lastAccruedAt: p.lastAccruedAt || nowIso,
            });
          });
          committedCount += chunk.length;
        } catch {
          // Suppress background batch sync warning to avoid polluting console
          break;
        }
      }
      return committedCount;
    },
    [user, authLoading, authIsAdmin]
  );

  const runTimeBasedAccrual = useCallback(
    (persistMode: 'never' | 'throttled' | 'immediate' = 'throttled') => {
      const nowMs = Date.now();
      const currentToday = new Date(nowMs).toISOString().split('T')[0];
      setTodayStr((prev) => (prev === currentToday ? prev : currentToday));

      const currentPonies = latestPoniesRef.current;
      if (!currentPonies || currentPonies.length === 0) return currentPonies;

      const { ponies: reconciled, changedPonies } = reconcilePoniesAccrual(
        currentPonies,
        latestConnectionsRef.current,
        latestStatusesRef.current,
        nowMs
      );

      if (changedPonies.length > 0) {
        latestPoniesRef.current = reconciled;
        setPonies(reconciled);
      }

      if (persistMode !== 'never' && isFirestorePoniesReady && isFirestoreConnsReady && isFirestoreStatusesReady) {
        void persistAccruedBalancesToFirestore(reconciled, persistMode === 'immediate');
      }

      return reconciled;
    },
    [isFirestorePoniesReady, isFirestoreConnsReady, isFirestoreStatusesReady, persistAccruedBalancesToFirestore]
  );

  useEffect(() => {
    if (!isFirestorePoniesReady || !isFirestoreConnsReady || !isFirestoreStatusesReady) return;
    runTimeBasedAccrual('throttled');
  }, [isFirestorePoniesReady, isFirestoreConnsReady, isFirestoreStatusesReady, connections, statuses, runTimeBasedAccrual]);

  useEffect(() => {
    const tickIfVisible = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      runTimeBasedAccrual('throttled');
    };

    const intervalId = setInterval(tickIfVisible, 60000);
    const handleVisibilityChange = () => {
      runTimeBasedAccrual(document.hidden ? 'immediate' : 'throttled');
    };
    const handleFocus = () => {
      runTimeBasedAccrual('throttled');
    };
    const handlePageHide = () => {
      runTimeBasedAccrual('immediate');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [runTimeBasedAccrual]);

  const flushPonyToFirestore = useCallback(async (ponyId: string) => {
    const payload = pendingPonyPayloadsRef.current.get(ponyId);
    pendingPonyPayloadsRef.current.delete(ponyId);
    const existingTimer = pendingPonyTimersRef.current.get(ponyId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      pendingPonyTimersRef.current.delete(ponyId);
    }
    if (!payload || !user || !db || auth.currentUser?.uid !== user.uid) return;

    const nowIso = new Date().toISOString();
    const isOwnerOrAdmin = authIsAdmin || payload.ownerId === user.uid;
    const sanitizedForFlush = sanitizePonyPayload(payload, payload.name || 'Pony', { trim: true });
    const coreData = isOwnerOrAdmin
      ? stripUndefined({
          ...sanitizedForFlush,
          lastAccruedDate: sanitizedForFlush.lastAccruedDate || todayStr,
          lastAccruedAt: sanitizedForFlush.lastAccruedAt || nowIso,
        })
      : stripUndefined({
          totalOverallLove: sanitizedForFlush.totalOverallLove ?? 0,
          currentLoveTotal: sanitizedForFlush.currentLoveTotal ?? 0,
        });

    try {
      const hash = JSON.stringify(coreData);
      if (lastSyncedPonyHashRef.current.get(ponyId) === hash) return;
      lastSyncedPonyHashRef.current.set(ponyId, hash);

      if (!authIsAdmin && payload.ownerId === user.uid) {
        const rawDoc = rawFirestorePoniesMapRef.current.get(ponyId);
        if (rawDoc && (payload.totalLoveSpent ?? 0) > (rawDoc.totalLoveSpent ?? 0)) {
          const rawCurr = rawDoc.currentLoveTotal ?? 0;
          const rawOverall = rawDoc.totalOverallLove ?? 0;
          const costDelta = (payload.totalLoveSpent ?? 0) - (rawDoc.totalLoveSpent ?? 0);
          const neededPreSpendCurrent = (payload.currentLoveTotal ?? 0) + costDelta;
          if (rawCurr + 0.001 < neededPreSpendCurrent) {
            const accrualDelta = Math.max(
              neededPreSpendCurrent - rawCurr,
              (payload.totalOverallLove ?? rawOverall) - rawOverall
            );
            const accruedStepPayload = stripUndefined({
              totalOverallLove: rawOverall + accrualDelta,
              currentLoveTotal: rawCurr + accrualDelta,
              lastAccruedDate: payload.lastAccruedDate || todayStr,
              lastAccruedAt: nowIso,
              updatedAt: nowIso,
            });
            await setDoc(doc(db, 'ponies', payload.id), accruedStepPayload, { merge: true });
            rawFirestorePoniesMapRef.current.set(payload.id, { ...rawDoc, ...accruedStepPayload } as PonyNode);
          }
        }
      }

      if (isOwnerOrAdmin && payload.lastAccruedAt) {
        lastPersistedAccrualRef.current.set(ponyId, {
          totalOverallLove: payload.totalOverallLove ?? 0,
          currentLoveTotal: payload.currentLoveTotal ?? 0,
          lastAccruedAt: payload.lastAccruedAt,
        });
      }
      const finalWritePayload = { ...coreData, updatedAt: nowIso };
      await setDoc(doc(db, 'ponies', payload.id), finalWritePayload, { merge: true });
      const prevRaw = rawFirestorePoniesMapRef.current.get(payload.id);
      const mergedConfirmed = { ...(prevRaw || {}), ...finalWritePayload } as PonyNode;
      rawFirestorePoniesMapRef.current.set(payload.id, mergedConfirmed);
      serverConfirmedPoniesMapRef.current.set(payload.id, mergedConfirmed);
      setServerPoniesSyncTick((t) => t + 1);
    } catch (err) {
      lastSyncedPonyHashRef.current.delete(ponyId);
      console.warn('Firestore pony sync error:', err);
    }
  }, [user, authIsAdmin, todayStr]);

  const queuePonySync = useCallback((ponyToSync: PonyNode, immediate = false) => {
    if (!user || !db) return;
    pendingPonyPayloadsRef.current.set(ponyToSync.id, ponyToSync);
    if (immediate) {
      void flushPonyToFirestore(ponyToSync.id);
      return;
    }
    const prevTimer = pendingPonyTimersRef.current.get(ponyToSync.id);
    if (prevTimer) clearTimeout(prevTimer);
    const nextTimer = setTimeout(() => {
      flushPonyToFirestore(ponyToSync.id);
    }, 750);
    pendingPonyTimersRef.current.set(ponyToSync.id, nextTimer);
  }, [user, flushPonyToFirestore]);

  useEffect(() => {
    const flushAllPending = () => {
      const ids = Array.from(pendingPonyPayloadsRef.current.keys());
      ids.forEach((id) => flushPonyToFirestore(id));
    };
    window.addEventListener('pagehide', flushAllPending);
    return () => {
      window.removeEventListener('pagehide', flushAllPending);
      flushAllPending();
    };
  }, [flushPonyToFirestore]);

  const prevUserUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (authLoading) return;
    const currUid = user?.uid || null;
    if (prevUserUidRef.current && !currUid) {
      pendingPonyTimersRef.current.forEach((timer) => clearTimeout(timer));
      pendingPonyTimersRef.current.clear();
      pendingPonyPayloadsRef.current.clear();
      lastSyncedPonyHashRef.current.clear();
      serverConfirmedPoniesMapRef.current.clear();
      lastAutoConnectSigRef.current = '';
      setIsSimulatingNonAdmin(false);
      setSelectedPonyId(null);
      setFullDetailPonyId(null);
      setIsBulkEditorOpen(false);
      setIsAddModalOpen(false);
      setIsStatusManagerOpen(false);
      setIsAuthModalOpen(false);
      setIsAdminModalOpen(false);
      setIsStoreModalOpen(false);
      setStoreModalPonyId(null);
      setIsThemeSettingsOpen(false);
      setIsRankingsModalOpen(false);
      setBadgePagesMap({});
      setLegacyBadgePagesMap({});
      try {
        localStorage.removeItem('pony_network_onboarding_completed');
      } catch {}
      if (!isPopupMode) {
        setIsOnboardingOpen(true);
      }
    }
    prevUserUidRef.current = currUid;
  }, [user, authLoading, isPopupMode]);

  // Debounced sync helper for /networkState/global (admin-only writes)
  const networkStateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncNetworkStateToFirestore = useCallback((partial: Record<string, unknown>, immediate = false) => {
    if (!user || !authIsAdmin || !db) return;
    const writeNow = () => {
      setDoc(
        doc(db, 'networkState', 'global'),
        stripUndefined({
          ...partial,
          updatedAt: new Date().toISOString(),
          updatedBy: user.uid,
        }),
        { merge: true }
      ).catch((err) => console.warn('Firestore networkState sync error:', err));
    };
    if (immediate) {
      if (networkStateTimerRef.current) clearTimeout(networkStateTimerRef.current);
      writeNow();
      return;
    }
    if (networkStateTimerRef.current) clearTimeout(networkStateTimerRef.current);
    networkStateTimerRef.current = setTimeout(writeNow, 600);
  }, [user, authIsAdmin]);

  // Attach Firestore listeners for shared network collections (real-time cross-user network)
  useEffect(() => {
    if (!db) return;

    const unsubPonies = onSnapshot(
      collection(db, 'ponies'),
      (snap) => {
        if (!snap.empty || !snap.metadata.fromCache) {
          setIsFirestorePoniesReady(true);
        }
        if (snap.empty) {
          if (authIsAdmin && !didMigrateLocalPoniesRef.current && latestPoniesRef.current.length > 0) {
            didMigrateLocalPoniesRef.current = true;
            const batch = writeBatch(db);
            const nowIso = new Date().toISOString();
            latestPoniesRef.current.forEach((p) => {
              const safeId = sanitizeFirestoreId(p.id, 'pony');
              batch.set(
                doc(db, 'ponies', safeId),
                stripUndefined({
                  ...p,
                  id: safeId,
                  lastAccruedDate: p.lastAccruedDate || todayStr,
                  lastAccruedAt: p.lastAccruedAt || nowIso,
                  updatedAt: nowIso,
                })
              );
            });
            batch.commit().catch(() => {});
          } else if (!snap.metadata.fromCache) {
            rawFirestorePoniesMapRef.current.clear();
            serverConfirmedPoniesMapRef.current.clear();
            setServerPoniesSyncTick((t) => t + 1);
            setPonies([]);
          }
          return;
        }
        didMigrateLocalPoniesRef.current = true;
        const nextRawMap = new Map<string, PonyNode>();
        const nextConfirmedMap = new Map<string, PonyNode>();
        const loadedRaw = snap.docs.map((d) => {
          const raw = { id: d.id, ...d.data() } as PonyNode;
          nextRawMap.set(raw.id, raw);
          if (!d.metadata.hasPendingWrites) {
            nextConfirmedMap.set(raw.id, raw);
          } else {
            const prevConfirmed = serverConfirmedPoniesMapRef.current.get(raw.id);
            if (prevConfirmed) nextConfirmedMap.set(raw.id, prevConfirmed);
          }
          const pending = pendingPonyPayloadsRef.current.get(raw.id);
          return pending || raw;
        });
        rawFirestorePoniesMapRef.current = nextRawMap;
        serverConfirmedPoniesMapRef.current = nextConfirmedMap;
        setServerPoniesSyncTick((t) => t + 1);

        if (isFirestoreConnsReadyRef.current && isFirestoreStatusesReadyRef.current) {
          const nowMs = Date.now();
          const { ponies: reconciled } = reconcilePoniesAccrual(
            loadedRaw,
            latestConnectionsRef.current,
            latestStatusesRef.current,
            nowMs
          );
          latestPoniesRef.current = reconciled;
          setPonies(reconciled);
        } else {
          latestPoniesRef.current = loadedRaw;
          setPonies(loadedRaw);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'ponies');
      }
    );

    const unsubConnections = onSnapshot(
      collection(db, 'connections'),
      (snap) => {
        if (!snap.empty || !snap.metadata.fromCache) {
          isFirestoreConnsReadyRef.current = true;
          setIsFirestoreConnsReady(true);
        }
        if (snap.empty) {
          if (authIsAdmin && !didMigrateLocalConnsRef.current && latestConnectionsRef.current.length > 0) {
            didMigrateLocalConnsRef.current = true;
            const batch = writeBatch(db);
            latestConnectionsRef.current.forEach((c) => {
              const safeId = sanitizeFirestoreId(c.id, 'conn');
              batch.set(doc(db, 'connections', safeId), stripUndefined({ ...c, id: safeId }));
            });
            batch.commit().catch(() => {});
          } else if (didMigrateLocalConnsRef.current || !snap.metadata.fromCache) {
            setConnections([]);
          }
          return;
        }
        didMigrateLocalConnsRef.current = true;
        const loaded = snap.docs.map((d) => {
          const data = d.data() as WebConnection;
          return {
            ...data,
            id: d.id,
            startDate: data.startDate || todayStr,
          };
        });
        setConnections(loaded);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'connections');
      }
    );

    const unsubStatuses = onSnapshot(
      collection(db, 'statuses'),
      (snap) => {
        if (!snap.empty || !snap.metadata.fromCache) {
          isFirestoreStatusesReadyRef.current = true;
          setIsFirestoreStatusesReady(true);
        }
        if (snap.empty) {
          if (authIsAdmin && !didSeedStatusesRef.current) {
            didSeedStatusesRef.current = true;
            const seedList = latestStatusesRef.current.length > 0 ? latestStatusesRef.current : DEFAULT_STATUSES;
            const batch = writeBatch(db);
            seedList.forEach((s) => {
              const safeId = sanitizeFirestoreId(s.id, 'status');
              const matchingDefault = DEFAULT_STATUSES.find((d) => d.id === safeId || d.id === s.id);
              const badgeRows = s.badgeRows ?? matchingDefault?.badgeRows ?? [];
              const specialPageContent = s.specialPageContent ?? matchingDefault?.specialPageContent;
              batch.set(doc(db, 'statuses', safeId), stripUndefined({ ...stripBadgePageFields(s), id: safeId }));
              batch.set(
                doc(db, 'badgePages', safeId),
                stripUndefined({
                  id: safeId,
                  badgeRows,
                  ...(specialPageContent ? { specialPageContent } : {}),
                  updatedAt: new Date().toISOString(),
                })
              );
            });
            batch.commit().catch(() => {});
          }
          return;
        }
        didSeedStatusesRef.current = true;
        const legacyExtracted: Record<string, SecretBadgePageData> = {};
        const legacyToMigrate: CustomStatus[] = [];
        const loaded = snap.docs
          .map((d) => {
            const raw = { id: d.id, ...d.data() } as CustomStatus;
            const { badgeRows, specialPageContent } = raw;
            if ((badgeRows && badgeRows.length > 0) || specialPageContent) {
              legacyExtracted[d.id] = {
                ...(badgeRows ? { badgeRows } : {}),
                ...(specialPageContent ? { specialPageContent } : {}),
              };
              legacyToMigrate.push(raw);
            }
            return stripBadgePageFields(raw);
          })
          .sort((a, b) => (a.price || 0) - (b.price || 0) || (a.multiplier || 0) - (b.multiplier || 0));
        setStatuses(loaded);

        if (user) {
          setLegacyBadgePagesMap(legacyExtracted);
        } else {
          setLegacyBadgePagesMap({});
        }

        if (authIsAdmin && legacyToMigrate.length > 0 && !didMigrateLegacyBadgePagesRef.current) {
          didMigrateLegacyBadgePagesRef.current = true;
          const batch = writeBatch(db);
          const nowIso = new Date().toISOString();
          legacyToMigrate.forEach((raw) => {
            const safeId = sanitizeFirestoreId(raw.id, 'status');
            batch.set(
              doc(db, 'badgePages', safeId),
              stripUndefined({
                id: safeId,
                badgeRows: raw.badgeRows || [],
                ...(raw.specialPageContent ? { specialPageContent: raw.specialPageContent } : {}),
                updatedAt: nowIso,
              }),
              { merge: true }
            );
            batch.set(doc(db, 'statuses', safeId), stripUndefined({ ...stripBadgePageFields(raw), id: safeId }));
          });
          batch.commit().catch(() => {});
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'statuses');
      }
    );

    const unsubNetworkState = onSnapshot(
      doc(db, 'networkState', 'global'),
      (snap) => {
        if (!snap.exists()) {
          if (authIsAdmin && !didSeedNetworkStateRef.current) {
            didSeedNetworkStateRef.current = true;
            setDoc(
              doc(db, 'networkState', 'global'),
              stripUndefined({
                headers,
                loveToPowerRatio,
                targetDate,
                archivedLove,
                reservoirDeductions,
                isLayoutLocked,
                updatedAt: new Date().toISOString(),
                updatedBy: user?.uid || 'admin',
              }),
              { merge: true }
            ).catch(() => {});
          }
          return;
        }
        didSeedNetworkStateRef.current = true;
        const data = snap.data() as Record<string, any>;
        if (data.headers) {
          setHeaders((prev) => ({
            ...prev,
            ...data.headers,
            appTitle:
              data.headers.appTitle === 'Pony Love Harvest & Network Matrix'
                ? 'Pony Network'
                : (data.headers.appTitle ?? prev.appTitle),
          }));
        }
        if (typeof data.loveToPowerRatio === 'number') {
          setLoveToPowerRatio(data.loveToPowerRatio);
        }
        if (typeof data.targetDate === 'string' && data.targetDate) {
          setTargetDate(data.targetDate);
        }
        if (typeof data.archivedLove === 'number') {
          setArchivedLove(data.archivedLove);
          try { localStorage.setItem('PONY_APP_ARCHIVED_LOVE', String(data.archivedLove)); } catch {}
        }
        if (typeof data.reservoirDeductions === 'number') {
          setReservoirDeductions(data.reservoirDeductions);
        }
        if (typeof data.isLayoutLocked === 'boolean') {
          setIsLayoutLocked(data.isLayoutLocked);
          try { localStorage.setItem(STORAGE_KEY_LAYOUT_LOCK, String(data.isLayoutLocked)); } catch {}
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'networkState/global');
      }
    );

    return () => {
      unsubPonies();
      unsubConnections();
      unsubStatuses();
      unsubNetworkState();
    };
  }, [user, authIsAdmin, todayStr]);

  // Compute badge status IDs owned/unlocked by the signed-in user's personal ponies
  const ownedBadgeStatusIds = useMemo(() => {
    const owned = new Set<string>();
    if (!user) return owned;
    const sorted = getSortedStatuses(statuses);
    const userPonies = ponies.filter((p) => p.ownerId === user.uid);
    userPonies.forEach((p) => {
      const purchased = p.purchasedBadges || [];
      const acceptedSet = new Set(p.acceptedBadges || []);
      const firstUnacceptedIdx = sorted.findIndex((s) => !acceptedSet.has(s.id));
      const frontierIdx = firstUnacceptedIdx === -1 ? sorted.length - 1 : firstUnacceptedIdx;
      sorted.forEach((s, idx) => {
        const explicitlyOwned =
          purchased.includes(s.id) ||
          (s.badgeIcon ? purchased.includes(s.badgeIcon) : false) ||
          p.status === s.id ||
          p.status === s.name ||
          !s.price ||
          s.price === 0;
        const unlockedWithoutStore =
          !adminSettings.allowExchangeStore &&
          (idx <= frontierIdx || (idx > 0 && acceptedSet.has(sorted[idx - 1].id)));
        if (explicitlyOwned || unlockedWithoutStore) {
          owned.add(s.id);
        }
      });
    });
    return owned;
  }, [user, ponies, statuses, adminSettings.allowExchangeStore]);

  const ownedBadgeIdsKey = useMemo(
    () => Array.from(ownedBadgeStatusIds).sort().join('|'),
    [ownedBadgeStatusIds]
  );

  // Sync owned/unlocked badge IDs into /userSettings/{uid} only after the owning pony is confirmed on the server
  useEffect(() => {
    if (!user || !userSettingsLoaded || !isFirestorePoniesReady || !isFirestoreStatusesReady) return;
    if (badgeUnlockSyncInFlightRef.current) return;

    const missingIds = (ownedBadgeIdsKey ? ownedBadgeIdsKey.split('|') : []).filter(
      (id) => id && !unlockedBadges.includes(id)
    );
    if (missingIds.length === 0) return;

    const confirmedUserPonies = Array.from(serverConfirmedPoniesMapRef.current.values()).filter(
      (p) => p.ownerId === user.uid
    );
    if (confirmedUserPonies.length === 0) return;

    badgeUnlockSyncInFlightRef.current = true;
    void (async () => {
      try {
        if (!adminSettings.allowExchangeStore) {
          await unlockStoreItems({
            badges: missingIds,
            badgeProofPonyId: confirmedUserPonies[0].id,
          });
          return;
        }

        const freeQueue: string[] = [];
        const byPony = new Map<string, string[]>();

        missingIds.forEach((id) => {
          const st = latestStatusesRef.current.find((s) => s.id === id);
          const ownerPony = confirmedUserPonies.find((p) => {
            const purchased = p.purchasedBadges || [];
            return (
              purchased.includes(id) ||
              (st?.badgeIcon ? purchased.includes(st.badgeIcon) : false) ||
              p.status === id ||
              (st ? p.status === st.name : false)
            );
          });
          if (ownerPony) {
            const list = byPony.get(ownerPony.id) || [];
            list.push(id);
            byPony.set(ownerPony.id, list);
          } else if (st && (!st.price || st.price === 0)) {
            freeQueue.push(id);
          }
        });

        for (const [proofPonyId, badges] of byPony.entries()) {
          await unlockStoreItems({ badges, badgeProofPonyId: proofPonyId });
        }
        for (const freeId of freeQueue) {
          await unlockStoreItems({
            badges: [freeId],
            badgeProofPonyId: confirmedUserPonies[0].id,
          });
        }
      } finally {
        badgeUnlockSyncInFlightRef.current = false;
      }
    })();
  }, [
    user,
    userSettingsLoaded,
    isFirestorePoniesReady,
    isFirestoreStatusesReady,
    ownedBadgeIdsKey,
    unlockedBadges,
    adminSettings.allowExchangeStore,
    serverPoniesSyncTick,
    unlockStoreItems,
  ]);

  const authorizedBadgeIdsKey = useMemo(() => {
    if (!user || isAdmin) return '';
    return (ownedBadgeIdsKey ? ownedBadgeIdsKey.split('|') : [])
      .filter((id) => unlockedBadges.includes(id))
      .sort()
      .join('|');
  }, [user, isAdmin, ownedBadgeIdsKey, unlockedBadges]);

  // Scoped Firestore subscription for private /badgePages documents:
  // - Signed-out: never reads badgePages and keeps map empty
  // - Admin: subscribes to badgePages for template management
  // - Signed-in owner: subscribes ONLY to badgePages documents confirmed in userSettings.unlockedBadges
  useEffect(() => {
    if (!user || !db) {
      setBadgePagesMap({});
      setLegacyBadgePagesMap({});
      return;
    }

    if (isAdmin) {
      const unsubAllPages = onSnapshot(
        collection(db, 'badgePages'),
        (snap) => {
          const nextMap: Record<string, SecretBadgePageData> = {};
          snap.docs.forEach((d) => {
            const data = d.data() as SecretBadgePageData;
            nextMap[d.id] = {
              ...(data.badgeRows ? { badgeRows: data.badgeRows } : {}),
              ...(data.specialPageContent ? { specialPageContent: data.specialPageContent } : {}),
            };
          });
          setBadgePagesMap(nextMap);
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, 'badgePages');
        }
      );
      return () => unsubAllPages();
    }

    const ids = authorizedBadgeIdsKey ? authorizedBadgeIdsKey.split('|') : [];
    if (ids.length === 0) {
      setBadgePagesMap({});
      return;
    }

    const unsubs = ids.map((statusId) => {
      const safeId = sanitizeFirestoreId(statusId, 'status');
      return onSnapshot(
        doc(db, 'badgePages', safeId),
        (snap) => {
          setBadgePagesMap((prev) => {
            const next = { ...prev };
            if (snap.exists()) {
              const data = snap.data() as SecretBadgePageData;
              next[statusId] = {
                ...(data.badgeRows ? { badgeRows: data.badgeRows } : {}),
                ...(data.specialPageContent ? { specialPageContent: data.specialPageContent } : {}),
              };
            } else {
              delete next[statusId];
            }
            return next;
          });
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, `badgePages/${safeId}`);
        }
      );
    });

    setBadgePagesMap((prev) => {
      const allowed = new Set(ids);
      const next: Record<string, SecretBadgePageData> = {};
      Object.keys(prev).forEach((k) => {
        if (allowed.has(k)) next[k] = prev[k];
      });
      return next;
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [user, isAdmin, authorizedBadgeIdsKey]);

  const statusesWithBadgePages = useMemo(() => {
    if (!user) {
      return statuses.map(stripBadgePageFields);
    }
    return statuses.map((s) => {
      const canMerge = isAdmin || ownedBadgeStatusIds.has(s.id);
      if (!canMerge) return stripBadgePageFields(s);
      const safeId = sanitizeFirestoreId(s.id, 'status');
      const secret = badgePagesMap[s.id] || badgePagesMap[safeId] || legacyBadgePagesMap[s.id] || legacyBadgePagesMap[safeId];
      if (!secret) return stripBadgePageFields(s);
      return {
        ...s,
        ...(secret.badgeRows ? { badgeRows: secret.badgeRows } : {}),
        ...(secret.specialPageContent ? { specialPageContent: secret.specialPageContent } : {}),
      };
    });
  }, [user, isAdmin, statuses, badgePagesMap, legacyBadgePagesMap, ownedBadgeStatusIds]);

  // Pony Handlers - moving one pony moves only that pony (Firebase Auth required)
  const handleUpdatePony = useCallback((rawUpdatedPony: PonyNode) => {
    if (!user || !db) {
      setIsAuthModalOpen(true);
      return;
    }
    const nowMs = Date.now();
    const prevSelf = latestPoniesRef.current.find((p) => p.id === rawUpdatedPony.id);
    const updatedPony = sanitizePonyPayload(rawUpdatedPony, prevSelf?.name || 'Pony', { trim: false });
    const rateChanged =
      prevSelf &&
      (prevSelf.status !== updatedPony.status ||
        prevSelf.loveRatePerDay !== updatedPony.loveRatePerDay ||
        prevSelf.resonanceMultiplier !== updatedPony.resonanceMultiplier ||
        prevSelf.targetRecipientId !== updatedPony.targetRecipientId ||
        JSON.stringify(prevSelf.loveSplits || []) !== JSON.stringify(updatedPony.loveSplits || []));

    const { ponies: settledPonies, changedPonies } = rateChanged
      ? reconcilePoniesAccrual(latestPoniesRef.current, latestConnectionsRef.current, latestStatusesRef.current, nowMs)
      : { ponies: latestPoniesRef.current, changedPonies: [] as PonyNode[] };

    const settledSelf = settledPonies.find((p) => p.id === updatedPony.id);
    const changedIdSet = new Set(changedPonies.map((c) => c.id));
    const balanceWasEditedDirectly =
      prevSelf &&
      (prevSelf.totalOverallLove !== updatedPony.totalOverallLove ||
        prevSelf.currentLoveTotal !== updatedPony.currentLoveTotal);

    const effectiveUpdatedPony: PonyNode =
      !balanceWasEditedDirectly && settledSelf
        ? {
            ...updatedPony,
            totalOverallLove: settledSelf.totalOverallLove,
            currentLoveTotal: settledSelf.currentLoveTotal,
            lastAccruedDate: settledSelf.lastAccruedDate,
            lastAccruedAt: settledSelf.lastAccruedAt,
          }
        : updatedPony;

    const affectedOthers: PonyNode[] = [];
    const nextPonies = settledPonies.map((p) => {
      if (p.id === effectiveUpdatedPony.id) return effectiveUpdatedPony;
      if (effectiveUpdatedPony.isMainPony && effectiveUpdatedPony.ownerId && p.ownerId === effectiveUpdatedPony.ownerId && p.isMainPony) {
        const cleared = { ...p, isMainPony: false };
        affectedOthers.push(cleared);
        return cleared;
      }
      if (rateChanged && changedIdSet.has(p.id) && (authIsAdmin || p.ownerId === user.uid)) {
        affectedOthers.push(p);
      }
      return p;
    });

    latestPoniesRef.current = nextPonies;
    setPonies(nextPonies);

    const immediateBadgeOrSpendChange =
      !prevSelf ||
      prevSelf.status !== effectiveUpdatedPony.status ||
      (prevSelf.totalLoveSpent ?? 0) !== (effectiveUpdatedPony.totalLoveSpent ?? 0) ||
      JSON.stringify(prevSelf.purchasedBadges || []) !== JSON.stringify(effectiveUpdatedPony.purchasedBadges || []) ||
      JSON.stringify(prevSelf.acceptedBadges || []) !== JSON.stringify(effectiveUpdatedPony.acceptedBadges || []);

    queuePonySync(effectiveUpdatedPony, Boolean(immediateBadgeOrSpendChange || balanceWasEditedDirectly));
    affectedOthers.forEach((other) => queuePonySync(other));
  }, [user, authIsAdmin, queuePonySync]);

  // Group update for multi-selected pony movements (Admin/Signed-in Firebase persistence)
  const handleUpdatePonies = useCallback((updatedPonies: PonyNode[]) => {
    if (!user || !db || !isAdmin) return;
    setPonies(updatedPonies);
    const prevById = new Map(latestPoniesRef.current.map((p) => [p.id, p]));
    updatedPonies.forEach((p) => {
      const old = prevById.get(p.id);
      if (!old || old.x !== p.x || old.y !== p.y) {
        queuePonySync(p);
      }
    });
  }, [user, isAdmin, queuePonySync]);

  const handleUpdateHeaders = useCallback((nextHeaders: EditableHeaders) => {
    if (!isAdmin) return;
    const safeHeaders = sanitizeHeadersPayload(nextHeaders);
    setHeaders(safeHeaders);
    syncNetworkStateToFirestore({ headers: safeHeaders });
  }, [isAdmin, syncNetworkStateToFirestore]);

  const handleToggleLayoutLock = useCallback(() => {
    if (!isAdmin) return;
    setIsLayoutLocked((prev) => {
      const next = !prev;
      try { localStorage.setItem(STORAGE_KEY_LAYOUT_LOCK, String(next)); } catch {}
      syncNetworkStateToFirestore({ isLayoutLocked: next }, true);
      return next;
    });
  }, [isAdmin, syncNetworkStateToFirestore]);

  const handleUpdateStatuses = useCallback((rawNextStatuses: CustomStatus[]) => {
    if (!user || !authIsAdmin || !db) return;
    const nextStatuses = rawNextStatuses.slice(0, 200).map(sanitizeStatusPayload);
    const { ponies: settledPonies, changedPonies } = reconcilePoniesAccrual(
      latestPoniesRef.current,
      latestConnectionsRef.current,
      latestStatusesRef.current,
      Date.now()
    );
    if (changedPonies.length > 0) {
      latestPoniesRef.current = settledPonies;
      setPonies(settledPonies);
      void persistAccruedBalancesToFirestore(settledPonies, true);
    }
    const prevIds = new Set(latestStatusesRef.current.map((s) => s.id));
    setStatuses(nextStatuses.map(stripBadgePageFields));
    setBadgePagesMap((prev) => {
      const nextMap: Record<string, SecretBadgePageData> = {};
      nextStatuses.forEach((s) => {
        const safeId = sanitizeFirestoreId(s.id, 'status');
        const existing = prev[s.id] || prev[safeId];
        if (s.badgeRows !== undefined || s.specialPageContent !== undefined) {
          nextMap[safeId] = {
            ...(s.badgeRows !== undefined ? { badgeRows: s.badgeRows } : {}),
            ...(s.specialPageContent !== undefined ? { specialPageContent: s.specialPageContent } : {}),
          };
        } else if (existing) {
          nextMap[safeId] = existing;
        }
      });
      return nextMap;
    });

    const batch = writeBatch(db);
    const nextIds = new Set<string>();
    const nowIso = new Date().toISOString();
    nextStatuses.forEach((s) => {
      const safeId = sanitizeFirestoreId(s.id, 'status');
      nextIds.add(safeId);
      batch.set(doc(db, 'statuses', safeId), stripUndefined({ ...stripBadgePageFields(s), id: safeId }));
      if (s.badgeRows !== undefined || s.specialPageContent !== undefined) {
        batch.set(
          doc(db, 'badgePages', safeId),
          stripUndefined({
            id: safeId,
            badgeRows: s.badgeRows || [],
            ...(s.specialPageContent ? { specialPageContent: s.specialPageContent } : {}),
            updatedAt: nowIso,
          }),
          { merge: true }
        );
      }
    });
    prevIds.forEach((oldId) => {
      const safeOldId = sanitizeFirestoreId(oldId, 'status');
      if (!nextIds.has(safeOldId)) {
        batch.delete(doc(db, 'statuses', safeOldId));
        batch.delete(doc(db, 'badgePages', safeOldId));
      }
    });
    batch.commit().catch((err) => handleFirestoreError(err, OperationType.WRITE, 'statuses'));
  }, [user, authIsAdmin]);

  const handleUpdateArchivedLove = useCallback((val: number) => {
    if (!isAdmin) return;
    setArchivedLove(val);
    try { localStorage.setItem('PONY_APP_ARCHIVED_LOVE', String(val)); } catch {}
    syncNetworkStateToFirestore({ archivedLove: val }, true);
  }, [isAdmin, syncNetworkStateToFirestore]);

  const handleSyncDailyAccrual = useCallback(async (): Promise<number> => {
    if (!user || !authIsAdmin || !db) return 0;
    const nowMs = Date.now();
    const { ponies: nextPonies, changedPonies } = reconcilePoniesAccrual(
      latestPoniesRef.current,
      latestConnectionsRef.current,
      latestStatusesRef.current,
      nowMs
    );
    if (changedPonies.length === 0) return 0;

    latestPoniesRef.current = nextPonies;
    setPonies(nextPonies);
    const batch = writeBatch(db);
    const nowIso = new Date(nowMs).toISOString();
    changedPonies.forEach((p) => {
      batch.set(
        doc(db, 'ponies', p.id),
        stripUndefined({
          totalOverallLove: p.totalOverallLove ?? 0,
          currentLoveTotal: p.currentLoveTotal ?? 0,
          lastAccruedDate: p.lastAccruedDate || nowIso.split('T')[0],
          lastAccruedAt: p.lastAccruedAt || nowIso,
          updatedAt: nowIso,
        }),
        { merge: true }
      );
      lastPersistedAccrualRef.current.set(p.id, {
        totalOverallLove: p.totalOverallLove ?? 0,
        currentLoveTotal: p.currentLoveTotal ?? 0,
        lastAccruedAt: p.lastAccruedAt || nowIso,
      });
    });
    await batch.commit();
    return changedPonies.length;
  }, [user, authIsAdmin]);

  const handleGiveTreat = useCallback((ponyId: string, rawAmount: number) => {
    if (!isAdmin) return;
    const amount = clampFiniteNumber(rawAmount, 0, FIELD_LIMITS.loveAmountMax, 0);
    if (amount <= 0) {
      setNetworkNotice({ type: 'error', text: 'Treat amount must be a positive finite number.' });
      return;
    }
    
    // Validate treat against reservoir balance
    const totalInflowAccumulated = ponies.reduce((sum, p) => {
      const daily = calculatePonyDailyRate(p, statuses);
      const accum = calculatePonyAccumulatedLove(p, targetDate, statuses, livePulseTick);
      const splits = getNormalizedPonySplits(p, statuses, connections);
      const allocatedDaily = splits.reduce((sum, s) => sum + s.amount, 0);
      const unallocatedDaily = Math.max(0, daily - allocatedDaily);
      const ratio = daily > 0 ? unallocatedDaily / daily : 1;
      return sum + Math.round(accum * ratio);
    }, 0);

    const storePurchasesInflow = ponies.reduce((sum, p) => sum + (p.totalLoveSpent || 0), 0);
    const grossReservoir = totalInflowAccumulated + storePurchasesInflow + archivedLove;
    
    const totalPayoutsAccumulated = ponies.reduce((sum, p) => {
      const daily = calculatePonyDailyRate(p, statuses);
      const splits = getNormalizedPonySplits(p, statuses, connections);
      const unallocatedDaily = Math.max(0, daily - splits.reduce((sum, s) => sum + s.amount, 0));
      const ratio = daily > 0 ? unallocatedDaily / daily : 1;
      const totalInflowAccumulatedPony = Math.round(calculatePonyAccumulatedLove(p, targetDate, statuses, livePulseTick) * ratio);
      const payoutPct = (p.payoutPercentage || 0) / 100;
      return sum + (totalInflowAccumulatedPony * payoutPct);
    }, 0);
    
    const totalTreats = ponies.reduce((sum, p) => sum + (p.treatsReceived || 0), 0);
    const netAccumulated = grossReservoir - totalPayoutsAccumulated - totalTreats;
    
    if (amount > netAccumulated) {
      setNetworkNotice({ type: 'error', text: `Cannot grant treat: insufficient reservoir balance. Available: ${Math.round(netAccumulated)}` });
      return;
    }

    const settled = runTimeBasedAccrual('never') || latestPoniesRef.current;
    const targetPony = settled.find((p) => p.id === ponyId);
    if (targetPony) {
      const baseCurrent =
        targetPony.currentLoveTotal !== undefined
          ? targetPony.currentLoveTotal
          : Math.max(0, (targetPony.totalOverallLove ?? 0) + (targetPony.treatsReceived || 0) - (targetPony.totalLoveSpent || 0));
      const updated = {
        ...targetPony,
        treatsReceived: (targetPony.treatsReceived || 0) + amount,
        currentLoveTotal: baseCurrent + amount,
      };
      const nextPonies = settled.map((p) => (p.id === ponyId ? updated : p));
      latestPoniesRef.current = nextPonies;
      setPonies(nextPonies);
      queuePonySync(updated, true);
    }
    const nextDeductions = reservoirDeductions + amount;
    setReservoirDeductions(nextDeductions);
    syncNetworkStateToFirestore({ reservoirDeductions: nextDeductions }, true);
  }, [isAdmin, ponies, statuses, targetDate, livePulseTick, connections, archivedLove, reservoirDeductions, queuePonySync, syncNetworkStateToFirestore, runTimeBasedAccrual]);

  const handleUpdatePayout = useCallback((ponyId: string, rawPercentage: number) => {
    if (!isAdmin) return;
    const percentage = clampFiniteNumber(rawPercentage, 0, 100, 0);
    
    const currentSum = ponies.reduce((sum, p) => sum + (p.id === ponyId ? 0 : (p.payoutPercentage || 0)), 0);
    if (currentSum + percentage > 100) {
      setNetworkNotice({ type: 'error', text: 'Total payout percentage cannot exceed 100%.' });
      return;
    }

    const targetPony = ponies.find((p) => p.id === ponyId);
    if (targetPony) {
      const updated = { ...targetPony, payoutPercentage: percentage };
      setPonies((prev) => prev.map((p) => (p.id === ponyId ? updated : p)));
      queuePonySync(updated);
    }
  }, [isAdmin, ponies, queuePonySync]);

  const handleTogglePonyAdmin = useCallback((ponyId: string, isPonyAdmin: boolean) => {
    if (!isAdmin) return;
    const targetPony = ponies.find((p) => p.id === ponyId);
    if (targetPony) {
      const updated = { ...targetPony, isAdmin: isPonyAdmin };
      setPonies((prev) => prev.map((p) => (p.id === ponyId ? updated : p)));
      queuePonySync(updated, true);
    }
  }, [isAdmin, ponies, queuePonySync]);

  const handleOpenAdminPopup = useCallback((
    type: AdminActionType, 
    title: string, 
    message: string, 
    confirmLabel: string, 
    onConfirm: (val?: any) => void,
    entityName?: string
  ) => {
    setAdminPopup({
      isOpen: true,
      type,
      title,
      message,
      confirmLabel,
      onConfirm,
      entityName
    });
  }, []);

  const handleDeletePony = useCallback((id: string) => {
    if (!isAdmin) {
      setNetworkNotice({ type: 'error', text: 'Deletion is restricted to administrators.' });
      return;
    }
    const targetPony = ponies.find(p => p.id === id);
    if (!targetPony) return;

    if (targetPony.isOriginalAdmin) {
      handleOpenAdminPopup(
        'delete',
        'Protected Admin Node',
        `The pony "${targetPony.name}" is designated as the original network administrator and cannot be deleted.`,
        'Understood',
        () => {}
      );
      return;
    }

    handleOpenAdminPopup(
      'delete',
      'Confirm Deletion',
      `Are you sure you want to delete pony "${targetPony.name}"? This will archive their accumulated love and remove all relationship links.`,
      'Permanently Delete',
      () => {
        const ponyAccum = calculatePonyAccumulatedLove(targetPony, targetDate, statuses, livePulseTick);
        setArchivedLove(prev => {
          const next = prev + ponyAccum;
          try { localStorage.setItem('PONY_APP_ARCHIVED_LOVE', String(next)); } catch {}
          syncNetworkStateToFirestore({ archivedLove: next }, true);
          return next;
        });

        const modifiedPonies: PonyNode[] = [];
        setPonies((prev) =>
          prev
            .filter((p) => p.id !== id)
            .map((p) => {
              const filteredSplits = (p.loveSplits || []).filter(s => s.recipientId !== id);
              const splitRemoved = (p.loveSplits || []).length !== filteredSplits.length || p.targetRecipientId === id;
              const updated = {
                ...p,
                loveSplits: filteredSplits,
                targetRecipientId: p.targetRecipientId === id ? null : p.targetRecipientId,
              };
              if (splitRemoved) modifiedPonies.push(updated);
              return updated;
            })
        );
        const removedConnIds = connections
          .filter((c) => c.source === id || c.target === id)
          .map((c) => c.id);
        setConnections((prev) =>
          prev.filter((c) => c.source !== id && c.target !== id)
        );
        if (user && db) {
          deleteDoc(doc(db, 'ponies', id)).catch((err) => handleFirestoreError(err, OperationType.DELETE, `ponies/${id}`));
          removedConnIds.forEach((cid) => {
            deleteDoc(doc(db, 'connections', cid)).catch(() => {});
          });
          modifiedPonies.forEach((mp) => queuePonySync(mp, true));
        }
        if (selectedPonyId === id) setSelectedPonyId(null);
        if (fullDetailPonyId === id) setFullDetailPonyId(null);
      },
      targetPony.name
    );
  }, [ponies, connections, targetDate, statuses, livePulseTick, selectedPonyId, fullDetailPonyId, isAdmin, handleOpenAdminPopup, user, syncNetworkStateToFirestore, queuePonySync]);

  const userOwnedPonies = useMemo(() => {
    if (!user) return [];
    return ponies.filter((p) => p.ownerId === user.uid);
  }, [ponies, user]);

  const currentUserPony = useMemo(() => {
    if (!user) return null;
    return userOwnedPonies.find((p) => p.isMainPony) || userOwnedPonies[0] || null;
  }, [user, userOwnedPonies]);

  const maxAllowedPonies = Math.max(1, adminSettings.maxPoniesPerUser || 1);
  const effectiveOwnedCount = isSimulatingNonAdmin
    ? Math.max(userOwnedPonies.length, currentUserPony ? 1 : 0)
    : userOwnedPonies.length;

  const canUserAddPony = useMemo(() => {
    if (isAdmin) return true;
    if (effectiveOwnedCount === 0) return true;
    return Boolean(adminSettings.allowUserAddPony && effectiveOwnedCount < maxAllowedPonies);
  }, [isAdmin, effectiveOwnedCount, adminSettings.allowUserAddPony, maxAllowedPonies]);

  const handleAddPony = useCallback(
    (rawNewPony: PonyNode, connectToId?: string, connType: ConnectionType = 'friendship') => {
      if (!canUserAddPony) return;
      if (!user || !db) {
        setIsAuthModalOpen(true);
        return;
      }
      const newPony = sanitizePonyPayload(rawNewPony, 'New Pony');
      const safeId = sanitizeFirestoreId(newPony.id, 'pony');
      const effectiveOwnerId = newPony.ownerId || user.uid;
      const effectiveOwnerName = sanitizeText(newPony.ownerName || user.displayName || 'Community Member', FIELD_LIMITS.displayName) || 'Community Member';
      const isFirst = latestPoniesRef.current.length === 0;
      const hasExistingOwnedPony = latestPoniesRef.current.some((p) => p.ownerId === effectiveOwnerId);
      const nowIso = new Date().toISOString();
      const nowDate = nowIso.split('T')[0];
      const ponyWithRole: PonyNode = {
        ...newPony,
        id: safeId,
        isOriginalAdmin: isFirst,
        isMainPony: newPony.isMainPony !== undefined ? newPony.isMainPony : !hasExistingOwnedPony,
        ownerId: effectiveOwnerId,
        ownerName: effectiveOwnerName,
        startDate: sanitizeDateString(newPony.startDate, targetDate || nowDate),
        totalOverallLove: newPony.totalOverallLove ?? 0,
        currentLoveTotal: newPony.currentLoveTotal ?? 0,
        lastAccruedDate: newPony.lastAccruedDate || nowDate,
        lastAccruedAt: newPony.lastAccruedAt || nowIso,
      };

      let resolvedX = ponyWithRole.x;
      let resolvedY = ponyWithRole.y;
      if (!addPonyInitialPos) {
        try {
          const savedLayout = localStorage.getItem('pony_network_active_layout') as NetworkLayoutType | null;
          let savedPosMap: Record<string, { x: number; y: number }> = {};
          const rawPos = localStorage.getItem('pony_network_custom_layout_positions');
          if (rawPos) {
            const parsed = JSON.parse(rawPos);
            if (parsed && typeof parsed === 'object') savedPosMap = parsed;
          }
          const layoutType: NetworkLayoutType =
            savedLayout && ['hierarchy', 'circular', 'web', 'grid', 'firstLayer', 'custom'].includes(savedLayout)
              ? savedLayout
              : Object.keys(savedPosMap).length > 0
                ? 'custom'
                : 'grid';
          const candidateList = [...latestPoniesRef.current, ponyWithRole];
          const arranged = computeNetworkLayoutPositions({
            ponies: candidateList,
            connections: latestConnectionsRef.current,
            layoutType,
            currentUserId: user.uid,
            savedCustomPositions: savedPosMap,
            preservePositionIds: new Set(latestPoniesRef.current.map((p) => p.id)),
          });
          if (arranged[safeId]) {
            resolvedX = arranged[safeId].x;
            resolvedY = arranged[safeId].y;
          }
        } catch {}
      }
      const positionedPony: PonyNode = {
        ...ponyWithRole,
        x: resolvedX,
        y: resolvedY,
      };

      const nextPoniesList = [...latestPoniesRef.current, positionedPony];
      latestPoniesRef.current = nextPoniesList;
      setPonies(nextPoniesList);
      const firestoreDoc = authIsAdmin
        ? positionedPony
        : {
            ...positionedPony,
            isOriginalAdmin: false,
            isAdmin: false,
          };
      const ponyWritePromise = setDoc(
        doc(db, 'ponies', safeId),
        stripUndefined({ ...firestoreDoc, updatedAt: nowIso })
      ).catch((err) => {
        console.error('Firestore add pony error:', err);
      });

      if (connectToId) {
        const connId = sanitizeFirestoreId(`conn-${safeId}-${connectToId}-${Date.now().toString().slice(-4)}`, 'conn');
        const newConn: WebConnection = {
          id: connId,
          source: safeId,
          target: connectToId,
          connectionType: connType,
          strength: 3,
          startDate: targetDate || nowDate,
        };
        setConnections((prev) => [...prev, newConn]);
        void ponyWritePromise.then(() =>
          setDoc(doc(db, 'connections', connId), stripUndefined(newConn)).catch((err) => {
            console.error('Firestore initial connection error:', err);
          })
        );
      }
      setSelectedPonyId(safeId);
      setFullDetailPonyId(safeId);
    },
    [canUserAddPony, user, authIsAdmin, targetDate, addPonyInitialPos]
  );

  // Connection Handlers (Firebase Auth required)
  const handleCreateConnection = useCallback(
    (sourceId: string, targetId: string, type: ConnectionType = 'friendship') => {
      if (!user || !db) {
        setIsAuthModalOpen(true);
        return;
      }
      if (sourceId === targetId) return;

      const userPonyIds = new Set(ponies.filter(p => p.ownerId === user.uid).map(p => p.id));
      const isMyPonyInvolved = userPonyIds.has(sourceId) || userPonyIds.has(targetId);

      if (!isAdmin && !isMyPonyInvolved) {
        console.warn("Connections can only be established with at least one owned pony.");
        return;
      }

      const exists = connections.some(
        (c) =>
          (c.source === sourceId && c.target === targetId) ||
          (c.source === targetId && c.target === sourceId)
      );
      if (exists) return;

      const settled = runTimeBasedAccrual('never');
      if (settled && settled.length > 0) {
        void persistAccruedBalancesToFirestore(settled, true);
      }

      const connId = sanitizeFirestoreId(`conn-${sourceId}-${targetId}-${Date.now().toString().slice(-4)}`, 'conn');
      const newConn: WebConnection = sanitizeConnectionPayload({
        id: connId,
        source: sourceId,
        target: targetId,
        connectionType: type,
        strength: 3,
        startDate: new Date().toISOString().split('T')[0],
      });
      setConnections((prev) => [...prev, newConn]);
      setDoc(doc(db, 'connections', connId), stripUndefined(newConn)).catch((err) => {
        console.warn('Firestore create connection error:', err);
      });
    },
    [connections, user, ponies, isAdmin, runTimeBasedAccrual, persistAccruedBalancesToFirestore]
  );

  const handleDeleteConnection = useCallback((connId: string) => {
    if (!user || !db) {
      setIsAuthModalOpen(true);
      return;
    }
    const { ponies: settledPonies } = reconcilePoniesAccrual(
      latestPoniesRef.current,
      latestConnectionsRef.current,
      latestStatusesRef.current,
      Date.now()
    );
    const connToDelete = latestConnectionsRef.current.find((c) => c.id === connId);
    setConnections((prevConns) => prevConns.filter((c) => c.id !== connId));

    if (connToDelete) {
      const modifiedPonies: PonyNode[] = [];
      const nextPonies = settledPonies.map((p) => {
        if (p.id === connToDelete.source || p.id === connToDelete.target) {
          const otherId = p.id === connToDelete.source ? connToDelete.target : connToDelete.source;
          const updatedSplits = (p.loveSplits || []).filter((s) => s.recipientId !== otherId);
          const updated: PonyNode = {
            ...p,
            loveSplits: updatedSplits.length > 0 ? updatedSplits : undefined,
            targetRecipientId: p.targetRecipientId === otherId ? null : p.targetRecipientId,
          };
          modifiedPonies.push(updated);
          return updated;
        }
        return p;
      });
      latestPoniesRef.current = nextPonies;
      setPonies(nextPonies);
      modifiedPonies.forEach((mp) => queuePonySync(mp, true));
    }

    deleteDoc(doc(db, 'connections', connId)).catch((err) => {
      console.warn('Firestore delete connection error:', err);
    });
  }, [user, queuePonySync]);

  // Navigate directly to a registered pony profile when opened from the Pony Friends bookmarklet (?pony=... or ?ponyName=...)
  const handledDeepLinkRef = useRef(false);
  useEffect(() => {
    if (handledDeepLinkRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ponyIdParam = params.get('pony')?.trim();
    const ponyNameParam = params.get('ponyName')?.trim();
    if (!ponyIdParam && !ponyNameParam) return;
    if (ponies.length === 0) {
      if (isFirestorePoniesReady) {
        setDeepLinkNotFound(true);
      }
      return;
    }

    const normalizedName = ponyNameParam?.toLowerCase();
    const matched = ponies.find(
      (p) =>
        (ponyIdParam && p.id === ponyIdParam) ||
        (normalizedName && p.name.trim().toLowerCase() === normalizedName)
    );
    if (!matched) {
      if (isFirestorePoniesReady) {
        setDeepLinkNotFound(true);
      }
      return;
    }

    setDeepLinkNotFound(false);
    handledDeepLinkRef.current = true;
    setSelectedPonyId(matched.id);
    setFullDetailPonyId(matched.id);
    setDestinationScope(matched.id);
    setCenterTrigger(Date.now());
    setIsOnboardingOpen(false);

    params.delete('pony');
    params.delete('ponyName');
    params.delete('popup');
    const nextQuery = params.toString();
    const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
  }, [ponies, isFirestorePoniesReady]);

  // Keep server registered ponies directory, connected IDs, and theme fresh for the Pony Friends bookmarklet
  const lastSyncedDirectorySigRef = useRef('');
  const syncPoniesBackoffUntilRef = useRef(0);
  useEffect(() => {
    if (isPopupMode || !hasBackendSyncServer()) return;
    if (!user || !isFirestorePoniesReady || !isFirestoreConnsReady) return;
    if (Date.now() < syncPoniesBackoffUntilRef.current) return;

    const effectiveSourcePonyId =
      currentUserPony?.id || ponies.find((p) => p.ownerId === user.uid)?.id || '';

    const connectedPonyIds = effectiveSourcePonyId
      ? Array.from(
          new Set(
            connections
              .map((c) =>
                c.source === effectiveSourcePonyId && c.target !== effectiveSourcePonyId
                  ? c.target
                  : c.target === effectiveSourcePonyId && c.source !== effectiveSourcePonyId
                    ? c.source
                    : ''
              )
              .filter(Boolean)
          )
        )
      : [];

    if (typeof window !== 'undefined' && window.opener && effectiveSourcePonyId) {
      try {
        window.opener.postMessage(
          {
            type: 'PONY_NETWORK_CONNECTIONS_SYNC',
            sourcePonyId: effectiveSourcePonyId,
            ponies: ponies.map((p) => ({ id: p.id, name: p.name })),
            connectedPonyIds,
          },
          '*'
        );
      } catch {}
    }
    const syncTheme = {
      bgColor: theme.bgColor,
      textColor: theme.textColor,
      borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor,
      borderHoverColor: theme.transparentAllBorders ? 'transparent' : theme.borderHoverColor,
      buttonColor: theme.buttonColor,
      buttonTextColor: theme.buttonTextColor,
      bookmarkletBgOpacity: typeof theme.bookmarkletBgOpacity === 'number' ? theme.bookmarkletBgOpacity : 1,
      bookmarkletTransparentBorders: Boolean(theme.bookmarkletTransparentBorders || theme.transparentAllBorders),
    };
    const scopedDailyGifts: Record<string, string> = {};
    Object.entries(dailyFreeGifts || {}).forEach(([k, v]) => {
      if (typeof v === 'string' && v) {
        scopedDailyGifts[k] = v;
        if (k.includes('__')) {
          const targetId = k.split('__')[1];
          if (targetId) scopedDailyGifts[targetId] = v;
        }
      }
    });
    const sig = [
      user.uid,
      ponies.map((p) => `${p.id}:${p.name}:${p.species}:${p.element}:${p.ownerName || ''}`).join('|'),
      connectedPonyIds.join(','),
      JSON.stringify(scopedDailyGifts),
      JSON.stringify(syncTheme),
    ].join('::');
    if (sig === lastSyncedDirectorySigRef.current) return;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const summary = ponies.slice(0, FIELD_LIMITS.importMaxItems).map((p) => {
            const safeImg = sanitizeImageSrc(p.avatarIcon);
            const cleanAvatar =
              safeImg && !safeImg.toLowerCase().startsWith('data:')
                ? safeImg.slice(0, 512)
                : p.avatarIcon &&
                    !p.avatarIcon.trim().toLowerCase().startsWith('data:') &&
                    !p.avatarIcon.trim().toLowerCase().startsWith('javascript:')
                  ? sanitizeText(p.avatarIcon, FIELD_LIMITS.emoticon) || '💖'
                  : '💖';
            return {
              id: p.id,
              name: p.name,
              species: p.species,
              element: p.element,
              avatarIcon: cleanAvatar,
              ownerName: p.ownerName || '',
            };
          });
          const idToken = await user.getIdToken();
          const res = await fetch('/api/sync-ponies', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              sourcePonyId: currentUserPony?.id || '',
              ponies: summary,
              connectedPonyIds,
              dailyFreeGifts: scopedDailyGifts,
              theme: syncTheme,
            }),
          });
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            lastSyncedDirectorySigRef.current = sig;
          } else {
            // Avoid hammering /api/sync-ponies on static hosting (GitHub Pages) where no Express server runs
            syncPoniesBackoffUntilRef.current = Date.now() + 300_000;
          }
        } catch {
          syncPoniesBackoffUntilRef.current = Date.now() + 300_000;
        }
      })();
    }, 800);

    return () => clearTimeout(timer);
  }, [isPopupMode, user, isFirestorePoniesReady, isFirestoreConnsReady, ponies, connections, currentUserPony, dailyFreeGifts, theme]);

  // Automatically connect registered ponies & apply daily free gifts confirmed via the Pony Friends bookmarklet
  const handleCreateConnectionRef = useRef(handleCreateConnection);
  handleCreateConnectionRef.current = handleCreateConnection;
  const handleDeleteConnectionRef = useRef(handleDeleteConnection);
  handleDeleteConnectionRef.current = handleDeleteConnection;
  const handleUpdatePonyRef = useRef(handleUpdatePony);
  handleUpdatePonyRef.current = handleUpdatePony;
  const dailyFreeGiftsRef = useRef(dailyFreeGifts);
  dailyFreeGiftsRef.current = dailyFreeGifts;
  const recordDailyFreeGiftRef = useRef(recordDailyFreeGift);
  recordDailyFreeGiftRef.current = recordDailyFreeGift;

  useEffect(() => {
    if (!hasBackendSyncServer()) return;
    if (!user || !isFirestorePoniesReady || !isFirestoreConnsReady) return;

    let cancelled = false;
    let inFlight = false;
    let pollTimerId: ReturnType<typeof setTimeout> | null = null;
    let consecutiveServerMisses = 0;
    const processedKey = `pony_friends_processed_${user.uid}`;

    const readProcessedSet = (): Set<string> => {
      try {
        const raw = localStorage.getItem(processedKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return new Set(parsed.filter((x): x is string => typeof x === 'string'));
        }
      } catch {
        // Ignore storage errors
      }
      return new Set();
    };

    const writeProcessedSet = (set: Set<string>) => {
      try {
        const arr = Array.from(set).slice(-300);
        localStorage.setItem(processedKey, JSON.stringify(arr));
      } catch {
        // Ignore storage errors
      }
    };

    const scheduleNextPoll = (delayMs: number) => {
      if (cancelled) return;
      if (pollTimerId) clearTimeout(pollTimerId);
      pollTimerId = setTimeout(() => {
        if (typeof document === 'undefined' || !document.hidden) {
          void syncPendingFriends();
        } else {
          scheduleNextPoll(delayMs);
        }
      }, delayMs);
    };

    const syncPendingFriends = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      let serverResponded = false;
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/pony-friends/pending', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json') || cancelled) {
          consecutiveServerMisses += 1;
          return;
        }
        serverResponded = true;
        consecutiveServerMisses = 0;

        const data = (await res.json()) as {
          events?: Array<{
            id: string;
            sourcePonyId?: string;
            username: string;
            targetPonyId?: string;
            color?: string;
          }>;
          giftEvents?: Array<{
            id: string;
            sourcePonyId?: string;
            targetPonyId?: string;
            username?: string;
            amount?: number;
            dateStr?: string;
          }>;
        };
        const events = Array.isArray(data.events) ? data.events : [];
        const giftEvents = Array.isArray(data.giftEvents) ? data.giftEvents : [];
        if ((events.length === 0 && giftEvents.length === 0) || cancelled) return;

        const currentPonies = latestPoniesRef.current;
        const currentConns = latestConnectionsRef.current;

        const processedSet = readProcessedSet();
        const existingPairs = new Set(
          currentConns.map((c) => [c.source, c.target].sort().join('--'))
        );
        const ackIds: string[] = [];
        const ackGiftIds: string[] = [];

        for (const ev of events) {
          if (!ev || !ev.id) continue;

          // Strictly verify the source pony belongs to the currently authenticated user (never auto-connect someone else's pony)
          const sourcePony = (ev.sourcePonyId
            ? currentPonies.find((p) => p.id === ev.sourcePonyId && p.ownerId === user.uid)
            : undefined) || (currentUserPony?.ownerId === user.uid ? currentUserPony : undefined) || currentPonies.find((p) => p.ownerId === user.uid);

          if (!sourcePony) {
            ackIds.push(ev.id);
            continue;
          }

          const normalizedUsername = (ev.username || '').trim().toLowerCase();
          const matchedTarget = ev.targetPonyId
            ? currentPonies.find((p) => p.id === ev.targetPonyId)
            : (normalizedUsername
                ? currentPonies.find((p) => p.name.trim().toLowerCase() === normalizedUsername)
                : undefined);

          if (!matchedTarget || matchedTarget.id === sourcePony.id) {
            ackIds.push(ev.id);
            continue;
          }

          if (ev.color === '#remove#') {
            const pairKey = [sourcePony.id, matchedTarget.id].sort().join('--');
            const conn = currentConns.find(
              (c) =>
                (c.source === sourcePony.id && c.target === matchedTarget.id) ||
                (c.target === sourcePony.id && c.source === matchedTarget.id)
            );
            if (conn) {
              handleDeleteConnectionRef.current(conn.id);
              existingPairs.delete(pairKey);
            }
            ackIds.push(ev.id);
            continue;
          }

          if (!processedSet.has(ev.id)) {
            const pairKey = [sourcePony.id, matchedTarget.id].sort().join('--');
            if (!existingPairs.has(pairKey)) {
              existingPairs.add(pairKey);
              handleCreateConnectionRef.current(sourcePony.id, matchedTarget.id, 'friendship');
            }
            processedSet.add(ev.id);
          }

          ackIds.push(ev.id);
        }

        for (const gev of giftEvents) {
          if (!gev || !gev.id) continue;
          const processedGiftId = `gift:${gev.id}`;

          const giftSourcePony: PonyNode | undefined =
            (gev.sourcePonyId
              ? currentPonies.find((p) => p.id === gev.sourcePonyId && p.ownerId === user.uid)
              : undefined) ||
            (currentUserPony?.ownerId === user.uid ? currentUserPony : undefined) ||
            currentPonies.find((p) => p.ownerId === user.uid);

          const normalizedGiftUsername = (gev.username || '').trim().toLowerCase();
          const giftTargetPony: PonyNode | undefined = gev.targetPonyId
            ? currentPonies.find((p) => p.id === gev.targetPonyId && (!giftSourcePony || p.id !== giftSourcePony.id))
            : currentPonies.find(
                (p) =>
                  (!giftSourcePony || p.id !== giftSourcePony.id) &&
                  (!normalizedGiftUsername || p.name.trim().toLowerCase() === normalizedGiftUsername)
              );

          if (!giftTargetPony) {
            ackGiftIds.push(gev.id);
            continue;
          }

          const effectiveSourceId: string = giftSourcePony?.id || gev.sourcePonyId || `user_${user.uid}`;
          const dateKey = gev.dateStr || new Date().toISOString().split('T')[0];
          const mapKey = `${effectiveSourceId}__${giftTargetPony.id}`;
          const legacyKey = `pony_free_gift_${effectiveSourceId}_${giftTargetPony.id}`;
          let alreadyGiftedToday = dailyFreeGiftsRef.current[mapKey] === dateKey;
          if (!alreadyGiftedToday) {
            try {
              alreadyGiftedToday = localStorage.getItem(legacyKey) === dateKey;
            } catch {}
          }

          if (!processedSet.has(processedGiftId) && !alreadyGiftedToday) {
            const rawDoc = rawFirestorePoniesMapRef.current.get(giftTargetPony.id);
            const baseOverall = Math.max(giftTargetPony.totalOverallLove ?? 0, rawDoc?.totalOverallLove ?? 0);
            const exactCurrent =
              giftTargetPony.currentLoveTotal !== undefined
                ? giftTargetPony.currentLoveTotal
                : Math.max(
                    0,
                    baseOverall + (giftTargetPony.treatsReceived || 0) - (giftTargetPony.totalLoveSpent || 0)
                  );
            const baseCurrent = Math.max(exactCurrent, rawDoc?.currentLoveTotal ?? 0);
            const freeAmount = typeof gev.amount === 'number' && gev.amount > 0 ? gev.amount : 100;

            const updatedTarget: PonyNode = {
              ...giftTargetPony,
              totalOverallLove: baseOverall + freeAmount,
              currentLoveTotal: baseCurrent + freeAmount,
            };
            handleUpdatePonyRef.current(updatedTarget);
            queuePonySync(updatedTarget, true);

            dailyFreeGiftsRef.current = {
              ...dailyFreeGiftsRef.current,
              [mapKey]: dateKey,
              [giftTargetPony.id]: dateKey,
            };
            recordDailyFreeGiftRef.current(effectiveSourceId, giftTargetPony.id, dateKey);
            try {
              localStorage.setItem(legacyKey, dateKey);
              localStorage.setItem(`pony_free_gift_${giftTargetPony.id}`, dateKey);
              if (giftSourcePony) {
                localStorage.setItem(`pony_free_gift_${giftSourcePony.id}_${giftTargetPony.id}`, dateKey);
              }
            } catch {}
            processedSet.add(processedGiftId);
          }

          ackGiftIds.push(gev.id);
        }

        if (ackIds.length > 0 || ackGiftIds.length > 0) {
          writeProcessedSet(processedSet);
          await fetch('/api/pony-friends/ack', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ ids: ackIds, giftIds: ackGiftIds }),
          }).catch(() => {});
        }
      } catch {
        consecutiveServerMisses += 1;
      } finally {
        inFlight = false;
        if (!cancelled) {
          if (serverResponded) {
            scheduleNextPoll(5000);
          } else if (consecutiveServerMisses < 2) {
            scheduleNextPoll(30000);
          }
          // If 2+ consecutive 404/non-JSON misses (e.g. GitHub Pages static build), pause interval polling until focus/visibility
        }
      }
    };

    void syncPendingFriends();

    const handleFocus = () => {
      if (pollTimerId) clearTimeout(pollTimerId);
      void syncPendingFriends();
    };
    const handleVisibility = () => {
      if (!document.hidden) {
        if (pollTimerId) clearTimeout(pollTimerId);
        void syncPendingFriends();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      if (pollTimerId) clearTimeout(pollTimerId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, currentUserPony, isFirestorePoniesReady, isFirestoreConnsReady]);

  const handleResetNetwork = useCallback(async () => {
    if (!user || !authIsAdmin || !db) return;
    setPonies(INITIAL_PONIES);
    setConnections(INITIAL_CONNECTIONS);
    setStatuses(DEFAULT_STATUSES.map(stripBadgePageFields));
    setArchivedLove(0);
    setReservoirDeductions(0);
    try {
      localStorage.setItem('PONY_APP_ARCHIVED_LOVE', '0');
      localStorage.setItem(STORAGE_KEY_DEDUCTIONS, '0');
    } catch {}

    didMigrateLocalPoniesRef.current = true;
    didMigrateLocalConnsRef.current = true;
    didSeedStatusesRef.current = true;

    try {
      const [poniesSnap, connsSnap, statusesSnap, badgePagesSnap] = await Promise.all([
        getDocs(collection(db, 'ponies')),
        getDocs(collection(db, 'connections')),
        getDocs(collection(db, 'statuses')),
        getDocs(collection(db, 'badgePages')),
      ]);
      const batch = writeBatch(db);
      poniesSnap.docs.forEach((d) => batch.delete(d.ref));
      connsSnap.docs.forEach((d) => batch.delete(d.ref));
      statusesSnap.docs.forEach((d) => batch.delete(d.ref));
      badgePagesSnap.docs.forEach((d) => batch.delete(d.ref));
      DEFAULT_STATUSES.forEach((s) => {
        batch.set(doc(db, 'statuses', s.id), stripUndefined(stripBadgePageFields(s)));
        batch.set(
          doc(db, 'badgePages', s.id),
          stripUndefined({
            id: s.id,
            badgeRows: s.badgeRows || [],
            ...(s.specialPageContent ? { specialPageContent: s.specialPageContent } : {}),
            updatedAt: new Date().toISOString(),
          })
        );
      });
      batch.set(
        doc(db, 'networkState', 'global'),
        stripUndefined({
          archivedLove: 0,
          reservoirDeductions: 0,
          updatedAt: new Date().toISOString(),
          updatedBy: user.uid,
        }),
        { merge: true }
      );
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'reset-network');
    }
  }, [user, authIsAdmin]);

  // Export / Import (Strictly locked behind Admin Controls)
  const handleExportData = () => {
    if (!isAdmin) return;
    const data = {
      version: 5,
      exportedAt: new Date().toISOString(),
      ponies,
      connections,
      statuses: statusesWithBadgePages,
      headers,
      loveToPowerRatio,
      targetDate,
      destinationScope,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pony-love-network-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) {
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > FIELD_LIMITS.importMaxBytes) {
      setNetworkNotice({ type: 'error', text: 'Import file exceeds the 2 MB maximum size limit.' });
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setNetworkNotice({ type: 'error', text: 'Failed to read selected JSON file.' });
    };
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!json || typeof json !== 'object' || Array.isArray(json)) {
          setNetworkNotice({ type: 'error', text: 'Invalid network export structure.' });
          return;
        }
        if (json.ponies && Array.isArray(json.ponies)) {
          const sanitizedPonies = (json.ponies as PonyNode[])
            .slice(0, FIELD_LIMITS.importMaxItems)
            .filter((p) => p && typeof p === 'object')
            .map((p) => {
              const safeId = sanitizeFirestoreId(String(p.id || ''), 'pony');
              return sanitizePonyPayload({ ...p, id: safeId, ownerId: sanitizeText(p.ownerId, 128) || user?.uid }, 'Pony');
            });
          setPonies(sanitizedPonies);
          if (user && authIsAdmin && db) {
            const batch = writeBatch(db);
            sanitizedPonies.forEach((p) => {
              batch.set(doc(db, 'ponies', p.id), stripUndefined({ ...p, ownerId: p.ownerId || user.uid }), { merge: true });
            });
            batch.commit().catch(() => {});
          }
        }
        if (json.connections && Array.isArray(json.connections)) {
          const sanitizedConns = (json.connections as WebConnection[])
            .slice(0, FIELD_LIMITS.importMaxItems)
            .filter((c) => c && typeof c === 'object')
            .map((c) => {
              const safeId = sanitizeFirestoreId(String(c.id || ''), 'conn');
              return sanitizeConnectionPayload({ ...c, id: safeId });
            });
          setConnections(sanitizedConns);
          if (user && authIsAdmin && db) {
            const batch = writeBatch(db);
            sanitizedConns.forEach((c) => {
              batch.set(doc(db, 'connections', c.id), stripUndefined(c), { merge: true });
            });
            batch.commit().catch(() => {});
          }
        }
        if (json.statuses && Array.isArray(json.statuses)) {
          handleUpdateStatuses((json.statuses as CustomStatus[]).slice(0, 200));
        }
        if (json.headers && typeof json.headers === 'object' && !Array.isArray(json.headers)) {
          handleUpdateHeaders(json.headers as EditableHeaders);
        }
        if (json.loveToPowerRatio !== undefined) {
          const safeRatio = clampFiniteNumber(json.loveToPowerRatio, 0.01, 10000, 3.5);
          setLoveToPowerRatio(safeRatio);
          syncNetworkStateToFirestore({ loveToPowerRatio: safeRatio }, true);
        }
        if (typeof json.targetDate === 'string' && json.targetDate) {
          const safeDate = sanitizeDateString(json.targetDate, todayStr);
          setTargetDate(safeDate);
          syncNetworkStateToFirestore({ targetDate: safeDate }, true);
        }
        if (typeof json.destinationScope === 'string' && json.destinationScope) {
          setDestinationScope(sanitizeText(json.destinationScope, 128) || 'all');
        }
        setNetworkNotice({ type: 'success', text: 'Network data imported and sanitized successfully!' });
      } catch {
        setNetworkNotice({ type: 'error', text: 'Invalid JSON file format.' });
      }
    };
    reader.readAsText(file);
  };

  const fullDetailPony = useMemo(() => {
    return ponies.find((p) => p.id === fullDetailPonyId) || null;
  }, [ponies, fullDetailPonyId]);

  const handleOpenPersonalProfile = useCallback(() => {
    if (!user) {
      setIsOnboardingOpen(true);
      return;
    }
    const userPony = getUserMainPony(ponies, user.uid);
    if (!userPony) {
      setIsOnboardingOpen(true);
    } else {
      setSelectedPonyId(userPony.id);
      setFullDetailPonyId(userPony.id);
    }
  }, [user, ponies]);

  const handleCloseFullDetail = useCallback(() => {
    setFullDetailPonyId(null);
    if (isPopupMode) {
      if (typeof window !== 'undefined') {
        window.close();
      }
      setIsPopupMode(false);
    }
  }, [isPopupMode]);

  const handleSendLoveTransfer = useCallback(async (senderPony: PonyNode, recipientPony: PonyNode, amount: number) => {
    if (!user || !db || amount <= 0 || senderPony.id === recipientPony.id) return;
    const rawSender = rawFirestorePoniesMapRef.current.get(senderPony.id);
    const rawSenderCurr = rawSender?.currentLoveTotal ?? 0;
    if ((senderPony.currentLoveTotal ?? 0) > rawSenderCurr + 0.01) {
      await persistAccruedBalancesToFirestore(latestPoniesRef.current, true);
    }

    const nowIso = new Date().toISOString();
    const senderCurr = Math.max(0, (senderPony.currentLoveTotal ?? 0) - amount);
    const senderGiven = (senderPony.totalLoveGiven || 0) + amount;
    const recipRaw = rawFirestorePoniesMapRef.current.get(recipientPony.id);
    const recipOverall = Math.max(recipientPony.totalOverallLove ?? 0, recipRaw?.totalOverallLove ?? 0) + amount;
    const recipCurrent = Math.max(recipientPony.currentLoveTotal ?? 0, recipRaw?.currentLoveTotal ?? 0) + amount;

    const updatedSender: PonyNode = {
      ...senderPony,
      currentLoveTotal: senderCurr,
      totalLoveGiven: senderGiven,
      updatedAt: nowIso,
    };
    const updatedRecip: PonyNode = {
      ...recipientPony,
      totalOverallLove: recipOverall,
      currentLoveTotal: recipCurrent,
      updatedAt: nowIso,
    };

    [senderPony.id, recipientPony.id].forEach((pid) => {
      const t = pendingPonyTimersRef.current.get(pid);
      if (t) {
        clearTimeout(t);
        pendingPonyTimersRef.current.delete(pid);
      }
      pendingPonyPayloadsRef.current.delete(pid);
    });

    const batch = writeBatch(db);
    batch.set(
      doc(db, 'ponies', updatedSender.id),
      stripUndefined({
        currentLoveTotal: senderCurr,
        totalLoveGiven: senderGiven,
        updatedAt: nowIso,
      }),
      { merge: true }
    );
    batch.set(
      doc(db, 'ponies', updatedRecip.id),
      stripUndefined({
        totalOverallLove: recipOverall,
        currentLoveTotal: recipCurrent,
        ...(updatedRecip.ownerId !== user.uid ? { lastGiftSenderId: updatedSender.id } : {}),
        updatedAt: nowIso,
      }),
      { merge: true }
    );
    await batch.commit();

    setPonies((prev) => {
      const next = prev.map((p) => {
        if (p.id === updatedSender.id) return updatedSender;
        if (p.id === updatedRecip.id) return updatedRecip;
        return p;
      });
      latestPoniesRef.current = next;
      return next;
    });
  }, [user, persistAccruedBalancesToFirestore]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', theme.bgColor || '#0c0a1d');

    if (isPopupMode) {
      document.title = fullDetailPony ? `${fullDetailPony.name} — Pony Profile` : 'Pony Profile';
      document.documentElement.style.backgroundColor = theme.bgColor;
      document.body.style.backgroundColor = theme.bgColor;
      return () => {
        document.title = 'Pony Network';
      };
    }
  }, [isPopupMode, fullDetailPony?.name, theme.bgColor]);

  const hasBelowFoldSections = isAdmin || hasMagicAndAccountingAccess(currentUserPony, statuses, isAdmin);

  if (isPopupMode) {
    const popupTransparentBorders = Boolean(theme.transparentAllBorders || theme.bookmarkletTransparentBorders);
    const popupBorderColor = popupTransparentBorders ? 'transparent' : theme.borderColor;
    return (
      <div
        className="h-[100dvh] w-full overflow-hidden relative flex flex-col selection:bg-pink-500 selection:text-white"
        style={{
          backgroundColor: theme.bgColor,
          color: theme.textColor,
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        {fullDetailPony ? (
          <PonyDetailModal
            pony={fullDetailPony}
            isPopup={true}
            onClose={handleCloseFullDetail}
            onUpdatePony={handleUpdatePony}
            connections={connections}
            allPonies={ponies}
            onCreateConnection={handleCreateConnection}
            onDeleteConnection={handleDeleteConnection}
            onDeletePony={handleDeletePony}
            targetDate={targetDate}
            statuses={statusesWithBadgePages}
            onUpdateStatuses={handleUpdateStatuses}
            isAdmin={isAdmin}
            isSimulatingNonAdmin={isSimulatingNonAdmin}
            currentUserPonyId={currentUserPony?.id}
            onGiveTreat={handleGiveTreat}
            onUpdatePayout={handleUpdatePayout}
            onTogglePonyAdmin={handleTogglePonyAdmin}
            livePulseTick={livePulseTick}
            onOpenAdminPopup={handleOpenAdminPopup}
            onNavigateToPony={(id) => {
              setSelectedPonyId(id);
              setFullDetailPonyId(id);
            }}
            onSendLoveTransfer={handleSendLoveTransfer}
          />
        ) : (
          <div
            className="flex-1 m-1.5 rounded-[12px] border-2 theme-border-hover flex flex-col items-center justify-center p-4 text-center gap-3 shadow-2xl"
            style={{
              backgroundColor: theme.bgColor,
              color: theme.textColor,
              borderColor: popupBorderColor,
            }}
          >
            <p className="text-xs font-semibold opacity-85">
              {deepLinkNotFound ? 'Pony profile not found.' : 'Loading pony profile...'}
            </p>
            <div className="flex items-center gap-2">
              {deepLinkNotFound && (
                <button
                  type="button"
                  onClick={() => setIsPopupMode(false)}
                  className="px-3 py-1 rounded-[6px] text-[11px] font-bold border theme-border-hover cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'transparent',
                    color: theme.textColor,
                    borderColor: popupBorderColor,
                  }}
                >
                  Open Network
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseFullDetail}
                className="px-3 py-1 rounded-[6px] text-[11px] font-bold border theme-border-hover cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: theme.buttonColor,
                  color: theme.buttonTextColor,
                  borderColor: popupBorderColor,
                }}
              >
                Close
              </button>
            </div>
          </div>
        )}

        <AdminConfirmModal
          isOpen={adminPopup.isOpen}
          onClose={() => setAdminPopup(prev => ({ ...prev, isOpen: false }))}
          type={adminPopup.type}
          title={adminPopup.title}
          message={adminPopup.message}
          confirmLabel={adminPopup.confirmLabel}
          onConfirm={adminPopup.onConfirm}
          entityName={adminPopup.entityName}
        />

        {bannedNotice && (
          <div
            className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[200] border-2 border-red-500/60 bg-red-950/95 text-red-100 shadow-2xl rounded-xl px-4 py-2 flex items-center gap-3"
          >
            <span className="text-xs font-bold">{bannedNotice}</span>
            <button
              type="button"
              onClick={clearBannedNotice}
              className="px-2.5 py-1 rounded-lg bg-red-800/80 hover:bg-red-700 text-xs font-bold text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`${
        hasBelowFoldSections
          ? 'min-h-[100dvh] sm:min-h-screen overflow-x-hidden'
          : 'h-[100dvh] overflow-hidden sm:h-auto sm:min-h-screen sm:overflow-visible'
      } relative flex flex-col selection:bg-pink-500 selection:text-white`}
      style={{
        backgroundColor: theme.bgColor,
        color: theme.textColor,
      }}
    >
      {(() => {
        const safeWebsiteBgUrl = toSafeCssUrl(adminSettings.websiteBgImage);
        return safeWebsiteBgUrl ? (
          <div
            aria-hidden="true"
            className="fixed inset-0 z-0 pointer-events-none bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: safeWebsiteBgUrl }}
          />
        ) : null;
      })()}
      {/* 1. App Bar with Live Search & Single Settings Button (Contains Add Pony, Numbers, Statuses, Import/Export) */}
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        ponies={ponies}
        onSelectPony={(id) => {
          setSelectedPonyId(id);
          setDestinationScope(id);
          setCenterTrigger(Date.now());
        }}
        onOpenProfile={(id) => setFullDetailPonyId(id)}
        onOpenDownloads={() => setIsDownloadsOpen(true)}
        onOpenRankings={() => setIsRankingsModalOpen(true)}
        onOpenBulkEditor={() => {
          if (isAdmin) setIsBulkEditorOpen(true);
        }}
        onOpenAddModal={() => {
          if (!user) {
            setIsOnboardingOpen(true);
            return;
          }
          if (!canUserAddPony) return;
          setAddPonyInitialPos(null);
          setIsAddModalOpen(true);
        }}
        onOpenStatusManager={() => {
          if (isAdmin) setIsStatusManagerOpen(true);
        }}
        onExportData={handleExportData}
        onImportData={handleImportData}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onOpenAdminModal={() => {
          if (isAdmin) setIsAdminModalOpen(true);
        }}
        onOpenPersonalProfile={handleOpenPersonalProfile}
        onOpenStore={handleOpenStore}
        onOpenThemeSettings={() => setIsThemeSettingsOpen(true)}
        isAdmin={isAdmin}
      />

      {/* Main Content Area */}
      <main className="relative z-[1] flex-1 flex flex-col max-w-7xl w-full mx-auto p-0 sm:p-4 lg:p-6 sm:space-y-6 min-w-0 min-h-0">

        {/* 2. Interactive Network Web Canvas */}
        <section
          className={
            hasBelowFoldSections
              ? 'h-[calc(100dvh-82px)] min-h-[420px] sm:h-auto sm:min-h-0 flex flex-col sm:block'
              : 'flex-1 flex flex-col min-h-0 sm:flex-none sm:block'
          }
        >

          <NetworkWeb
            ponies={ponies}
            connections={connections}
            selectedPonyId={selectedPonyId}
            centerTrigger={centerTrigger}
            onSelectPony={(id) => {
              setSelectedPonyId(id);
              if (id) {
                setDestinationScope(id);
              }
            }}
            onUpdatePony={handleUpdatePony}
            onUpdatePonies={handleUpdatePonies}
            onDeletePony={handleDeletePony}
            onCreateConnection={handleCreateConnection}
            onDeleteConnection={handleDeleteConnection}
            onOpenAddModal={(pos) => {
              if (!user) {
                setIsOnboardingOpen(true);
                return;
              }
              if (!canUserAddPony) return;
              setAddPonyInitialPos(pos || null);
              setIsAddModalOpen(true);
            }}
            onOpenFullDetailModal={(id) => setFullDetailPonyId(id)}
            searchQuery={searchQuery}
            targetDate={targetDate}
            statuses={statuses}
            livePulseTick={livePulseTick}
            isLayoutLocked={isLayoutLocked}
            currentUserPonyId={currentUserPony?.id}
            currentUserId={user?.uid}
            isAdmin={isAdmin}
            isSimulatingNonAdmin={isSimulatingNonAdmin}
            canAddPony={canUserAddPony && Boolean(user)}
          />
        </section>

        {/* 4. Accounting: Admin or Unlocked Badge Overview of Network & Reservoir Totals */}
        {(isAdmin || hasMagicAndAccountingAccess(currentUserPony, statuses, isAdmin)) && (
          <section className="px-2 pb-4 sm:px-0 sm:pb-0">
            <ReservoirAccounting
              ponies={ponies}
              connections={connections}
              statuses={statuses}
              targetDate={targetDate}
              reservoirDeductions={reservoirDeductions}
              livePulseTick={livePulseTick}
              onNavigateToPony={(id) => {
                setSelectedPonyId(id);
                setFullDetailPonyId(id);
              }}
              loveToPowerRatio={loveToPowerRatio}
              headers={headers}
              archivedLove={archivedLove}
            />
          </section>
        )}

        {/* 7. Clean Harvester Ledger (Admin Only) */}
        {isAdmin && (
          <section 
            className="border rounded-2xl p-4 sm:p-5 mx-2 mb-4 sm:mx-0 sm:mb-0 shadow-xl theme-border-hover"
            style={{
              backgroundColor: theme.bgColor,
              borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor,
              color: theme.textColor,
            }}
          >
          <div 
            className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b gap-3"
            style={{ borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor }}
          >
            {headers.matrixTitle.trim() !== '' && (
              <div>
                <input
                  id="ledger-matrix-title"
                  name="matrixTitle"
                  type="text"
                  maxLength={FIELD_LIMITS.headerTitle}
                  value={headers.matrixTitle}
                  onChange={(e) => handleUpdateHeaders({ ...headers, matrixTitle: sanitizeLiveInput(e.target.value, FIELD_LIMITS.headerTitle) })}
                  className="text-sm font-bold bg-transparent border-b border-transparent focus:outline-none"
                  style={{ color: theme.textColor }}
                  title="Click to rename"
                  aria-label="Matrix Title"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {/* Search Bar for Harvester Ledger */}
              <div className="relative flex items-center min-w-[150px] max-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-2.5 pointer-events-none opacity-70" style={{ color: theme.textColor }} />
                <input
                  id="ledger-search-query"
                  name="ledgerSearchQuery"
                  type="text"
                  maxLength={FIELD_LIMITS.searchQuery}
                  value={ledgerSearchQuery}
                  onChange={(e) => setLedgerSearchQuery(sanitizeLiveInput(e.target.value, FIELD_LIMITS.searchQuery))}
                  placeholder="Search ledger..."
                  className="w-full border rounded-xl pl-8 pr-7 py-1.5 text-xs focus:outline-none theme-border-hover"
                  style={{
                    backgroundColor: theme.bgColor,
                    borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor,
                    color: theme.textColor,
                  }}
                  aria-label="Search ledger"
                />
                {ledgerSearchQuery && (
                  <button
                    onClick={() => setLedgerSearchQuery('')}
                    className="absolute right-2 opacity-70 hover:opacity-100"
                    style={{ color: theme.textColor }}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Sort Dropdown for Harvester Ledger */}
              <div 
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs"
                style={{
                  backgroundColor: theme.bgColor,
                  borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor,
                }}
              >
                <label htmlFor="ledger-sort-key" className="text-[11px] font-medium hidden md:inline opacity-70" style={{ color: theme.textColor }}>Sort:</label>
                <select
                  id="ledger-sort-key"
                  name="ledgerSortKey"
                  value={ledgerSortKey}
                  onChange={(e) => setLedgerSortKey(e.target.value as PonySortKey)}
                  className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer"
                  style={{ color: theme.textColor }}
                  aria-label="Sort ledger"
                >
                  {PONY_SORT_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value} style={{ backgroundColor: theme.bgColor, color: theme.textColor }}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => {
                  setAddPonyInitialPos(null);
                  setIsAddModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md transition-all flex items-center gap-1.5 border theme-border-hover cursor-pointer"
                style={{ 
                  backgroundColor: theme.buttonColor, 
                  color: theme.buttonTextColor, 
                  borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor 
                }}
              >
                <Plus className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
                Add Pony
              </button>
              <button
                onClick={() => setIsBulkEditorOpen(true)}
                className="px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md transition-all flex items-center gap-1.5 border theme-border-hover cursor-pointer"
                style={{ 
                  backgroundColor: theme.buttonColor, 
                  color: theme.buttonTextColor, 
                  borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor 
                }}
              >
                <Sliders className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
                Full Table
              </button>
            </div>
          </div>

          {/* Quick Cards Grid */}
          {sortedAndFilteredLedgerPonies.length === 0 ? (
            <div className="py-8 text-center text-xs opacity-70" style={{ color: theme.textColor }}>
              {ponies.length === 0 ? (
                <button
                  onClick={() => {
                    setAddPonyInitialPos(null);
                    setIsAddModalOpen(true);
                  }}
                  className="font-bold underline cursor-pointer"
                  style={{ color: theme.buttonColor }}
                >
                  Add Pony
                </button>
              ) : (
                <span>No ponies matched your search or sort filter.</span>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mt-4 max-h-[520px] overflow-y-auto pr-1">
              {sortedAndFilteredLedgerPonies.map((pony) => {
                const stat = ledgerFlowStatsMap.get(pony.id);
                const days = calculateDaysActive(pony.startDate, targetDate, pony.customDaysOverride);
                const dailyCapacity = stat ? stat.dailyProduced : calculatePonyDailyRate(pony, statuses);
                const splits: { recipientId: string; amount: number }[] = stat
                  ? stat.splits.map((s) => ({ recipientId: s.recipientId, amount: s.amount }))
                  : getNormalizedPonySplits(pony, statuses, connections);
                const allocated = stat ? stat.allocatedDaily : splits.reduce((sum, s) => sum + s.amount, 0);
                const effBorder = theme.transparentAllBorders ? 'transparent' : theme.borderColor;

                return (
                  <div
                    key={pony.id}
                    className="border rounded-xl p-3 transition-all text-xs flex flex-col justify-between theme-border-hover"
                    style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="relative group/icon-ledger w-7 h-7 flex-shrink-0">
                          {pony.avatarIcon && isSafeImageSrc(pony.avatarIcon) ? (
                            <img 
                              src={sanitizeImageSrc(pony.avatarIcon)} 
                              alt="Icon" 
                              className="w-full h-full rounded-lg object-cover border shadow-sm"
                              style={{ borderColor: effBorder }}
                            />
                          ) : (
                            <input
                              id={`ledger-icon-${pony.id}`}
                              name={`ledger-icon-${pony.id}`}
                              type="text"
                              maxLength={FIELD_LIMITS.emoticon}
                              value={pony.avatarIcon || '💖'}
                              onChange={(e) => handleUpdatePony({ ...pony, avatarIcon: sanitizeLiveInput(e.target.value, FIELD_LIMITS.emoticon) })}
                              className="w-full h-full rounded-lg border text-center text-sm focus:outline-none"
                              style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}
                              title="Click to edit icon"
                              aria-label={`Avatar icon for ${pony.name}`}
                            />
                          )}
                          {adminSettings.allowAvatarImageUpload && (
                            <label htmlFor={`ledger-upload-${pony.id}`} className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg opacity-0 group-hover/icon-ledger:opacity-100 transition-opacity cursor-pointer">
                              <Upload className="w-3 h-3 text-white" />
                              <input 
                                id={`ledger-upload-${pony.id}`}
                                name={`ledger-upload-${pony.id}`}
                                type="file" 
                                accept="image/png,image/jpeg,image/webp,image/gif" 
                                className="hidden" 
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  try {
                                    const resized = await resizeImageToMax(file, 400, 400);
                                    handleUpdatePony({ ...pony, avatarIcon: resized });
                                  } catch (err: any) {
                                    console.error(err);
                                    setNetworkNotice({ type: 'error', text: err?.message || 'Could not load selected image. Please try another image.' });
                                  }
                                }} 
                              />
                            </label>
                          )}
                        </div>
                        <div>
                          <input
                            id={`ledger-name-${pony.id}`}
                            name={`ledger-name-${pony.id}`}
                            type="text"
                            maxLength={FIELD_LIMITS.ponyName}
                            value={pony.name}
                            onChange={(e) => handleUpdatePony({ ...pony, name: sanitizeLiveInput(e.target.value, FIELD_LIMITS.ponyName) })}
                            className="font-bold block leading-tight bg-transparent border-b border-transparent focus:outline-none w-28"
                            style={{ color: theme.textColor }}
                            title="Click to rename"
                            aria-label={`Pony name for ${pony.name}`}
                          />
                          <span className="text-[10px] opacity-70" style={{ color: theme.textColor }}>{pony.species || 'Pony'}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => setFullDetailPonyId(pony.id)}
                        className="text-[11px] underline flex items-center gap-1 font-semibold cursor-pointer hover:opacity-80"
                        style={{ color: theme.textColor }}
                        title="Open full profile modal"
                      >
                        <Eye className="w-3 h-3" />
                        Profile
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: effBorder }}>
                      {/* Status / Multiplier */}
                      <div className="flex justify-between items-center">
                        <label htmlFor={`ledger-status-${pony.id}`} className="opacity-70 text-[11px]" style={{ color: theme.textColor }}>Status:</label>
                        <select
                          id={`ledger-status-${pony.id}`}
                          name={`ledger-status-${pony.id}`}
                          value={pony.status}
                          onChange={(e) => handleUpdatePony({ ...pony, status: e.target.value })}
                          className="border rounded px-1.5 py-0.5 text-[11px] focus:outline-none"
                          style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}
                        >
                          {statuses.map(s => (
                            <option key={s.id} value={s.id} style={{ backgroundColor: theme.bgColor, color: theme.textColor }}>
                              {s.name} ({s.multiplier}x)
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Start Date */}
                      <div className="flex justify-between items-center">
                        <label htmlFor={`ledger-date-${pony.id}`} className="opacity-70 text-[11px]" style={{ color: theme.textColor }}>Since Date:</label>
                        <input
                          id={`ledger-date-${pony.id}`}
                          name={`ledger-date-${pony.id}`}
                          type="date"
                          value={pony.startDate}
                          onChange={(e) =>
                            handleUpdatePony({
                              ...pony,
                              startDate: sanitizeDateString(e.target.value, pony.startDate),
                              customDaysOverride: null,
                            })
                          }
                          className="w-28 border rounded px-1 py-0.5 text-[10px] focus:outline-none"
                          style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}
                        />
                      </div>

                      {/* Total Days */}
                      <div className="flex justify-between items-center">
                        <label htmlFor={`ledger-days-${pony.id}`} className="opacity-70 text-[11px]" style={{ color: theme.textColor }}>Total Days:</label>
                        <div className="flex items-center gap-1">
                          <input
                            id={`ledger-days-${pony.id}`}
                            name={`ledger-days-${pony.id}`}
                            type="number"
                            min="0"
                            max={FIELD_LIMITS.daysOverrideMax}
                            value={pony.customDaysOverride !== null && pony.customDaysOverride !== undefined ? pony.customDaysOverride : days}
                            onChange={(e) => {
                              const val = e.target.value === '' ? null : clampFiniteNumber(e.target.value, 0, FIELD_LIMITS.daysOverrideMax, 0);
                              handleUpdatePony({ ...pony, customDaysOverride: val });
                            }}
                            className="w-12 border rounded px-1 py-0.5 text-right text-[11px] focus:outline-none"
                            style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}
                          />
                          <span className="opacity-60 text-[10px]" style={{ color: theme.textColor }}>d</span>
                        </div>
                      </div>

                      {/* Total Spendable Love */}
                      <div className="flex justify-between items-center text-[11px] pt-0.5" style={{ color: theme.textColor }}>
                        <span className="opacity-80">Current Love:</span>
                        <strong className="text-emerald-300">{(pony.currentLoveTotal !== undefined ? Math.round(pony.currentLoveTotal) : 0).toLocaleString()} Love</strong>
                      </div>

                      {/* Total Overall Love */}
                      <div className="flex justify-between items-center text-[11px] pt-0.5" style={{ color: theme.textColor }}>
                        <span className="opacity-80">Overall Total:</span>
                        <strong className="font-bold">{getPonyTotalOverallLove(pony).toLocaleString()} Love</strong>
                      </div>

                      {/* ADMIN EXCLUSIVE CONTROLS ON CARD */}
                      <div className="pt-2 mt-1 border-t space-y-2 p-2 rounded-lg" style={{ borderColor: effBorder, backgroundColor: theme.bgColor }}>
                        <div className="flex items-center justify-between">
                          <label htmlFor={`ledger-admin-${pony.id}`} className="flex items-center gap-1.5 cursor-pointer group">
                            <input
                              id={`ledger-admin-${pony.id}`}
                              name={`ledger-admin-${pony.id}`}
                              type="checkbox"
                              checked={!!pony.isAdmin}
                              onChange={(e) => handleTogglePonyAdmin(pony.id, e.target.checked)}
                              className="w-3.5 h-3.5 rounded"
                              style={{ accentColor: theme.buttonColor }}
                            />
                            <span
                              className={`text-[10px] font-bold uppercase tracking-tight ${pony.isAdmin ? 'text-amber-400' : 'opacity-60 group-hover:opacity-90'}`}
                              style={!pony.isAdmin ? { color: theme.textColor } : undefined}
                            >
                              Admin
                            </span>
                          </label>

                          <div className="flex items-center gap-1.5">
                            <label htmlFor={`ledger-payout-${pony.id}`} className="text-[10px] opacity-60 font-bold uppercase tracking-tight" style={{ color: theme.textColor }}>Payout:</label>
                            <div className="flex items-center">
                              <input
                                id={`ledger-payout-${pony.id}`}
                                name={`ledger-payout-${pony.id}`}
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={pony.payoutPercentage || 0}
                                onChange={(e) => handleUpdatePayout(pony.id, clampFiniteNumber(e.target.value, 0, 100, 0))}
                                className="w-14 border rounded px-1 py-0.5 text-right text-[10px] font-bold focus:outline-none"
                                style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}
                              />
                              <span className="opacity-70 text-[10px] ml-0.5" style={{ color: theme.textColor }}>%</span>
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            handleOpenAdminPopup(
                              'treat',
                              'Grant Reservoir Treat',
                              `Allocate a specific amount of love from the general reservoir to ${pony.name}.`,
                              'Give Treat',
                              (amount: number) => handleGiveTreat(pony.id, amount),
                              pony.name
                            );
                          }}
                          className="w-full flex items-center justify-center gap-1.5 py-1 rounded border text-[10px] font-bold hover:opacity-90 transition-all cursor-pointer"
                          style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effBorder }}
                        >
                          <Sparkles className="w-3 h-3" />
                          Give Reservoir Treat
                        </button>

                        {pony.treatsReceived && pony.treatsReceived > 0 ? (
                          <div className="text-center text-[9px] opacity-80 font-medium italic" style={{ color: theme.textColor }}>
                            Total Treats: +{pony.treatsReceived.toLocaleString()}
                          </div>
                        ) : null}

                        {/* Admin Direct Badge Awarding */}
                        {(() => {
                          const ownedSet = new Set(pony.purchasedBadges || []);
                          const awardedStatuses = statuses.filter(
                            (s) => ownedSet.has(s.id) || (s.badgeIcon ? ownedSet.has(s.badgeIcon) : false)
                          );
                          const awardedIdSet = new Set(awardedStatuses.map((s) => s.id));
                          const unawardedStatuses = statuses.filter((s) => !awardedIdSet.has(s.id));
                          const acceptedSet = new Set(pony.acceptedBadges || []);

                          return (
                            <div className="pt-2 mt-1 border-t space-y-1.5" style={{ borderColor: effBorder }}>
                              <div className="flex items-center justify-between gap-1.5">
                                <label htmlFor={`ledger-award-badge-${pony.id}`} className="text-[10px] opacity-70 font-bold uppercase tracking-tight" style={{ color: theme.textColor }}>
                                  Award Badges:
                                </label>
                                <select
                                  id={`ledger-award-badge-${pony.id}`}
                                  name={`ledger-award-badge-${pony.id}`}
                                  value=""
                                  disabled={unawardedStatuses.length === 0}
                                  onChange={(e) => {
                                    const badgeId = e.target.value;
                                    if (!badgeId) return;
                                    const nextBadges = Array.from(new Set([...(pony.purchasedBadges || []), badgeId]));
                                    handleUpdatePony({
                                      ...pony,
                                      purchasedBadges: nextBadges,
                                    });
                                  }}
                                  className="flex-1 min-w-0 border rounded px-1.5 py-0.5 text-[10px] focus:outline-none disabled:opacity-50"
                                  style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}
                                  title="Award a badge directly (user must still click and accept it)"
                                >
                                  <option value="" style={{ backgroundColor: theme.bgColor, color: theme.textColor }}>
                                    {unawardedStatuses.length === 0 ? 'All badges awarded' : '+ Award Badge...'}
                                  </option>
                                  {unawardedStatuses.map((s) => (
                                    <option key={s.id} value={s.id} style={{ backgroundColor: theme.bgColor, color: theme.textColor }}>
                                      {s.badgeIcon && !isSafeImageSrc(s.badgeIcon) && !s.badgeIcon.startsWith('data:') ? `${s.badgeIcon} ` : ''}{s.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {awardedStatuses.length > 0 && (
                                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                                  {awardedStatuses.map((s) => {
                                    const isAccepted = acceptedSet.has(s.id);
                                    return (
                                      <span
                                        key={s.id}
                                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-semibold ${
                                          isAccepted
                                            ? 'bg-emerald-950/50 border-emerald-500/30 text-emerald-300'
                                            : 'bg-amber-950/50 border-amber-500/30 text-amber-200'
                                        }`}
                                        title={isAccepted ? `${s.name}: Accepted by user` : `${s.name}: Awarded (awaiting user click & accept)`}
                                      >
                                        <span>{s.badgeIcon && !isSafeImageSrc(s.badgeIcon) && !s.badgeIcon.startsWith('data:') ? s.badgeIcon : '⭐'}</span>
                                        <span className="truncate max-w-[75px]">{s.name}</span>
                                        <span className="opacity-75">{isAccepted ? '✓' : '⏳'}</span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const remainingStatuses = awardedStatuses.filter((other) => other.id !== s.id);
                                            const iconUsedElsewhere = s.badgeIcon
                                              ? remainingStatuses.some((other) => other.badgeIcon === s.badgeIcon)
                                              : false;
                                            const nextPurchased = (pony.purchasedBadges || []).filter(
                                              (entry) => entry !== s.id && (iconUsedElsewhere || entry !== s.badgeIcon)
                                            );
                                            const nextAccepted = (pony.acceptedBadges || []).filter((entry) => entry !== s.id);
                                            handleUpdatePony({
                                              ...pony,
                                              purchasedBadges: nextPurchased,
                                              acceptedBadges: nextAccepted,
                                            });
                                          }}
                                          className="ml-0.5 opacity-70 hover:text-red-300 font-bold leading-none cursor-pointer"
                                          title={`Remove ${s.name} badge`}
                                        >
                                          ×
                                        </button>
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* MULTI-SPLIT RECIPIENTS SECTION (Admin Only) */}
                      {isAdmin && (
                        <div className="pt-2 border-t" style={{ borderColor: effBorder }}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[11px] font-semibold flex items-center gap-1" style={{ color: theme.textColor }}>
                              <PieChart className="w-3 h-3" style={{ color: theme.buttonColor }} />
                              Love Splits ({splits.length}):
                            </span>
                            <button
                              onClick={() => setFullDetailPonyId(pony.id)}
                              className="text-[10px] hover:underline cursor-pointer"
                              style={{ color: theme.textColor }}
                            >
                              + Manage Splits
                            </button>
                          </div>

                          {splits.length === 0 ? (
                            <div className="text-[10px] opacity-60 italic p-1.5 rounded border" style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}>
                              General Reservoir
                            </div>
                          ) : (
                            <div className="space-y-1 max-h-[80px] overflow-y-auto pr-1">
                              {splits.map((s) => {
                                  const targetP = ledgerPonyMap.get(s.recipientId);
                                  return (
                                    <div
                                      key={s.recipientId}
                                      className="flex items-center justify-between text-[10px] px-2 py-0.5 rounded border"
                                      style={{ backgroundColor: theme.bgColor, borderColor: effBorder, color: theme.textColor }}
                                    >
                                      <button
                                        onClick={() => setFullDetailPonyId(s.recipientId)}
                                        className="truncate max-w-[90px] hover:underline text-left cursor-pointer"
                                      >
                                        ➔ {targetP?.name || 'Pony'}
                                      </button>
                                      <span className="font-bold">{s.amount} Love/day</span>
                                    </div>
                                  );
                              })}
                            </div>
                          )}
                          <div className="text-[10px] opacity-70 text-right pr-1 pt-1 border-t" style={{ borderColor: effBorder, color: theme.textColor }}>
                            {allocated} / {Math.round(dailyCapacity / 2)} Love/day allocated
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        )}
      </main>

      {/* 6. Page Footer with Terms of Service & Privacy Policy */}
      <footer
        className="w-full border-t mt-auto py-3 transition-colors shrink-0"
        style={{
          borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor,
          backgroundColor: `${theme.bgColor}f0`,
          color: theme.textColor,
        }}
      >
        <div className="max-w-7xl w-full mx-auto px-2 sm:px-4 lg:px-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setIsTermsOfServiceOpen(true)}
            className="hover:underline transition-opacity cursor-pointer opacity-85 hover:opacity-100 text-xs font-medium"
            style={{ color: theme.textColor }}
          >
            Terms of Service
          </button>
          <span className="text-xs opacity-40" style={{ color: theme.textColor }}>·</span>
          <button
            type="button"
            onClick={() => setIsPrivacyPolicyOpen(true)}
            className="hover:underline transition-opacity cursor-pointer opacity-85 hover:opacity-100 text-xs font-medium"
            style={{ color: theme.textColor }}
          >
            Privacy Policy
          </button>
        </div>
      </footer>

      {/* 7. Modals */}
      {/* Full Pony Profile & Lore Editor Modal */}
      {fullDetailPony && (
        <PonyDetailModal
          pony={fullDetailPony}
          onClose={handleCloseFullDetail}
          onUpdatePony={handleUpdatePony}
          connections={connections}
          allPonies={ponies}
          onCreateConnection={handleCreateConnection}
          onDeleteConnection={handleDeleteConnection}
          onDeletePony={handleDeletePony}
          targetDate={targetDate}
          statuses={statusesWithBadgePages}
          onUpdateStatuses={handleUpdateStatuses}
          isAdmin={isAdmin}
          isSimulatingNonAdmin={isSimulatingNonAdmin}
          currentUserPonyId={currentUserPony?.id}
          onGiveTreat={handleGiveTreat}
          onUpdatePayout={handleUpdatePayout}
          onTogglePonyAdmin={handleTogglePonyAdmin}
          livePulseTick={livePulseTick}
          onOpenAdminPopup={handleOpenAdminPopup}
          onNavigateToPony={(id) => {
            setSelectedPonyId(id);
            setFullDetailPonyId(id);
          }}
          onSendLoveTransfer={handleSendLoveTransfer}
        />
      )}

      {/* Bulk Editable Numbers & Editable Column Headers Modal */}
      {isBulkEditorOpen && isAdmin && (
        <Suspense fallback={null}>
          <BulkEditorModal
            isOpen={isBulkEditorOpen && isAdmin}
            onClose={() => setIsBulkEditorOpen(false)}
            ponies={ponies}
            connections={connections}
            onUpdatePony={handleUpdatePony}
            onDeletePony={handleDeletePony}
            onAddPony={(newPony) => handleAddPony(newPony)}
            targetDate={targetDate}
            statuses={statuses}
            headers={headers}
            onUpdateHeaders={handleUpdateHeaders}
            onOpenStatusManager={() => {
              if (isAdmin) setIsStatusManagerOpen(true);
            }}
            isAdmin={isAdmin}
            onGiveTreat={handleGiveTreat}
            onUpdatePayout={handleUpdatePayout}
            onTogglePonyAdmin={handleTogglePonyAdmin}
            onOpenAdminPopup={handleOpenAdminPopup}
            onNavigateToPony={(id) => {
              setSelectedPonyId(id);
              setFullDetailPonyId(id);
            }}
          />
        </Suspense>
      )}

      {/* Generic Single "Add Pony" Modal */}
      <AddPonyModal
        isOpen={isAddModalOpen && canUserAddPony && Boolean(user)}
        onClose={() => {
          setIsAddModalOpen(false);
          setAddPonyInitialPos(null);
        }}
        onAddPony={handleAddPony}
        existingPonies={ponies}
        targetDate={targetDate}
        statuses={statuses}
        initialPos={addPonyInitialPos}
        canAddPony={canUserAddPony}
      />

      {/* Status & Multipliers Manager Modal */}
      {isStatusManagerOpen && isAdmin && (
        <Suspense fallback={null}>
          <StatusManagerModal
            isOpen={isStatusManagerOpen && isAdmin}
            onClose={() => setIsStatusManagerOpen(false)}
            statuses={statusesWithBadgePages}
            onUpdateStatuses={handleUpdateStatuses}
            ponies={ponies}
          />
        </Suspense>
      )}

      {/* Auth / Account Registration & Sign-In Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onOpenPrivacyPolicy={() => setIsPrivacyPolicyOpen(true)}
        onOpenTermsOfService={() => setIsTermsOfServiceOpen(true)}
      />

      {/* Administration Modal */}
      {isAdminModalOpen && authIsAdmin && (
        <Suspense fallback={null}>
          <AdminControlModal
            isOpen={isAdminModalOpen && authIsAdmin}
            onClose={() => setIsAdminModalOpen(false)}
            isLayoutLocked={isLayoutLocked}
            onToggleLayoutLock={handleToggleLayoutLock}
            onResetNetwork={() => { void handleResetNetwork(); }}
            onUpdateArchivedLove={handleUpdateArchivedLove}
            onSyncDailyAccrual={handleSyncDailyAccrual}
            ponies={ponies}
            isSimulatingNonAdmin={isSimulatingNonAdmin}
            onToggleSimulateNonAdmin={() => setIsSimulatingNonAdmin(prev => !prev)}
          />
        </Suspense>
      )}

      {/* Global Inline Notice / Error Banner */}
      {networkNotice && (
        <div
          role={networkNotice.type === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-16 left-1/2 -translate-x-1/2 z-[200] border-2 shadow-2xl rounded-2xl px-5 py-3 flex items-center gap-4 ${
            networkNotice.type === 'error'
              ? 'border-red-500/60 bg-red-950/95 text-red-100'
              : 'border-emerald-500/60 bg-emerald-950/95 text-emerald-100'
          }`}
        >
          <span className="text-xs font-bold">{networkNotice.text}</span>
          <button
            type="button"
            onClick={() => setNetworkNotice(null)}
            className={`px-3 py-1 rounded-lg text-xs font-bold text-white cursor-pointer ${
              networkNotice.type === 'error' ? 'bg-red-800/80 hover:bg-red-700' : 'bg-emerald-800/80 hover:bg-emerald-700'
            }`}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Banned Account Notice Banner */}
      {bannedNotice && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[200] border-2 border-red-500/60 bg-red-950/95 text-red-100 shadow-2xl rounded-2xl px-5 py-3 flex items-center gap-4"
        >
          <span className="text-xs font-bold">{bannedNotice}</span>
          <button
            type="button"
            onClick={clearBannedNotice}
            className="px-3 py-1 rounded-lg bg-red-800/80 hover:bg-red-700 text-xs font-bold text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Floating Non-Admin Simulation Exit Banner */}
      {isSimulatingNonAdmin && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[200] border-2 shadow-2xl rounded-2xl px-5 py-3 flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-300"
          style={{
            backgroundColor: theme.bgColor,
            borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor,
            color: theme.textColor,
          }}
        >
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-yellow-400 animate-ping" />
            <span className="text-xs font-bold">Simulating Non-Admin User Experience</span>
          </div>
          <button
            onClick={() => {
              setIsSimulatingNonAdmin(false);
              setIsAdminModalOpen(true);
            }}
            className="px-4 py-1.5 rounded-xl font-bold text-xs shadow-lg transition-all flex items-center gap-1.5 border cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: theme.buttonColor,
              color: theme.buttonTextColor,
              borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor,
            }}
          >
            <ShieldCheck className="w-4 h-4" />
            Exit & Open Administration
          </button>
        </div>
      )}

      {/* New User Onboarding Splash Modal */}
      <OnboardingSplashModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onAddPony={handleAddPony}
        statuses={statuses}
        canAddPony={canUserAddPony}
      />

      {/* Global Admin Confirmation Modal */}
      <AdminConfirmModal
        isOpen={adminPopup.isOpen}
        onClose={() => setAdminPopup(prev => ({ ...prev, isOpen: false }))}
        type={adminPopup.type}
        title={adminPopup.title}
        message={adminPopup.message}
        confirmLabel={adminPopup.confirmLabel}
        onConfirm={adminPopup.onConfirm}
        entityName={adminPopup.entityName}
      />

      {/* Status Store Modal */}
      {isStoreModalOpen && storeModalPony && adminSettings.allowExchangeStore && (
        <Suspense fallback={null}>
          <StatusStoreModal
            isOpen={isStoreModalOpen && adminSettings.allowExchangeStore}
            onClose={() => setIsStoreModalOpen(false)}
            pony={storeModalPony}
            statuses={statusesWithBadgePages}
            onUpdatePony={handleUpdatePony}
            onUpdateStatus={
              isAdmin
                ? (updated) =>
                    handleUpdateStatuses(statusesWithBadgePages.map((s) => (s.id === updated.id ? updated : s)))
                : undefined
            }
            isPonyOwner={true}
            isAdmin={isAdmin}
            targetDate={targetDate}
          />
        </Suspense>
      )}

      {/* Bookmarklet Modal */}
      <DownloadsModal
        isOpen={isDownloadsOpen}
        onClose={() => setIsDownloadsOpen(false)}
        ponies={ponies}
        connections={connections}
        currentUserPony={currentUserPony}
      />

      {/* Theme & Appearance Settings Modal */}
      <ThemeSettingsModal
        isOpen={isThemeSettingsOpen}
        onClose={() => setIsThemeSettingsOpen(false)}
        ponies={ponies}
        activePony={currentUserPony}
        onUpdatePony={handleUpdatePony}
        isSimulatingNonAdmin={isSimulatingNonAdmin}
      />

      {/* Terms of Service Modal */}
      <TermsOfServiceModal
        isOpen={isTermsOfServiceOpen}
        onClose={() => setIsTermsOfServiceOpen(false)}
        onOpenPrivacyPolicy={() => setIsPrivacyPolicyOpen(true)}
      />

      {/* Rankings Modal */}
      {isRankingsModalOpen && (
        <Suspense fallback={null}>
          <RankingsModal
            isOpen={isRankingsModalOpen}
            onClose={() => setIsRankingsModalOpen(false)}
            ponies={ponies}
            connections={connections}
            statuses={statuses}
            targetDate={targetDate}
            livePulseTick={livePulseTick}
            onNavigateToPony={(id) => {
              setSelectedPonyId(id);
              setFullDetailPonyId(id);
              setIsRankingsModalOpen(false);
            }}
          />
        </Suspense>
      )}

      {/* Privacy Policy Modal */}
      <PrivacyPolicyModal
        isOpen={isPrivacyPolicyOpen}
        onClose={() => setIsPrivacyPolicyOpen(false)}
      />
    </div>
  );
}
