import React, { useState, useMemo, useEffect, useRef } from 'react';
import { PonyNode, WebConnection, ConnectionType, CustomStatus } from '../types/pony';
import { 
  calculateLoveFlowStats,
  getUserMainPony,
  getSortedStatuses,
  getPonyTotalOverallLove
} from '../utils/calculations';
import { 
  X, 
  Gift,
  Upload,
  Smile,
  Clock
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { BadgeSpecialPageModal } from './BadgeSpecialPageModal';
import { StatusStoreModal } from './StatusStoreModal';
import { ConnectedPoniesModal } from './ConnectedPoniesModal';
import { OwnedPoniesModal } from './OwnedPoniesModal';
import { ImageCropperModal } from './ImageCropperModal';
import { PonyAvatar } from './PonyAvatar';
import { resizeImageToMax } from '../utils/imageUtils';
import {
  FIELD_LIMITS,
  clampFiniteNumber,
  isSafeImageSrc,
  isValidCssColor,
  sanitizeImageSrc,
  sanitizeLiveInput,
  sanitizePonyPayload,
  sanitizeText,
  toSafeCssUrl,
} from '../utils/inputValidation';

interface PonyDetailModalProps {
  pony: PonyNode | null;
  onClose: () => void;
  onUpdatePony: (pony: PonyNode) => void;
  connections: WebConnection[];
  allPonies: PonyNode[];
  onCreateConnection: (sourceId: string, targetId: string, type?: ConnectionType) => void;
  onDeleteConnection: (connId: string) => void;
  targetDate: string;
  statuses: CustomStatus[];
  onUpdateStatuses?: (updated: CustomStatus[]) => void;
  isAdmin?: boolean;
  isSimulatingNonAdmin?: boolean;
  currentUserPonyId?: string;
  onGiveTreat?: (ponyId: string, amount: number) => void;
  onUpdatePayout?: (ponyId: string, percentage: number) => void;
  onTogglePonyAdmin?: (ponyId: string, isAppAdmin: boolean) => void;
  livePulseTick?: number;
  onOpenAdminPopup?: (type: any, title: string, message: string, confirmLabel: string, onConfirm: (val?: any) => void, entityName?: string) => void;
  onNavigateToPony: (id: string) => void;
  onDeletePony?: (ponyId: string) => void;
  onSendLoveTransfer?: (sender: PonyNode, recipient: PonyNode, amount: number) => Promise<void>;
  isPopup?: boolean;
}

export const PonyDetailModal: React.FC<PonyDetailModalProps> = ({
  pony,
  onClose,
  onUpdatePony,
  connections,
  allPonies,
  onCreateConnection,
  onDeleteConnection,
  targetDate,
  statuses,
  onUpdateStatuses,
  isAdmin = false,
  isSimulatingNonAdmin = false,
  currentUserPonyId,
  onGiveTreat,
  onUpdatePayout,
  onTogglePonyAdmin,
  livePulseTick = 0,
  onOpenAdminPopup,
  onNavigateToPony,
  onDeletePony,
  onSendLoveTransfer,
  isPopup = false,
}) => {
  if (!pony) return null;

  const { theme, adminSettings, dailyFreeGifts, recordDailyFreeGift } = useSettings();
  const { user } = useAuth();
  
  const [targetPonyToConnect, setTargetPonyToConnect] = useState('');
  const [connTypeToCreate] = useState<ConnectionType>('friendship');
  const [ponySearchQuery, setPonySearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [giftSuccessMsg, setGiftSuccessMsg] = useState<string | null>(null);
  const [giftErrorMsg, setGiftErrorMsg] = useState<string | null>(null);

  // 2-Step Gift Popup Modal states
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [giftStep, setGiftStep] = useState<1 | 2>(1);
  const [giftInputAmount, setGiftInputAmount] = useState<number>(50);

  // Badge Special Page Modal & Status Store Modal states
  const [isStoreOpen, setIsStoreOpen] = useState(false);
  const [selectedBadgeStatusId, setSelectedBadgeStatusId] = useState<string | null>(null);
  const selectedBadgeStatus = useMemo(
    () => statuses.find((s) => s.id === selectedBadgeStatusId) || null,
    [statuses, selectedBadgeStatusId]
  );
  const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);
  const [isConnectedPoniesModalOpen, setIsConnectedPoniesModalOpen] = useState(false);
  const [isOwnedPoniesModalOpen, setIsOwnedPoniesModalOpen] = useState(false);
  const [cropperRawImage, setCropperRawImage] = useState<string | null>(null);
  const [isEditingAvatarIcon, setIsEditingAvatarIcon] = useState(false);

  // Profile Draft State & Update Cooldown Tracking
  const buildDraftFromPony = (p: PonyNode) => ({
    name: p.name || '',
    avatarIcon: p.avatarIcon || '🦄',
    species: p.species || '',
    element: p.element || '',
    location: p.location || '',
    favoriteTreat: p.favoriteTreat || '',
    hobby: p.hobby || '',
    personality: p.personality || '',
    magicalAffinity: p.magicalAffinity || '',
    cutieMark: p.cutieMark || '',
    backstory: p.backstory || '',
    notes: p.notes || '',
    secretSpecies: p.secretSpecies || '',
    secretElement: p.secretElement || '',
    secretLocation: p.secretLocation || '',
    secretFavoriteTreat: p.secretFavoriteTreat || '',
    secretHobby: p.secretHobby || '',
    secretPersonality: p.secretPersonality || '',
    secretMagicalAffinity: p.secretMagicalAffinity || '',
    secretCutieMark: p.secretCutieMark || '',
    secretBackstory: p.secretBackstory || '',
    secretNotes: p.secretNotes || '',
  });

  const [profileDraft, setProfileDraft] = useState(() => buildDraftFromPony(pony));
  const syncedPonyIdRef = useRef<string>(pony.id);
  const lastSyncedBaseRef = useRef(buildDraftFromPony(pony));
  const profileDraftRef = useRef(profileDraft);
  profileDraftRef.current = profileDraft;
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const nextBase = buildDraftFromPony(pony);
    if (syncedPonyIdRef.current !== pony.id) {
      syncedPonyIdRef.current = pony.id;
      lastSyncedBaseRef.current = nextBase;
      setProfileDraft(nextBase);
      setProfileNotice(null);
      setIsEditingAvatarIcon(false);
      return;
    }

    const prevBase = lastSyncedBaseRef.current;
    const currentDraft = profileDraftRef.current;
    const hasLocalUnsavedEdits = (Object.keys(prevBase) as Array<keyof typeof prevBase>).some(
      (k) => (currentDraft[k] || '') !== (prevBase[k] || '')
    );
    lastSyncedBaseRef.current = nextBase;
    if (!hasLocalUnsavedEdits) {
      const hasMeaningfulDifference = (Object.keys(nextBase) as Array<keyof typeof nextBase>).some(
        (k) => (currentDraft[k] || '') !== (nextBase[k] || '')
      );
      if (hasMeaningfulDifference) {
        setProfileDraft(nextBase);
      }
    }
  }, [pony]);

  useEffect(() => {
    if (!adminSettings.allowAvatarImageUpload && cropperRawImage) {
      setCropperRawImage(null);
    }
  }, [adminSettings.allowAvatarImageUpload, cropperRawImage]);

  useEffect(() => {
    if (!adminSettings.allowExchangeStore && isStoreOpen) {
      setIsStoreOpen(false);
    }
  }, [adminSettings.allowExchangeStore, isStoreOpen]);

  const activeViewerPony = isSimulatingNonAdmin
    ? allPonies.find(p => p.id === currentUserPonyId)
    : (user ? getUserMainPony(allPonies, user.uid) : null);

  const isTransparentBorders = Boolean(
    theme.transparentAllBorders || (isPopup && theme.bookmarkletTransparentBorders)
  );
  const profileTheme = isPopup
    ? {
        textColor: theme.textColor,
        borderColor: theme.borderColor,
        bgImage: '',
      }
    : {
        textColor: pony.profileTextColor && isValidCssColor(pony.profileTextColor) ? pony.profileTextColor.trim() : theme.textColor,
        borderColor: pony.profileBorderColor && isValidCssColor(pony.profileBorderColor) ? pony.profileBorderColor.trim() : theme.borderColor,
        bgImage: pony.profileBgImage ? sanitizeImageSrc(pony.profileBgImage) : '',
      };
  
  const currentPonyFlowStats = useMemo(() => {
    if (!pony) return null;
    const allStats = calculateLoveFlowStats(allPonies, targetDate, statuses, connections, livePulseTick);
    return allStats.find(s => s.pony.id === pony.id) || null;
  }, [allPonies, targetDate, statuses, connections, livePulseTick, pony]);

  const isPonyOwner = isSimulatingNonAdmin
    ? Boolean(currentUserPonyId && pony.id === currentUserPonyId)
    : Boolean(user && pony.ownerId === user.uid);

  const ownedPoniesList = useMemo(() => {
    if (isSimulatingNonAdmin && currentUserPonyId) {
      const simPony = allPonies.find(p => p.id === currentUserPonyId);
      if (simPony?.ownerId) {
        return allPonies.filter(p => p.ownerId === simPony.ownerId);
      }
      return simPony ? [simPony] : [];
    }
    if (pony.ownerId) {
      return allPonies.filter(p => p.ownerId === pony.ownerId);
    }
    return [pony];
  }, [allPonies, pony, isSimulatingNonAdmin, currentUserPonyId]);

  const cooldownHours = adminSettings.profileUpdateCooldownHours ?? 24;
  const remainingCooldownMs = useMemo(() => {
    if (isAdmin || !isPonyOwner || cooldownHours <= 0 || !pony.lastProfileUpdateAt) return 0;
    const lastMs = new Date(pony.lastProfileUpdateAt).getTime();
    if (isNaN(lastMs)) return 0;
    const unlockAt = lastMs + cooldownHours * 60 * 60 * 1000;
    return Math.max(0, unlockAt - nowMs);
  }, [isAdmin, isPonyOwner, cooldownHours, pony.lastProfileUpdateAt, nowMs]);

  const isProfileUpdateLocked = remainingCooldownMs > 0;
  const canEditProfileFields = (isAdmin || isPonyOwner) && !isProfileUpdateLocked;

  // Only run cooldown countdown interval when editing is actively locked and tab is visible
  useEffect(() => {
    if (!isProfileUpdateLocked) return;
    const updateIfVisible = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        setNowMs(Date.now());
      }
    };
    const timer = setInterval(updateIfVisible, 30000);
    document.addEventListener('visibilitychange', updateIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', updateIfVisible);
    };
  }, [isProfileUpdateLocked]);

  const formatRemainingTime = (ms: number) => {
    const totalMinutes = Math.ceil(ms / 60000);
    if (totalMinutes < 60) return `${Math.max(1, totalMinutes)}m`;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const hasUnsavedProfileChanges = useMemo(() => {
    const base = buildDraftFromPony(pony);
    return (Object.keys(base) as Array<keyof typeof base>).some(
      (k) => (profileDraft[k] || '') !== (base[k] || '')
    );
  }, [pony, profileDraft]);

  const handleSaveProfileChanges = (closeAfter = false) => {
    if (!hasUnsavedProfileChanges) {
      if (closeAfter) onClose();
      return;
    }
    if (isProfileUpdateLocked) {
      setProfileNotice(`Profile editing is limited to once every ${cooldownHours}h. Next update available in ${formatRemainingTime(remainingCooldownMs)}.`);
      return;
    }
    const nextTimestamp = !isAdmin && isPonyOwner ? new Date().toISOString() : pony.lastProfileUpdateAt;
    const rawUpdated: PonyNode = {
      ...pony,
      ...profileDraft,
      name: sanitizeText(profileDraft.name, FIELD_LIMITS.ponyName) || pony.name,
      avatarIcon: (profileDraft.avatarIcon || '').trim() || pony.avatarIcon || '🦄',
      lastProfileUpdateAt: nextTimestamp,
    };
    const updatedPony = sanitizePonyPayload(rawUpdated, pony.name);
    lastSyncedBaseRef.current = buildDraftFromPony(updatedPony);
    setProfileDraft(buildDraftFromPony(updatedPony));
    onUpdatePony(updatedPony);
    setNowMs(Date.now());
    setProfileNotice('Profile saved!');
    if (closeAfter) {
      onClose();
    }
  };

  const isSecretPermissionGranted = Boolean(
    activeViewerPony && (pony.allowedViewerPonyIds || []).includes(activeViewerPony.id)
  );

  const dailyIncomeReceived = currentPonyFlowStats?.dailyReceived ?? 0;

  // 4 Main Requested Love Ledger Values
  const rawOverallLove = pony.totalOverallLove ?? 0;
  const totalOverallLove = getPonyTotalOverallLove(pony);
  const totalLoveSpent = Math.round(pony.totalLoveSpent || 0);
  const totalLoveGiven = Math.round(pony.totalLoveGiven || 0);
  const exactCurrentLove =
    pony.currentLoveTotal !== undefined
      ? pony.currentLoveTotal
      : Math.max(0, rawOverallLove + (pony.treatsReceived || 0) - (pony.totalLoveSpent || 0));
  const currentLoveTotal = Math.round(exactCurrentLove);

  // Viewer pony love values (for gifting)
  const viewerRawOverallLove = activeViewerPony ? (activeViewerPony.totalOverallLove ?? 0) : 0;
  const viewerTotalLoveSpent = activeViewerPony ? (activeViewerPony.totalLoveSpent || 0) : 0;
  const viewerExactCurrentLove = activeViewerPony
    ? (activeViewerPony.currentLoveTotal !== undefined
        ? activeViewerPony.currentLoveTotal
        : Math.max(0, viewerRawOverallLove + (activeViewerPony.treatsReceived || 0) - viewerTotalLoveSpent))
    : 0;
  const viewerCurrentLove = Math.round(viewerExactCurrentLove);

  // Today's date string for daily gift tracking (resets at midnight)
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const hasClaimedFreeGiftToday = useMemo(() => {
    if (!activeViewerPony) return false;
    const mapKey = `${activeViewerPony.id}__${pony.id}`;
    if (dailyFreeGifts[mapKey] === todayStr) return true;
    if (dailyFreeGifts[pony.id] === todayStr) return true;
    for (const [k, v] of Object.entries(dailyFreeGifts || {})) {
      if ((k === pony.id || k.endsWith(`__${pony.id}`)) && v === todayStr) return true;
    }
    try {
      const legacyKey = `pony_free_gift_${activeViewerPony.id}_${pony.id}`;
      if (localStorage.getItem(legacyKey) === todayStr) return true;
      if (localStorage.getItem(`pony_free_gift_${pony.id}`) === todayStr) return true;
    } catch {
      return false;
    }
    return false;
  }, [activeViewerPony, pony.id, dailyFreeGifts, todayStr]);

  const handleSendFreeDailyGift = () => {
    if (!activeViewerPony || activeViewerPony.id === pony.id) return;
    if (hasClaimedFreeGiftToday) return;

    // Free 100 Love given to recipient without deducting from viewer balance
    const freeAmount = 100;
    const updatedRecipient: PonyNode = {
      ...pony,
      totalOverallLove: rawOverallLove + freeAmount,
      currentLoveTotal: exactCurrentLove + freeAmount,
    };

    onUpdatePony(updatedRecipient);
    recordDailyFreeGift(activeViewerPony.id, pony.id, todayStr);

    try {
      localStorage.setItem(`pony_free_gift_${activeViewerPony.id}_${pony.id}`, todayStr);
      localStorage.setItem(`pony_free_gift_${pony.id}`, todayStr);
    } catch (e) {}

    setGiftSuccessMsg(`🎁 Sent +100 Free Daily Love to ${pony.name}!`);
    setTimeout(() => setGiftSuccessMsg(null), 4000);
  };

  // Gift of Love handler
  const handleSendGift = async (rawAmount: number): Promise<boolean> => {
    if (!activeViewerPony || activeViewerPony.id === pony.id) return false;
    const amount = Math.round(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > FIELD_LIMITS.loveAmountMax) {
      setGiftErrorMsg('Please enter a valid positive Love amount.');
      return false;
    }
    if (viewerExactCurrentLove < amount) {
      setGiftErrorMsg(`You need ${Math.ceil(amount - viewerExactCurrentLove)} more Love to send this gift.`);
      return false;
    }
    setGiftErrorMsg(null);

    const updatedViewer: PonyNode = {
      ...activeViewerPony,
      currentLoveTotal: Math.max(0, viewerExactCurrentLove - amount),
      totalLoveGiven: (activeViewerPony.totalLoveGiven || 0) + amount,
    };

    const updatedRecipient: PonyNode = {
      ...pony,
      totalOverallLove: rawOverallLove + amount,
      currentLoveTotal: exactCurrentLove + amount,
    };

    if (onSendLoveTransfer) {
      try {
        await onSendLoveTransfer(
          { ...activeViewerPony, currentLoveTotal: viewerExactCurrentLove },
          { ...pony, totalOverallLove: rawOverallLove, currentLoveTotal: exactCurrentLove },
          amount
        );
      } catch (err: any) {
        console.error('Love gift transfer failed:', err);
        setGiftErrorMsg(err?.message || 'Could not complete Love transfer. Please try again.');
        return false;
      }
    } else {
      onUpdatePony(updatedViewer);
      onUpdatePony(updatedRecipient);
    }

    setGiftSuccessMsg(`🎁 Sent ${amount} Love to ${pony.name}!`);
    setTimeout(() => setGiftSuccessMsg(null), 4000);
    return true;
  };

  const handleUpdateStatus = (updated: CustomStatus) => {
    if (onUpdateStatuses) {
      onUpdateStatuses(statuses.map((s) => (s.id === updated.id ? updated : s)));
    }
  };

  // Badges accessible on the profile:
  // - When Love Exchange is OFF: treat all ranks as owned & unlock sequentially 1-by-1 as each badge is accepted.
  // - When Love Exchange is ON: only purchased/awarded/active (or free when active) badges are shown.
  const purchasedBadgeStatuses = useMemo(() => {
    const sortedStatuses = getSortedStatuses(statuses);
    const list: CustomStatus[] = [];
    const seen = new Set<string>();
    const purchased = pony.purchasedBadges || [];
    const acceptedSet = new Set(pony.acceptedBadges || []);
    const firstUnacceptedIndex = sortedStatuses.findIndex((s) => !acceptedSet.has(s.id));
    const frontierIndex = firstUnacceptedIndex === -1 ? sortedStatuses.length - 1 : firstUnacceptedIndex;

    sortedStatuses.forEach((s, idx) => {
      const isPurchased =
        purchased.includes(s.id) ||
        (s.badgeIcon ? purchased.includes(s.badgeIcon) : false) ||
        pony.status === s.id ||
        pony.status === s.name;

      const isUnlockedWithoutStore =
        !adminSettings.allowExchangeStore &&
        (idx <= frontierIndex || (idx > 0 && acceptedSet.has(sortedStatuses[idx - 1].id)));

      if ((isPurchased || isUnlockedWithoutStore) && !seen.has(s.id)) {
        seen.add(s.id);
        list.push(s);
      }
    });

    // Fallback to active status if nothing matched
    if (list.length === 0) {
      const active = sortedStatuses.find((s) => s.id === pony.status || s.name === pony.status) || sortedStatuses[0];
      if (active) list.push(active);
    }
    return list;
  }, [statuses, pony.purchasedBadges, pony.acceptedBadges, pony.status, adminSettings.allowExchangeStore]);

  const mostRecentBadge = useMemo(
    () => (purchasedBadgeStatuses.length > 0 ? purchasedBadgeStatuses[purchasedBadgeStatuses.length - 1] : null),
    [purchasedBadgeStatuses]
  );

  const canPressBadge = (bStatus: CustomStatus) => {
    if (!user || !isPonyOwner) return false;
    if (!adminSettings.allowExchangeStore) return true;
    const purchased = pony.purchasedBadges || [];
    return Boolean(
      purchased.includes(bStatus.id) ||
      (bStatus.badgeIcon && purchased.includes(bStatus.badgeIcon)) ||
      pony.status === bStatus.id ||
      pony.status === bStatus.name ||
      !bStatus.price ||
      bStatus.price === 0
    );
  };

  const ponyIdSet = useMemo(() => new Set(allPonies.map((p) => p.id)), [allPonies]);

  const ponyConnections = useMemo(
    () =>
      connections.filter(
        (c) =>
          (c.source === pony.id && ponyIdSet.has(c.target)) ||
          (c.target === pony.id && ponyIdSet.has(c.source))
      ),
    [connections, pony.id, ponyIdSet]
  );

  const isConnectedToViewer = useMemo(() => {
    if (!activeViewerPony || !pony || activeViewerPony.id === pony.id) return false;
    return ponyConnections.some(
      (c) => (c.source === activeViewerPony.id && c.target === pony.id) || (c.target === activeViewerPony.id && c.source === pony.id)
    );
  }, [activeViewerPony, pony, ponyConnections]);

  const existingConnectedIds = useMemo(() => new Set(
    ponyConnections.map((c) => (c.source === pony.id ? c.target : c.source))
  ), [ponyConnections, pony.id]);

  const connectablePonies = useMemo(() => {
    if (!ponySearchQuery.trim()) return [];
    const q = ponySearchQuery.trim().toLowerCase();
    return allPonies.filter(
      (p) =>
        p.id !== pony.id &&
        !existingConnectedIds.has(p.id) &&
        ((p.name || '').toLowerCase().includes(q) ||
          (p.species || '').toLowerCase().includes(q) ||
          (p.ownerName || '').toLowerCase().includes(q))
    );
  }, [allPonies, pony.id, existingConnectedIds, ponySearchQuery]);

  const handleConnect = () => {
    if (!targetPonyToConnect) return;
    onCreateConnection(pony.id, targetPonyToConnect, connTypeToCreate);
    setTargetPonyToConnect('');
    setPonySearchQuery('');
  };

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      // Resize & compress image to max 400x400 before loading into cropper
      const resizedRaw = await resizeImageToMax(file, 400, 400);
      setCropperRawImage(resizedRaw);
    } catch (err: any) {
      console.error('Image load error:', err);
      setProfileNotice(err?.message || 'Could not load selected image. Please try another image.');
    }
  };

  const effectiveBorderColor = isTransparentBorders ? 'transparent' : profileTheme.borderColor;
  const isBookmarkletTranslucent =
    isPopup && typeof theme.bookmarkletBgOpacity === 'number' && theme.bookmarkletBgOpacity < 0.99;
  const popupCardBg = isPopup
    ? (isBookmarkletTranslucent ? 'rgba(255,255,255,0.04)' : theme.bgColor)
    : (profileTheme.bgImage ? `${theme.bgColor}cc` : theme.bgColor);
  const popupInputBg = isPopup ? 'transparent' : theme.bgColor;
  const popupHeaderBg = isPopup ? 'transparent' : (profileTheme.bgImage ? `${theme.bgColor}cc` : theme.bgColor);

  return (
    <div
      className={
        isPopup
          ? 'fixed inset-0 z-50 flex items-stretch justify-center p-1.5 animate-in fade-in duration-150'
          : 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-in fade-in duration-200'
      }
      style={
        isPopup
          ? { backgroundColor: theme.bgColor, fontFamily: 'system-ui, -apple-system, sans-serif' }
          : undefined
      }
    >
      <div 
        className={
          isPopup
            ? 'relative w-full h-full border-2 rounded-[12px] shadow-2xl flex flex-col overflow-hidden theme-border-hover transition-colors'
            : 'relative w-full max-w-4xl max-h-[92vh] border rounded-2xl shadow-2xl flex flex-col overflow-hidden theme-border-hover transition-colors'
        }
        style={{ 
          borderColor: effectiveBorderColor,
          backgroundColor: profileTheme.bgImage ? 'transparent' : theme.bgColor,
          color: profileTheme.textColor,
        }}
      >
        {(() => {
          const safeBgCss = profileTheme.bgImage ? toSafeCssUrl(profileTheme.bgImage) : undefined;
          return safeBgCss ? (
            <div 
              className="absolute inset-0 z-0 opacity-40 pointer-events-none"
              style={{ 
                backgroundImage: safeBgCss,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
          ) : null;
        })()}
        
        {/* Profile Header */}
        <div 
          className={
            isPopup
              ? 'relative z-10 flex items-center justify-between gap-1.5 px-2.5 py-2 border-b shrink-0'
              : 'relative z-10 flex items-start sm:items-center justify-between gap-2 sm:gap-3 px-3.5 py-3.5 sm:px-6 sm:py-5 border-b shrink-0'
          }
          style={{
            backgroundColor: popupHeaderBg,
            borderColor: effectiveBorderColor,
          }}
        >
          <div className={`flex items-center ${isPopup ? 'gap-2.5' : 'gap-3 sm:gap-4'} flex-1 min-w-0`}>
            <div className="flex items-center gap-3 shrink-0">
              <div
                className={`relative group/icon ${canEditProfileFields ? 'cursor-pointer' : ''}`}
                onClick={() => {
                  if (canEditProfileFields && !adminSettings.allowAvatarImageUpload && !isEditingAvatarIcon) {
                    setIsEditingAvatarIcon(true);
                  }
                }}
                title={
                  canEditProfileFields
                    ? adminSettings.allowAvatarImageUpload
                      ? 'Click to upload custom avatar image'
                      : 'Click to edit emoticon'
                    : undefined
                }
              >
                {canEditProfileFields && isEditingAvatarIcon ? (
                  <input
                    id="pony-detail-avatar-emoticon"
                    name="avatarEmoticon"
                    type="text"
                    autoFocus
                    maxLength={FIELD_LIMITS.emoticon}
                    value={
                      isSafeImageSrc(profileDraft.avatarIcon)
                        ? ''
                        : profileDraft.avatarIcon
                    }
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, avatarIcon: sanitizeLiveInput(e.target.value, FIELD_LIMITS.emoticon) }))}
                    onBlur={() => {
                      setIsEditingAvatarIcon(false);
                      if (!profileDraft.avatarIcon.trim()) {
                        setProfileDraft((prev) => ({ ...prev, avatarIcon: pony.avatarIcon || '🦄' }));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      } else if (e.key === 'Escape') {
                        setProfileDraft((prev) => ({ ...prev, avatarIcon: pony.avatarIcon || '🦄' }));
                        setIsEditingAvatarIcon(false);
                      }
                    }}
                    placeholder="🦄"
                    className={`${isPopup ? 'w-11 h-11 rounded-[6px] border text-sm' : 'w-14 h-14 rounded-2xl border-2 text-base'} text-center font-bold focus:outline-none shadow-sm`}
                    style={{
                      backgroundColor: popupInputBg,
                      borderColor: isTransparentBorders ? 'transparent' : (theme.borderHoverColor || theme.borderColor),
                      color: theme.textColor,
                    }}
                    aria-label="Edit profile emoticon"
                  />
                ) : (
                  <PonyAvatar
                    pony={
                      isPopup
                        ? { ...pony, avatarIcon: profileDraft.avatarIcon || pony.avatarIcon, profileBorderColor: theme.borderColor }
                        : { ...pony, avatarIcon: profileDraft.avatarIcon || pony.avatarIcon }
                    }
                    theme={isPopup ? { ...theme, transparentAllBorders: isTransparentBorders } : theme}
                    size={isPopup ? 'md' : 'xl'}
                    showBorder={true}
                    className={`${isPopup ? '' : 'ring-4'} ${canEditProfileFields ? 'transition-transform group-hover/icon:scale-105' : ''}`}
                  />
                )}

                {canEditProfileFields && adminSettings.allowAvatarImageUpload && !isEditingAvatarIcon && (
                  <label
                    htmlFor="pony-detail-avatar-upload"
                    className="absolute inset-0 flex items-center justify-center bg-black/55 rounded-2xl opacity-0 group-hover/icon:opacity-100 transition-opacity cursor-pointer"
                    title="Upload custom avatar image"
                  >
                    <Upload className="w-5 h-5 text-white" />
                    <input
                      id="pony-detail-avatar-upload"
                      name="avatarFileUpload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={handleIconUpload}
                    />
                  </label>
                )}

                {canEditProfileFields && !isEditingAvatarIcon && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsEditingAvatarIcon((prev) => !prev);
                    }}
                    className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border flex items-center justify-center shadow-md cursor-pointer hover:scale-110 transition-transform z-20"
                    style={{
                      backgroundColor: theme.buttonColor,
                      color: theme.buttonTextColor,
                      borderColor: effectiveBorderColor,
                    }}
                    title="Edit emoticon"
                  >
                    <Smile className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-0.5">
              {canEditProfileFields ? (
                <input
                  id="pony-detail-name"
                  name="name"
                  type="text"
                  maxLength={FIELD_LIMITS.ponyName}
                  value={profileDraft.name}
                  onChange={(e) => setProfileDraft((prev) => ({ ...prev, name: sanitizeLiveInput(e.target.value, FIELD_LIMITS.ponyName) }))}
                  className={`${isPopup ? 'text-[14px] font-bold' : 'text-lg sm:text-xl font-extrabold'} bg-transparent border-b border-transparent hover:border-pink-400 focus:border-pink-400 focus:outline-none w-full min-w-0`}
                  style={{ color: theme.textColor }}
                  placeholder="Pony Name"
                  aria-label="Pony Name"
                />
              ) : (
                <h2 className={`${isPopup ? 'text-[14px] font-bold' : 'text-lg sm:text-xl font-extrabold'} w-full min-w-0 truncate`} style={{ color: theme.textColor }}>{pony.name}</h2>
              )}
              {canEditProfileFields && hasUnsavedProfileChanges && (
                <div>
                  <button
                    type="button"
                    onClick={() => handleSaveProfileChanges(false)}
                    className={`${isPopup ? 'text-[10px] font-bold px-2 py-0.5 rounded-[6px]' : 'text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg'} border transition-all cursor-pointer hover:opacity-90 shadow-sm`}
                    style={{
                      backgroundColor: theme.buttonColor,
                      color: theme.buttonTextColor,
                      borderColor: effectiveBorderColor,
                    }}
                  >
                    Save Profile
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className={`flex ${isPopup ? 'items-center gap-1' : 'items-start sm:items-center gap-1.5 sm:gap-2'} shrink-0`}>
            {isPonyOwner && (
              <div className={`flex ${isPopup ? 'items-center gap-1' : 'flex-col items-end gap-1 sm:flex-row-reverse sm:items-center sm:gap-2'} shrink-0`}>
                <button
                  type="button"
                  onClick={() => setIsOwnedPoniesModalOpen(true)}
                  className={`${isPopup ? 'text-[10px] font-bold px-2 py-0.5 rounded-[6px]' : 'text-[10px] font-bold uppercase tracking-wider px-2 py-1 sm:px-2.5 rounded-lg'} border transition-all cursor-pointer theme-border-hover hover:opacity-90 shadow-sm whitespace-nowrap`}
                  style={{
                    backgroundColor: theme.buttonColor,
                    color: theme.buttonTextColor,
                    borderColor: effectiveBorderColor,
                  }}
                  title="Click to view all your owned ponies"
                >
                  Owned
                </button>
                {adminSettings.allowMainPonySelection && (
                  <label 
                    className={`flex items-center gap-1 cursor-pointer ${isPopup ? 'text-[10px] font-bold px-1.5 py-0.5 rounded-[6px]' : 'text-[10px] sm:text-xs font-semibold px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-lg'} border transition-colors theme-border-hover whitespace-nowrap`}
                    title="Makes this your main pony shown on your profile and avatar across the app"
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: theme.textColor }}
                  >
                    <input
                      type="checkbox"
                      checked={!!pony.isMainPony}
                      onChange={(e) => onUpdatePony({ ...pony, isMainPony: e.target.checked })}
                      className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded cursor-pointer"
                      style={{ accentColor: theme.buttonColor }}
                    />
                    <span>Main Pony</span>
                  </label>
                )}
              </div>
            )}

            <div className={`flex ${isPopup ? 'flex-row-reverse items-center gap-1' : 'flex-col items-center sm:flex-row-reverse sm:items-center gap-1.5 sm:gap-2'} shrink-0`}>
              <button
                onClick={onClose}
                className={
                  isPopup
                    ? 'shrink-0 px-1 py-0.5 rounded-[4px] bg-transparent border-0 hover:opacity-75 cursor-pointer'
                    : 'shrink-0 p-1.5 sm:p-2 rounded-lg border hover:opacity-80 cursor-pointer'
                }
                style={
                  isPopup
                    ? { color: theme.textColor }
                    : { backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }
                }
                aria-label="Close profile"
                title="Close"
              >
                <X className={isPopup ? 'w-4 h-4 stroke-[2.5]' : 'w-4 h-4 sm:w-5 sm:h-5'} />
              </button>

              {mostRecentBadge && (() => {
                const isAccepted = (pony.acceptedBadges || []).includes(mostRecentBadge.id);
                const isInteractive = canPressBadge(mostRecentBadge);
                const badgeVisual = isSafeImageSrc(mostRecentBadge.badgeIcon) ? (
                  <img src={sanitizeImageSrc(mostRecentBadge.badgeIcon)} alt="" className="w-5 h-5 rounded object-cover" />
                ) : (
                  mostRecentBadge.badgeIcon || '⭐'
                );

                if (!isInteractive) {
                  return (
                    <div
                      className={`relative ${isPopup ? 'p-1 rounded-[6px] text-sm' : 'p-1 sm:p-1.5 rounded-xl text-base sm:text-lg'} border flex items-center justify-center shrink-0 shadow cursor-default select-none`}
                      style={{ backgroundColor: popupCardBg, borderColor: effectiveBorderColor }}
                    >
                      {badgeVisual}
                    </div>
                  );
                }

                return (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBadgeStatusId(mostRecentBadge.id);
                      setIsBadgeModalOpen(true);
                    }}
                    className={`relative ${isPopup ? 'p-1 rounded-[6px] text-sm' : 'p-1 sm:p-1.5 rounded-xl text-base sm:text-lg'} border flex items-center justify-center shrink-0 shadow transition-all cursor-pointer ${!isAccepted ? 'ring-1 ring-amber-400/70' : ''}`}
                    style={{ backgroundColor: popupCardBg, borderColor: effectiveBorderColor }}
                  >
                    {badgeVisual}
                    {!isAccepted && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-black/40" />
                    )}
                  </button>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className={`flex-1 overflow-y-auto ${isPopup ? 'p-2 space-y-2' : 'p-4 sm:p-6 space-y-5'} text-xs`}>
          {profileNotice && (
            <div
              className={`${isPopup ? 'px-2.5 py-1.5 rounded-[6px]' : 'px-4 py-2.5 rounded-xl'} border text-xs font-semibold flex items-center justify-between gap-2 shadow-lg animate-in fade-in duration-150`}
              style={{ backgroundColor: popupCardBg, borderColor: effectiveBorderColor, color: theme.textColor }}
            >
              <span>{profileNotice}</span>
              <button
                type="button"
                onClick={() => setProfileNotice(null)}
                className="opacity-70 hover:opacity-100 text-xs p-1 cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div 
            className={`w-full ${isPopup ? 'p-2 space-y-2 rounded-[6px]' : 'p-4 space-y-4 rounded-xl'} border theme-border-hover`}
            style={{
              backgroundColor: popupCardBg,
              borderColor: effectiveBorderColor,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={`${isPopup ? 'text-[11px]' : 'text-xs'} font-bold uppercase tracking-wider`} style={{ color: profileTheme.textColor }}>
                Profile Details
              </h3>

              {(isAdmin || isPonyOwner) && (
                <div className="flex items-center gap-2">
                  {isProfileUpdateLocked && (
                    <span className={`flex items-center gap-1 px-2 py-0.5 ${isPopup ? 'rounded-[6px]' : 'rounded-lg'} bg-amber-950/60 border border-amber-500/40 text-amber-200 text-[10px] font-semibold`}>
                      <Clock className="w-3 h-3" />
                      Updates locked ({formatRemainingTime(remainingCooldownMs)} left)
                    </span>
                  )}
                  {!isProfileUpdateLocked && hasUnsavedProfileChanges && (
                    <button
                      type="button"
                      onClick={() => handleSaveProfileChanges(false)}
                      className={`${isPopup ? 'px-2.5 py-1 rounded-[6px]' : 'px-3 py-1 rounded-lg'} font-bold text-[11px] border shadow-sm cursor-pointer hover:opacity-90 transition-all`}
                      style={{
                        backgroundColor: theme.buttonColor,
                        color: theme.buttonTextColor,
                        borderColor: effectiveBorderColor,
                      }}
                    >
                      Save Profile
                    </button>
                  )}
                </div>
              )}
            </div>

            {profileNotice && (
              <div
                className={`px-2.5 py-1.5 ${isPopup ? 'rounded-[6px]' : 'rounded-lg'} border text-[11px] font-semibold`}
                style={{ backgroundColor: popupCardBg, borderColor: effectiveBorderColor, color: theme.textColor }}
              >
                {profileNotice}
              </div>
            )}

            <div className={isPopup ? 'grid grid-cols-2 sm:grid-cols-3 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'}>
              {/* Species */}
              <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                <label htmlFor="pony-detail-species" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Species
                </label>
                {canEditProfileFields ? (
                  <input
                    id="pony-detail-species"
                    name="species"
                    type="text"
                    maxLength={FIELD_LIMITS.shortField}
                    value={profileDraft.species}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, species: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    placeholder=""
                  />
                ) : (
                  <div className="text-xs px-1" style={{ color: profileTheme.textColor }}>{pony.species || 'Unknown'}</div>
                )}
              </div>

              {/* Element */}
              <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                <label htmlFor="pony-detail-element" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Element
                </label>
                {canEditProfileFields ? (
                  <input
                    id="pony-detail-element"
                    name="element"
                    type="text"
                    maxLength={FIELD_LIMITS.shortField}
                    value={profileDraft.element}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, element: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    placeholder=""
                  />
                ) : (
                  <div className="text-xs px-1" style={{ color: profileTheme.textColor }}>{pony.element || 'Unknown'}</div>
                )}
              </div>

              {/* Location */}
              <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                <label htmlFor="pony-detail-location" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Location
                </label>
                {canEditProfileFields ? (
                  <input
                    id="pony-detail-location"
                    name="location"
                    type="text"
                    maxLength={FIELD_LIMITS.shortField}
                    value={profileDraft.location}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, location: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    placeholder=""
                  />
                ) : (
                  <div className="text-xs px-1" style={{ color: profileTheme.textColor }}>{pony.location || 'Unknown'}</div>
                )}
              </div>

              {/* Favorite Treat */}
              <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                <label htmlFor="pony-detail-favoriteTreat" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Favorite Treat
                </label>
                {canEditProfileFields ? (
                  <input
                    id="pony-detail-favoriteTreat"
                    name="favoriteTreat"
                    type="text"
                    maxLength={FIELD_LIMITS.shortField}
                    value={profileDraft.favoriteTreat}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, favoriteTreat: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    placeholder=""
                  />
                ) : (
                  <div className="text-xs px-1" style={{ color: profileTheme.textColor }}>{pony.favoriteTreat || 'Unknown'}</div>
                )}
              </div>

              {/* Hobby */}
              <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                <label htmlFor="pony-detail-hobby" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Hobby
                </label>
                {canEditProfileFields ? (
                  <input
                    id="pony-detail-hobby"
                    name="hobby"
                    type="text"
                    maxLength={FIELD_LIMITS.shortField}
                    value={profileDraft.hobby}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, hobby: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    placeholder=""
                  />
                ) : (
                  <div className="text-xs px-1" style={{ color: profileTheme.textColor }}>{pony.hobby || 'Unknown'}</div>
                )}
              </div>

              {/* Personality */}
              <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                <label htmlFor="pony-detail-personality" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Personality
                </label>
                {canEditProfileFields ? (
                  <input
                    id="pony-detail-personality"
                    name="personality"
                    type="text"
                    maxLength={FIELD_LIMITS.shortField}
                    value={profileDraft.personality}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, personality: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    placeholder=""
                  />
                ) : (
                  <div className="text-xs px-1" style={{ color: profileTheme.textColor }}>{pony.personality || 'Unknown'}</div>
                )}
              </div>

              {/* Magical Affinity */}
              <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                <label htmlFor="pony-detail-magicalAffinity" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Magical Affinity
                </label>
                {canEditProfileFields ? (
                  <input
                    id="pony-detail-magicalAffinity"
                    name="magicalAffinity"
                    type="text"
                    maxLength={FIELD_LIMITS.shortField}
                    value={profileDraft.magicalAffinity}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, magicalAffinity: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    placeholder=""
                  />
                ) : (
                  <div className="text-xs px-1" style={{ color: profileTheme.textColor }}>{pony.magicalAffinity || 'None'}</div>
                )}
              </div>

              {/* Cutie Mark */}
              <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                <label htmlFor="pony-detail-cutieMark" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Cutie Mark
                </label>
                {canEditProfileFields ? (
                  <input
                    id="pony-detail-cutieMark"
                    name="cutieMark"
                    type="text"
                    maxLength={FIELD_LIMITS.cutieMark}
                    value={profileDraft.cutieMark}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, cutieMark: sanitizeLiveInput(e.target.value, FIELD_LIMITS.cutieMark) }))}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    placeholder=""
                  />
                ) : (
                  <div className="text-xs px-1" style={{ color: profileTheme.textColor }}>{pony.cutieMark || 'None'}</div>
                )}
              </div>

            </div>

            {/* Backstory */}
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between">
                <label htmlFor="pony-detail-backstory" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Backstory
                </label>
                {canEditProfileFields && (
                  <span className="text-[10px] opacity-55" style={{ color: profileTheme.textColor }}>
                    {profileDraft.backstory.length}/{FIELD_LIMITS.backstory}
                  </span>
                )}
              </div>
              {canEditProfileFields ? (
                <textarea
                  id="pony-detail-backstory"
                  name="backstory"
                  rows={2}
                  maxLength={FIELD_LIMITS.backstory}
                  value={profileDraft.backstory}
                  onChange={(e) => setProfileDraft((prev) => ({ ...prev, backstory: sanitizeLiveInput(e.target.value, FIELD_LIMITS.backstory, true) }))}
                  className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none resize-none`}
                  style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                  placeholder=""
                />
              ) : (
                <div className="text-xs px-1 leading-relaxed" style={{ color: profileTheme.textColor }}>{pony.backstory || 'A mysterious pony from parts unknown.'}</div>
              )}
            </div>

            {/* Notes - Inside Profile Details Container below Backstory */}
            <div className={`${isPopup ? 'space-y-0.5 pt-1.5' : 'space-y-1 pt-2'} border-t`} style={{ borderColor: effectiveBorderColor }}>
              <div className="flex items-center justify-between">
                <label htmlFor="pony-detail-notes" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>
                  Notes
                </label>
                {canEditProfileFields && (
                  <span className="text-[10px] opacity-55" style={{ color: profileTheme.textColor }}>
                    {profileDraft.notes.length}/{FIELD_LIMITS.notes}
                  </span>
                )}
              </div>
              {canEditProfileFields ? (
                <textarea
                  id="pony-detail-notes"
                  name="notes"
                  rows={2}
                  maxLength={FIELD_LIMITS.notes}
                  value={profileDraft.notes}
                  onChange={(e) => setProfileDraft((prev) => ({ ...prev, notes: sanitizeLiveInput(e.target.value, FIELD_LIMITS.notes, true) }))}
                  placeholder=""
                  className={`w-full max-h-28 overflow-y-auto border ${isPopup ? 'rounded-[6px] p-1.5' : 'rounded-lg p-2.5'} text-xs focus:outline-none resize-y`}
                  style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                />
              ) : (
                <div 
                  className={`max-h-28 overflow-y-auto ${isPopup ? 'rounded-[6px] p-1.5' : 'rounded-lg p-2.5'} border text-xs leading-relaxed whitespace-pre-wrap`}
                  style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                >
                  {pony.notes && pony.notes.trim() ? pony.notes : null}
                </div>
              )}
            </div>
          </div>

          {/* Love Ledger Values - Moved below Notes (hidden in popup mode) */}
          {!isPopup && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div 
                className="p-3 rounded-xl border text-center flex flex-col justify-center items-center shadow-lg theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: theme.textColor }}>
                  Daily Income
                </span>
                <strong className="text-sm font-black" style={{ color: theme.textColor }}>
                  +{dailyIncomeReceived.toLocaleString()}
                </strong>
                <span className="text-[9px] opacity-60 mt-0.5" style={{ color: theme.textColor }}>Love/day</span>
              </div>
              <div 
                className="p-3 rounded-xl border text-center flex flex-col justify-center items-center shadow-lg theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: theme.textColor }}>
                  Total Overall Love
                </span>
                <strong className="text-sm font-black" style={{ color: theme.textColor }}>
                  {totalOverallLove.toLocaleString()}
                </strong>
                <span className="text-[9px] opacity-60 mt-0.5" style={{ color: theme.textColor }}>Overall</span>
              </div>

              <div 
                className="p-3 rounded-xl border text-center flex flex-col justify-center items-center shadow-lg theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: theme.textColor }}>
                  Current Love Total
                </span>
                <strong className="text-sm font-black" style={{ color: theme.textColor }}>
                  {currentLoveTotal.toLocaleString()}
                </strong>
                <span className="text-[9px] opacity-60 mt-0.5" style={{ color: theme.textColor }}>Spendable Balance</span>
              </div>

              <div 
                className="p-3 rounded-xl border text-center flex flex-col justify-center items-center shadow-lg theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: theme.textColor }}>
                  Total Love Spent
                </span>
                <strong className="text-sm font-black" style={{ color: theme.textColor }}>
                  {totalLoveSpent.toLocaleString()}
                </strong>
                <span className="text-[9px] opacity-60 mt-0.5" style={{ color: theme.textColor }}>Purchases</span>
              </div>

              <div 
                className="p-3 rounded-xl border text-center flex flex-col justify-center items-center shadow-lg theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: theme.textColor }}>
                  Total Love Given
                </span>
                <strong className="text-sm font-black" style={{ color: theme.textColor }}>
                  {totalLoveGiven.toLocaleString()}
                </strong>
                <span className="text-[9px] opacity-60 mt-0.5" style={{ color: theme.textColor }}>Gifts Sent</span>
              </div>
            </div>
          </div>
          )}

          {/* 2. Connected Ponies Section (Grid with Pony Icon and Name, hidden in popup mode) */}
          {!isPopup && (
          <div className="w-full p-4 rounded-xl border space-y-3 theme-border-hover" style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}>
            <div className="flex items-center justify-between gap-3 border-b pb-2.5" style={{ borderColor: effectiveBorderColor }}>
              <button
                type="button"
                onClick={() => setIsConnectedPoniesModalOpen(true)}
                className="text-xs font-bold uppercase tracking-wider shrink-0 hover:underline transition-colors cursor-pointer text-left flex items-center gap-2"
                style={{ color: theme.textColor }}
                title="Click to manage allocations, disconnects, and view details"
              >
                <span>Connected Ponies ({ponyConnections.length})</span>
              </button>
            </div>

            {/* Scrollable Grid of Connected Ponies (Icon and Name) */}
            {ponyConnections.length === 0 ? (
              <div
                className="py-4 text-center text-xs opacity-60 italic rounded-xl border"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              >
                No connected ponies linked yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-48 overflow-y-auto pr-1">
                {ponyConnections.map((conn) => {
                  const otherId = conn.source === pony.id ? conn.target : conn.source;
                  const otherPony = allPonies.find((p) => p.id === otherId);
                  if (!otherPony) return null;

                  return (
                    <div
                      key={conn.id}
                      onClick={() => onNavigateToPony(otherPony.id)}
                      className="flex items-center gap-2.5 p-2 rounded-xl border hover:opacity-90 transition-all cursor-pointer group theme-border-hover"
                      style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                      title={`Open ${otherPony.name}'s profile`}
                    >
                      <PonyAvatar pony={otherPony} theme={theme} size="sm" className="shrink-0 group-hover:scale-105 transition-transform" />
                      <div className="min-w-0 flex-1">
                        <strong className="block text-xs truncate group-hover:underline" style={{ color: theme.textColor }}>
                          {otherPony.name}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Search to connect new ponies (Owner of this profile or Admin Only) */}
            {(isAdmin || isPonyOwner) && (
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t" style={{ borderColor: effectiveBorderColor }}>
                <div className="flex-1 min-w-[200px] relative">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.searchQuery}
                    value={ponySearchQuery}
                    onChange={(e) => {
                      setPonySearchQuery(sanitizeLiveInput(e.target.value, FIELD_LIMITS.searchQuery));
                      setTargetPonyToConnect('');
                    }}
                    onFocus={() => setIsSearchFocused(true)}
                    onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
                    placeholder="Search ponies to connect..."
                    className="w-full border rounded-xl px-3 py-1.5 text-xs focus:outline-none theme-border-hover transition-all"
                    style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                  />
                  {isSearchFocused && ponySearchQuery.trim().length > 0 && (
                    <div 
                      className="absolute left-0 right-0 bottom-full mb-1 max-h-40 overflow-y-auto border rounded-xl shadow-xl z-10 p-1 space-y-1 theme-border-hover"
                      style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                    >
                      {connectablePonies.length === 0 ? (
                        <div className="p-2 text-[10px] italic text-center opacity-60" style={{ color: theme.textColor }}>No ponies match search</div>
                      ) : (
                        connectablePonies.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setTargetPonyToConnect(p.id);
                              setPonySearchQuery(p.name);
                              setIsSearchFocused(false);
                            }}
                            className="w-full flex items-center gap-2 p-1.5 rounded-lg transition-colors text-left hover:bg-white/10 border cursor-pointer"
                            style={{
                              backgroundColor: targetPonyToConnect === p.id ? `${theme.buttonColor}35` : 'transparent',
                              borderColor: targetPonyToConnect === p.id ? effectiveBorderColor : 'transparent',
                            }}
                          >
                            <PonyAvatar pony={p} theme={theme} size="sm" />
                            <div>
                              <div className="font-bold text-[11px] leading-tight" style={{ color: theme.textColor }}>{p.name}</div>
                              <div className="text-[9px] opacity-70" style={{ color: theme.textColor }}>{p.species}</div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={!targetPonyToConnect}
                  className="px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md border transition-all cursor-pointer disabled:opacity-40 theme-border-hover"
                  style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
                >
                  Connect
                </button>
              </div>
            )}

            {!isPonyOwner && !isAdmin && activeViewerPony && !isConnectedToViewer && (
              <div className="flex items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: effectiveBorderColor }}>
                <span className="opacity-75 text-xs" style={{ color: theme.textColor }}>
                  Connect your pony ({activeViewerPony.name})
                </span>
                <button
                  type="button"
                  onClick={() => onCreateConnection(activeViewerPony.id, pony.id, 'friendship')}
                  className="px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md border transition-all cursor-pointer theme-border-hover"
                  style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
                >
                  Connect
                </button>
              </div>
            )}
          </div>
          )}

          {/* Secret Profile Section matching Profile Details container */}
          {(() => {
            const canViewSecret = isAdmin || isPonyOwner || isSecretPermissionGranted;
            if (!canViewSecret) return null;

            if (isPonyOwner || isAdmin) {
              return (
                <div 
                  className={`w-full ${isPopup ? 'p-2 space-y-2 rounded-[6px]' : 'p-4 space-y-4 rounded-xl'} border theme-border-hover`}
                  style={{
                    backgroundColor: popupCardBg,
                    borderColor: effectiveBorderColor,
                  }}
                >
                  <h3 className={`${isPopup ? 'text-[11px]' : 'text-xs'} font-bold uppercase tracking-wider flex items-center gap-1.5`} style={{ color: profileTheme.textColor }}>
                    Secret Profile
                  </h3>

                  <div className={isPopup ? 'grid grid-cols-2 sm:grid-cols-3 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'}>
                    <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                      <label htmlFor="pony-detail-secret-species" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Species</label>
                      <input
                        id="pony-detail-secret-species"
                        name="secretSpecies"
                        type="text"
                        maxLength={FIELD_LIMITS.shortField}
                        disabled={!canEditProfileFields}
                        value={profileDraft.secretSpecies}
                        onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretSpecies: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                        className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none disabled:opacity-60`}
                        style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                      />
                    </div>
                    <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                      <label htmlFor="pony-detail-secret-element" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Element</label>
                      <input
                        id="pony-detail-secret-element"
                        name="secretElement"
                        type="text"
                        maxLength={FIELD_LIMITS.shortField}
                        disabled={!canEditProfileFields}
                        value={profileDraft.secretElement}
                        onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretElement: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                        className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none disabled:opacity-60`}
                        style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                      />
                    </div>
                    <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                      <label htmlFor="pony-detail-secret-location" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Location</label>
                      <input
                        id="pony-detail-secret-location"
                        name="secretLocation"
                        type="text"
                        maxLength={FIELD_LIMITS.shortField}
                        disabled={!canEditProfileFields}
                        value={profileDraft.secretLocation}
                        onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretLocation: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                        className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none disabled:opacity-60`}
                        style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                      />
                    </div>
                    <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                      <label htmlFor="pony-detail-secret-favoriteTreat" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Favorite Treat</label>
                      <input
                        id="pony-detail-secret-favoriteTreat"
                        name="secretFavoriteTreat"
                        type="text"
                        maxLength={FIELD_LIMITS.shortField}
                        disabled={!canEditProfileFields}
                        value={profileDraft.secretFavoriteTreat}
                        onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretFavoriteTreat: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                        className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none disabled:opacity-60`}
                        style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                      />
                    </div>
                    <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                      <label htmlFor="pony-detail-secret-hobby" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Hobby</label>
                      <input
                        id="pony-detail-secret-hobby"
                        name="secretHobby"
                        type="text"
                        maxLength={FIELD_LIMITS.shortField}
                        disabled={!canEditProfileFields}
                        value={profileDraft.secretHobby}
                        onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretHobby: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                        className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none disabled:opacity-60`}
                        style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                      />
                    </div>
                    <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                      <label htmlFor="pony-detail-secret-personality" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Personality</label>
                      <input
                        id="pony-detail-secret-personality"
                        name="secretPersonality"
                        type="text"
                        maxLength={FIELD_LIMITS.shortField}
                        disabled={!canEditProfileFields}
                        value={profileDraft.secretPersonality}
                        onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretPersonality: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                        className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none disabled:opacity-60`}
                        style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                      />
                    </div>
                    <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                      <label htmlFor="pony-detail-secret-magicalAffinity" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Magical Affinity</label>
                      <input
                        id="pony-detail-secret-magicalAffinity"
                        name="secretMagicalAffinity"
                        type="text"
                        maxLength={FIELD_LIMITS.shortField}
                        disabled={!canEditProfileFields}
                        value={profileDraft.secretMagicalAffinity}
                        onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretMagicalAffinity: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) }))}
                        className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none disabled:opacity-60`}
                        style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                      />
                    </div>

                    <div className={isPopup ? 'space-y-0.5' : 'space-y-1'}>
                      <label htmlFor="pony-detail-secret-cutieMark" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Cutie Mark</label>
                      <input
                        id="pony-detail-secret-cutieMark"
                        name="secretCutieMark"
                        type="text"
                        maxLength={FIELD_LIMITS.cutieMark}
                        disabled={!canEditProfileFields}
                        value={profileDraft.secretCutieMark}
                        onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretCutieMark: sanitizeLiveInput(e.target.value, FIELD_LIMITS.cutieMark) }))}
                        className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none disabled:opacity-60`}
                        style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between">
                      <label htmlFor="pony-detail-secret-backstory" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Backstory</label>
                      {canEditProfileFields && (
                        <span className="text-[10px] opacity-55" style={{ color: profileTheme.textColor }}>
                          {profileDraft.secretBackstory.length}/{FIELD_LIMITS.backstory}
                        </span>
                      )}
                    </div>
                    <textarea
                      id="pony-detail-secret-backstory"
                      name="secretBackstory"
                      rows={2}
                      maxLength={FIELD_LIMITS.backstory}
                      disabled={!canEditProfileFields}
                      value={profileDraft.secretBackstory}
                      onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretBackstory: sanitizeLiveInput(e.target.value, FIELD_LIMITS.backstory, true) }))}
                      className={`w-full border ${isPopup ? 'rounded-[6px] px-2 py-1' : 'rounded-lg px-2.5 py-1.5'} text-xs focus:outline-none resize-none disabled:opacity-60`}
                      style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    />
                  </div>

                  <div className={`${isPopup ? 'space-y-0.5 pt-1.5' : 'space-y-1 pt-2'} border-t`} style={{ borderColor: effectiveBorderColor }}>
                    <div className="flex items-center justify-between">
                      <label htmlFor="pony-detail-secret-notes" className="text-[10px] font-bold opacity-70 uppercase tracking-widest block" style={{ color: profileTheme.textColor }}>Secret Notes</label>
                      {canEditProfileFields && (
                        <span className="text-[10px] opacity-55" style={{ color: profileTheme.textColor }}>
                          {profileDraft.secretNotes.length}/{FIELD_LIMITS.notes}
                        </span>
                      )}
                    </div>
                    <textarea
                      id="pony-detail-secret-notes"
                      name="secretNotes"
                      rows={2}
                      maxLength={FIELD_LIMITS.notes}
                      disabled={!canEditProfileFields}
                      value={profileDraft.secretNotes}
                      onChange={(e) => setProfileDraft((prev) => ({ ...prev, secretNotes: sanitizeLiveInput(e.target.value, FIELD_LIMITS.notes, true) }))}
                      className={`w-full max-h-28 overflow-y-auto border ${isPopup ? 'rounded-[6px] p-1.5' : 'rounded-lg p-2.5'} text-xs focus:outline-none resize-y disabled:opacity-60`}
                      style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: profileTheme.textColor }}
                    />
                  </div>
                </div>
              );
            }

            if (isSecretPermissionGranted) {
              return (
                <div 
                  className={`w-full ${isPopup ? 'p-2 space-y-2 rounded-[6px]' : 'p-4 space-y-4 rounded-xl'} border theme-border-hover`}
                  style={{
                    backgroundColor: popupCardBg,
                    borderColor: effectiveBorderColor,
                  }}
                >
                  <h3 className={`${isPopup ? 'text-[11px]' : 'text-xs'} font-bold uppercase tracking-wider flex items-center gap-1.5`} style={{ color: profileTheme.textColor }}>
                    Secret Profile
                  </h3>
                  <div className={isPopup ? 'grid grid-cols-2 sm:grid-cols-3 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'}>
                    {pony.secretSpecies && (
                      <div className={`${isPopup ? 'p-1.5 rounded-[6px]' : 'p-2.5 rounded-lg'} border`} style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor }}>
                        <span className="text-[10px] block font-semibold opacity-70" style={{ color: profileTheme.textColor }}>Secret Species:</span>
                        <span className="text-xs font-bold" style={{ color: profileTheme.textColor }}>{pony.secretSpecies}</span>
                      </div>
                    )}
                    {pony.secretElement && (
                      <div className={`${isPopup ? 'p-1.5 rounded-[6px]' : 'p-2.5 rounded-lg'} border`} style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor }}>
                        <span className="text-[10px] block font-semibold opacity-70" style={{ color: profileTheme.textColor }}>Secret Element:</span>
                        <span className="text-xs font-bold" style={{ color: profileTheme.textColor }}>{pony.secretElement}</span>
                      </div>
                    )}
                    {pony.secretLocation && (
                      <div className={`${isPopup ? 'p-1.5 rounded-[6px]' : 'p-2.5 rounded-lg'} border`} style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor }}>
                        <span className="text-[10px] block font-semibold opacity-70" style={{ color: profileTheme.textColor }}>Secret Location:</span>
                        <span className="text-xs font-bold" style={{ color: profileTheme.textColor }}>{pony.secretLocation}</span>
                      </div>
                    )}
                  </div>
                  {pony.secretNotes && (
                    <div className={`${isPopup ? 'p-1.5 rounded-[6px]' : 'p-2.5 rounded-lg'} border`} style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor }}>
                      <span className="text-[10px] block font-semibold mb-0.5 opacity-70" style={{ color: profileTheme.textColor }}>Secret Notes:</span>
                      <p className="text-xs leading-relaxed" style={{ color: profileTheme.textColor }}>{pony.secretNotes}</p>
                    </div>
                  )}
                </div>
              );
            }

            return null;
          })()}

          {/* GIFT OF LOVE SECTION */}
          {activeViewerPony && activeViewerPony.id !== pony.id && (
            <div 
              className={`${isPopup ? 'p-2 space-y-2 rounded-[6px]' : 'p-4 space-y-3 rounded-xl'} border theme-border-hover relative overflow-hidden`}
              style={{
                borderColor: effectiveBorderColor,
                backgroundColor: popupCardBg,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className={`${isPopup ? 'text-[11px]' : 'text-xs'} font-extrabold uppercase tracking-wider`} style={{ color: profileTheme.textColor }}>
                  Gift Love to {pony.name}
                </h3>
                <span className="text-[11px] font-semibold" style={{ color: profileTheme.textColor }}>
                  Your Balance: {viewerCurrentLove.toLocaleString()} Love
                </span>
              </div>

              {giftSuccessMsg && (
                <div
                  className={`border px-3 py-1.5 ${isPopup ? 'rounded-[6px]' : 'rounded-lg'} text-xs font-bold text-center animate-in fade-in`}
                  style={{
                    backgroundColor: `${theme.buttonColor}25`,
                    borderColor: effectiveBorderColor,
                    color: theme.textColor,
                  }}
                >
                  {giftSuccessMsg}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
                <button
                  type="button"
                  disabled={hasClaimedFreeGiftToday}
                  onClick={handleSendFreeDailyGift}
                  className={`${isPopup ? 'px-2.5 py-1 rounded-[6px] text-[11px] font-bold' : 'px-3 py-1.5 rounded-xl font-extrabold text-xs'} border shadow-md transition-all ${
                    hasClaimedFreeGiftToday
                      ? 'opacity-40 cursor-not-allowed'
                      : 'cursor-pointer hover:opacity-90'
                  }`}
                  style={{
                    backgroundColor: hasClaimedFreeGiftToday ? popupInputBg : theme.buttonColor,
                    color: hasClaimedFreeGiftToday ? theme.textColor : theme.buttonTextColor,
                    borderColor: effectiveBorderColor,
                  }}
                  title={hasClaimedFreeGiftToday ? 'Daily free gift claimed today. Resets at midnight!' : 'Gift +100 free Love without deducting balance (Once per day)'}
                >
                  {hasClaimedFreeGiftToday ? 'Free 100 Gifted Today' : 'Free Daily Gift (+100)'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGiftErrorMsg(null);
                    setGiftInputAmount(50);
                    setGiftStep(1);
                    setIsGiftModalOpen(true);
                  }}
                  className={`${isPopup ? 'px-3 py-1 rounded-[6px] text-[11px] font-bold' : 'px-4 py-1.5 rounded-xl font-extrabold text-xs'} shadow-md transition-all border cursor-pointer hover:opacity-90`}
                  style={{
                    backgroundColor: theme.buttonColor,
                    color: theme.buttonTextColor,
                    borderColor: effectiveBorderColor,
                  }}
                >
                  Send Gift
                </button>
              </div>
            </div>
          )}

          {/* 6. ADMIN EXCLUSIVE CONTROLS */}
          {isAdmin && (
            <div
              className={`${isPopup ? 'p-2 space-y-2 rounded-[6px]' : 'p-4 space-y-4 rounded-xl'} border theme-border-hover`}
              style={{ backgroundColor: popupCardBg, borderColor: effectiveBorderColor }}
            >
              <h3 className={`${isPopup ? 'text-[11px]' : 'text-xs'} font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5`}>
                Administrative Controls
              </h3>

              <div className={`grid grid-cols-1 sm:grid-cols-2 ${isPopup ? 'gap-2' : 'gap-4'}`}>
                {/* Admin Toggle */}
                <div
                  className={`${isPopup ? 'p-2 rounded-[6px]' : 'p-3 rounded-xl'} border flex items-center justify-between`}
                  style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor }}
                >
                  <label htmlFor="pony-detail-admin-toggle" className="cursor-pointer">
                    <strong className="block text-[11px]" style={{ color: theme.textColor }}>Network Administrator</strong>
                  </label>
                  <input
                    id="pony-detail-admin-toggle"
                    name="isAdmin"
                    type="checkbox"
                    checked={!!pony.isAdmin}
                    onChange={(e) => onTogglePonyAdmin?.(pony.id, e.target.checked)}
                    className="w-5 h-5 rounded cursor-pointer"
                    style={{ accentColor: theme.buttonColor }}
                  />
                </div>

                {/* Payout & Give Treat */}
                <div 
                  className={`${isPopup ? 'p-2 space-y-2 rounded-[6px]' : 'p-3 space-y-2.5 rounded-xl'} border theme-border-hover`}
                  style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor }}
                >
                  <div className="flex justify-between items-center">
                    <label htmlFor="pony-detail-payout-num" className="block text-[11px] font-bold" style={{ color: theme.textColor }}>Payout %</label>
                    <input
                      id="pony-detail-payout-num"
                      name="payoutPercentage"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={pony.payoutPercentage || 0}
                      onChange={(e) => onUpdatePayout?.(pony.id, clampFiniteNumber(e.target.value, 0, 100, 0))}
                      className={`w-16 border ${isPopup ? 'rounded-[5px]' : 'rounded'} px-1.5 py-0.5 text-right font-bold text-[11px] focus:outline-none`}
                      style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: theme.textColor }}
                    />
                  </div>
                  <input
                    id="pony-detail-payout-range"
                    name="payoutPercentageRange"
                    aria-label="Payout percentage range"
                    type="range"
                    min="0"
                    max="100"
                    step="0.01"
                    value={pony.payoutPercentage || 0}
                    onChange={(e) => onUpdatePayout?.(pony.id, clampFiniteNumber(e.target.value, 0, 100, 0))}
                    className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-white/15"
                    style={{ accentColor: theme.buttonColor }}
                  />
                  <div 
                    className="pt-2 border-t flex justify-end"
                    style={{ borderColor: effectiveBorderColor }}
                  >
                    <button
                      onClick={() => {
                        if (onOpenAdminPopup && onGiveTreat) {
                          onOpenAdminPopup(
                            'treat',
                            'Grant Treat',
                            `Allocate a specific amount of love to ${pony.name}.`,
                            'Give Treat',
                            (amount: number) => onGiveTreat(pony.id, amount),
                            pony.name
                          );
                        }
                      }}
                      className={`w-full sm:w-auto px-3 ${isPopup ? 'py-1 rounded-[6px]' : 'py-1.5 rounded-lg'} font-bold text-[11px] shadow-lg flex items-center justify-center transition-all cursor-pointer border hover:opacity-90`}
                      style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
                    >
                      Give Treat
                    </button>
                  </div>
                </div>
              </div>

              {pony.treatsReceived && pony.treatsReceived > 0 ? (
                <div
                  className={`border p-2 ${isPopup ? 'rounded-[6px]' : 'rounded-lg'} text-center`}
                  style={{ backgroundColor: `${theme.buttonColor}15`, borderColor: effectiveBorderColor }}
                >
                  <span className="text-[10px] font-medium" style={{ color: theme.textColor }}>
                    Total rewards received: <strong className="font-bold">+{pony.treatsReceived.toLocaleString()} Love</strong>
                  </span>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Footer */}
        <div 
          className={`${isPopup ? 'px-2.5 py-1.5' : 'px-6 py-4'} border-t flex items-center justify-end gap-2 shrink-0`}
          style={{ backgroundColor: isPopup ? 'transparent' : theme.bgColor, borderColor: effectiveBorderColor }}
        >
          <button
            onClick={() => handleSaveProfileChanges(true)}
            className={`${isPopup ? 'px-3 py-1 rounded-[6px] text-[11px]' : 'px-6 py-2 rounded-xl text-xs'} font-bold shadow-md transition-all border cursor-pointer hover:opacity-90`}
            style={{ 
              backgroundColor: theme.buttonColor, 
              color: theme.buttonTextColor, 
              borderColor: effectiveBorderColor 
            }}
          >
            {canEditProfileFields && hasUnsavedProfileChanges ? 'Save & Close' : 'Close'}
          </button>
        </div>
      </div>

      {/* Separate Status Store Modal */}
      {adminSettings.allowExchangeStore && (
        <StatusStoreModal
          isOpen={isStoreOpen && adminSettings.allowExchangeStore}
          onClose={() => setIsStoreOpen(false)}
          pony={pony}
          statuses={statuses}
          onUpdatePony={onUpdatePony}
          onUpdateStatus={isAdmin && !isSimulatingNonAdmin ? handleUpdateStatus : undefined}
          isPonyOwner={isPonyOwner}
          isAdmin={isAdmin && !isSimulatingNonAdmin}
          targetDate={targetDate}
        />
      )}

      {/* Standalone Badge Special Page Modal */}
      <BadgeSpecialPageModal
        isOpen={isBadgeModalOpen}
        onClose={() => {
          setIsBadgeModalOpen(false);
          setSelectedBadgeStatusId(null);
        }}
        status={selectedBadgeStatus}
        statuses={statuses}
        pony={pony}
        isPonyOwner={isPonyOwner}
        isAdmin={isAdmin && !isSimulatingNonAdmin}
        onUpdateStatus={handleUpdateStatus}
        onUpdatePony={isPonyOwner ? onUpdatePony : undefined}
        onAccessDenied={() => {
          setIsBadgeModalOpen(false);
          setSelectedBadgeStatusId(null);
        }}
      />

      {/* 2-Step Gift Confirmation Popup Modal */}
      {isGiftModalOpen && (
        <div
          className={`fixed inset-0 z-[80] flex items-center justify-center ${isPopup ? 'p-3 bg-black/75' : 'p-4 bg-black/85'} animate-in fade-in duration-200`}
          style={isPopup ? { fontFamily: 'system-ui, -apple-system, sans-serif' } : undefined}
        >
          <div 
            className={
              isPopup
                ? 'relative w-full max-w-[300px] border-2 rounded-[10px] shadow-2xl overflow-hidden p-2.5 space-y-2.5 theme-border-hover'
                : 'relative w-full max-w-sm border rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4 theme-border-hover'
            }
            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
          >
            <div 
              className={`flex items-center justify-between border-b ${isPopup ? 'pb-1.5' : 'pb-3'}`} 
              style={{ borderColor: effectiveBorderColor }}
            >
              <div className="flex items-center gap-1.5">
                <Gift className={isPopup ? 'w-4 h-4' : 'w-5 h-5'} style={{ color: theme.buttonColor }} />
                <h3 className={`font-bold ${isPopup ? 'text-[13px]' : 'text-sm'}`} style={{ color: theme.textColor }}>
                  {giftStep === 1 ? `Gift Love to ${pony.name}` : 'Confirm Love Gift'}
                </h3>
              </div>
              <button 
                onClick={() => {
                  setGiftErrorMsg(null);
                  setIsGiftModalOpen(false);
                }} 
                className={isPopup ? 'p-0.5 bg-transparent border-0 hover:opacity-75 cursor-pointer' : 'p-1 rounded-lg border hover:opacity-80 cursor-pointer'}
                style={isPopup ? { color: theme.textColor } : { backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {giftErrorMsg && (
              <div
                role="alert"
                className={`border px-2.5 py-1.5 ${isPopup ? 'rounded-[6px]' : 'rounded-lg'} text-xs font-semibold bg-red-950/60 border-red-500/40 text-red-200`}
              >
                {giftErrorMsg}
              </div>
            )}

            {giftStep === 1 ? (
              <div className={isPopup ? 'space-y-2.5' : 'space-y-4'}>
                <p className="text-xs opacity-85" style={{ color: theme.textColor }}>
                  Type the amount of Love to gift to <strong>{pony.name}</strong>:
                </p>
                <div>
                  <label htmlFor="pony-detail-gift-amount" className="sr-only">Love Gift Amount</label>
                  <input
                    id="pony-detail-gift-amount"
                    name="giftAmount"
                    type="number"
                    min="1"
                    max={Math.min(FIELD_LIMITS.loveAmountMax, Math.max(1, viewerCurrentLove))}
                    autoFocus
                    value={giftInputAmount}
                    onChange={(e) => {
                      setGiftErrorMsg(null);
                      setGiftInputAmount(clampFiniteNumber(e.target.value, 1, FIELD_LIMITS.loveAmountMax, 1));
                    }}
                    className={`w-full border ${isPopup ? 'rounded-[6px] px-2.5 py-1.5 text-sm' : 'rounded-xl px-4 py-2.5 text-lg'} font-bold text-center focus:outline-none`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: theme.textColor }}
                  />
                  <span className="block mt-1 text-[11px] opacity-70 text-right" style={{ color: theme.textColor }}>
                    Your balance: {viewerCurrentLove.toLocaleString()} Love
                  </span>
                </div>

                <div className={`flex justify-end ${isPopup ? 'gap-1.5 pt-1' : 'gap-2 pt-2'}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftErrorMsg(null);
                      setIsGiftModalOpen(false);
                    }}
                    className={`${isPopup ? 'px-2.5 py-1 rounded-[6px] text-[11px] font-bold' : 'px-4 py-2 rounded-xl text-xs font-semibold'} hover:opacity-80 border cursor-pointer`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: theme.textColor }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={giftInputAmount <= 0 || giftInputAmount > viewerCurrentLove}
                    onClick={() => {
                      setGiftErrorMsg(null);
                      setGiftStep(2);
                    }}
                    className={`${isPopup ? 'px-3 py-1 rounded-[6px] text-[11px]' : 'px-5 py-2 rounded-xl text-xs'} font-bold border transition-all cursor-pointer disabled:opacity-50`}
                    style={{ 
                      backgroundColor: theme.buttonColor, 
                      color: theme.buttonTextColor, 
                      borderColor: effectiveBorderColor 
                    }}
                  >
                    Confirm
                  </button>
                </div>
              </div>
            ) : (
              <div className={isPopup ? 'space-y-2.5' : 'space-y-4'}>
                <div 
                  className={`${isPopup ? 'p-2 rounded-[6px]' : 'p-3.5 rounded-xl'} border text-center space-y-1`} 
                  style={{ backgroundColor: popupCardBg, borderColor: effectiveBorderColor }}
                >
                  <p className={`${isPopup ? 'text-[13px]' : 'text-sm'} font-bold`} style={{ color: theme.textColor }}>
                    Are you sure?
                  </p>
                  <p className="text-xs opacity-85 leading-relaxed" style={{ color: theme.textColor }}>
                    You are about to transfer <strong className="font-extrabold">{giftInputAmount.toLocaleString()} Love</strong> from your balance to <strong className="font-extrabold">{pony.name}</strong>.
                  </p>
                </div>

                <div className={`flex justify-end ${isPopup ? 'gap-1.5 pt-1' : 'gap-2 pt-2'}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftErrorMsg(null);
                      setGiftStep(1);
                    }}
                    className={`${isPopup ? 'px-2.5 py-1 rounded-[6px] text-[11px] font-bold' : 'px-4 py-2 rounded-xl text-xs font-semibold'} hover:opacity-80 border cursor-pointer`}
                    style={{ backgroundColor: popupInputBg, borderColor: effectiveBorderColor, color: theme.textColor }}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await handleSendGift(giftInputAmount);
                      if (ok) {
                        setIsGiftModalOpen(false);
                      }
                    }}
                    className={`${isPopup ? 'px-3 py-1 rounded-[6px] text-[11px]' : 'px-5 py-2 rounded-xl text-xs'} font-bold border transition-all cursor-pointer hover:opacity-90 shadow-lg`}
                    style={{ 
                      backgroundColor: theme.buttonColor, 
                      color: theme.buttonTextColor, 
                      borderColor: effectiveBorderColor,
                    }}
                  >
                    Yes, Confirm Gift
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Connected Ponies Modal */}
      <ConnectedPoniesModal
        isOpen={isConnectedPoniesModalOpen}
        onClose={() => setIsConnectedPoniesModalOpen(false)}
        pony={pony}
        connections={connections}
        allPonies={allPonies}
        targetDate={targetDate}
        statuses={statuses}
        livePulseTick={livePulseTick}
        onNavigateToPony={onNavigateToPony}
        onUpdatePony={onUpdatePony}
        onDeleteConnection={onDeleteConnection}
        isAdmin={isAdmin}
        isOwner={isPonyOwner}
      />
      {/* Owned Ponies Modal */}
      <OwnedPoniesModal
        isOpen={isOwnedPoniesModalOpen}
        onClose={() => setIsOwnedPoniesModalOpen(false)}
        ownedPonies={ownedPoniesList}
        onSelectPony={(id) => onNavigateToPony(id)}
        isOwner={isPonyOwner}
        onDeletePony={onDeletePony}
      />

      {/* Image Cropper Modal */}
      <ImageCropperModal
        isOpen={!!cropperRawImage && adminSettings.allowAvatarImageUpload}
        imageSrc={cropperRawImage}
        onClose={() => setCropperRawImage(null)}
        onCropComplete={(croppedDataUrl) => {
          const safeUrl = sanitizeImageSrc(croppedDataUrl);
          if (!safeUrl) {
            setProfileNotice('Invalid cropped image output.');
            setCropperRawImage(null);
            return;
          }
          const nextDraft = { ...profileDraft, avatarIcon: safeUrl };
          setProfileDraft(nextDraft);
          setCropperRawImage(null);
          if (canEditProfileFields) {
            const nextTimestamp = !isAdmin && isPonyOwner ? new Date().toISOString() : pony.lastProfileUpdateAt;
            const updatedPony = sanitizePonyPayload({
              ...pony,
              ...nextDraft,
              name: sanitizeText(nextDraft.name, FIELD_LIMITS.ponyName) || pony.name,
              avatarIcon: safeUrl,
              lastProfileUpdateAt: nextTimestamp,
            }, pony.name);
            lastSyncedBaseRef.current = buildDraftFromPony(updatedPony);
            onUpdatePony(updatedPony);
            setNowMs(Date.now());
            setProfileNotice('Avatar image uploaded and saved successfully!');
          } else {
            setProfileNotice('Custom avatar ready — click Save Profile or Save & Close to save.');
          }
        }}
        title={`Crop & Zoom ${pony.name}'s Avatar`}
        outputWidth={400}
        outputHeight={400}
      />
    </div>
  );
};
