import React, { useState, useEffect, useMemo, useRef } from 'react';
import { CustomStatus, PonyNode } from '../types/pony';
import { X, Plus, Trash2, Edit3, AlertCircle } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { resizeImageToMax } from '../utils/imageUtils';
import { BadgeSpecialPageModal } from './BadgeSpecialPageModal';
import {
  FIELD_LIMITS,
  clampFiniteNumber,
  isSafeImageSrc,
  sanitizeAvatarIcon,
  sanitizeCssColor,
  sanitizeImageSrc,
  sanitizeLiveInput,
  sanitizeStatusPayload,
  sanitizeText,
} from '../utils/inputValidation';

interface StatusManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  statuses: CustomStatus[];
  onUpdateStatuses: (statuses: CustomStatus[]) => void;
  ponies: PonyNode[];
}

const COLOR_OPTIONS = [
  '#10b981', // Emerald
  '#94a3b8', // Slate
  '#ef4444', // Red
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Violet
  '#06b6d4', // Cyan
  '#3b82f6', // Blue
];

export const StatusManagerModal: React.FC<StatusManagerModalProps> = ({
  isOpen,
  onClose,
  statuses,
  onUpdateStatuses,
  ponies,
}) => {
  const [activeTab, setActiveTab] = useState<'statuses' | 'store'>('statuses');
  const [newName, setNewName] = useState('');
  const [newMultiplier, setNewMultiplier] = useState<number>(1.5);
  const [newPrice, setNewPrice] = useState<number>(250);
  const [newBadgeIcon, setNewBadgeIcon] = useState('⚡');
  const [newColor, setNewColor] = useState('#ec4899');
  const [newAllowMagicAndAccounting, setNewAllowMagicAndAccounting] = useState<boolean>(false);

  const { theme, storeBorders, addStoreBorder, updateStoreBorder, deleteStoreBorder } = useSettings();
  const effectiveBorderColor = theme.transparentAllBorders ? 'transparent' : theme.borderColor;

  const [newBorderName, setNewBorderName] = useState('');
  const [newBorderPrice, setNewBorderPrice] = useState<number>(500);
  const [newBorderIcon, setNewBorderIcon] = useState('🌟');
  const [newBorderColor, setNewBorderColor] = useState('#ec4899');
  const [editingBadgeStatusId, setEditingBadgeStatusId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Buffered status edits prevent Firestore onSnapshot re-sorting from stealing input focus while typing
  const [draftStatuses, setDraftStatuses] = useState<CustomStatus[]>(statuses);
  const draftStatusesRef = useRef<CustomStatus[]>(statuses);
  const statusCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!statusCommitTimerRef.current) {
      draftStatusesRef.current = statuses;
      setDraftStatuses(statuses);
    }
  }, [statuses]);

  const [borderPriceDrafts, setBorderPriceDrafts] = useState<Record<string, number>>({});
  useEffect(() => {
    setBorderPriceDrafts((prev) => {
      const next: Record<string, number> = {};
      storeBorders.forEach((b) => {
        next[b.id] = prev[b.id] !== undefined && prev[b.id] !== b.price ? b.price : b.price;
      });
      return next;
    });
  }, [storeBorders]);

  const flushPendingCommits = () => {
    if (statusCommitTimerRef.current) {
      clearTimeout(statusCommitTimerRef.current);
      statusCommitTimerRef.current = null;
      onUpdateStatuses(draftStatusesRef.current);
    }
  };

  useEffect(() => {
    return () => {
      if (statusCommitTimerRef.current) {
        clearTimeout(statusCommitTimerRef.current);
        statusCommitTimerRef.current = null;
      }
    };
  }, []);

  const editingBadgeStatus = useMemo(
    () => draftStatuses.find((s) => s.id === editingBadgeStatusId) || null,
    [draftStatuses, editingBadgeStatusId]
  );

  if (!isOpen) return null;

  const handleClose = () => {
    flushPendingCommits();
    onClose();
  };

  const handleUpdateBorderPrice = (id: string, price: number, commit = false) => {
    const cleanPrice = clampFiniteNumber(price, 0, FIELD_LIMITS.loveAmountMax, 0);
    setBorderPriceDrafts((prev) => ({ ...prev, [id]: cleanPrice }));
    if (commit) {
      void updateStoreBorder(id, { price: cleanPrice });
    }
  };

  const handleDeleteBorder = (id: string) => {
    void deleteStoreBorder(id);
  };

  const handleAddBorder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(newBorderName, FIELD_LIMITS.shortField);
    if (!cleanName) return;
    const safeColor = sanitizeCssColor(newBorderColor, '#ec4899');
    const newBorder = {
      id: `custom-border-${Date.now()}`,
      name: cleanName,
      price: clampFiniteNumber(newBorderPrice, 0, FIELD_LIMITS.loveAmountMax, 0),
      icon: sanitizeAvatarIcon(newBorderIcon, '🌟'),
      borderColor: safeColor,
      glowColor: safeColor,
      description: 'Custom admin store profile border',
    };
    void addStoreBorder(newBorder);
    setNewBorderName('');
    setNewBorderIcon('🌟');
    setStatusError(null);
  };

  const commitStatusesImmediate = (nextList: CustomStatus[]) => {
    if (statusCommitTimerRef.current) {
      clearTimeout(statusCommitTimerRef.current);
      statusCommitTimerRef.current = null;
    }
    const sanitized = nextList.map(sanitizeStatusPayload);
    draftStatusesRef.current = sanitized;
    setDraftStatuses(sanitized);
    onUpdateStatuses(sanitized);
  };

  const handleAddStatus = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(newName, FIELD_LIMITS.shortField);
    if (!cleanName) return;

    const id = `status-${Date.now().toString().slice(-4)}`;
    const newStatus = sanitizeStatusPayload({
      id,
      name: cleanName,
      multiplier: clampFiniteNumber(newMultiplier, 0, 100, 1.0),
      color: sanitizeCssColor(newColor, '#ec4899'),
      price: clampFiniteNumber(newPrice, 0, FIELD_LIMITS.loveAmountMax, 0),
      badgeIcon: newBadgeIcon,
      allowMagicAndAccounting: newAllowMagicAndAccounting,
    });

    commitStatusesImmediate([...draftStatusesRef.current, newStatus]);
    setNewName('');
    setNewMultiplier(1.5);
    setNewPrice(250);
    setNewAllowMagicAndAccounting(false);
    setStatusError(null);
  };

  const handleUpdate = (id: string, updatedFields: Partial<CustomStatus>, immediate = false) => {
    const nextList = draftStatusesRef.current.map((s) =>
      s.id === id ? { ...s, ...updatedFields } : s
    );
    if (immediate) {
      commitStatusesImmediate(nextList);
      return;
    }
    draftStatusesRef.current = nextList;
    setDraftStatuses(nextList);
    if (statusCommitTimerRef.current) {
      clearTimeout(statusCommitTimerRef.current);
    }
    statusCommitTimerRef.current = setTimeout(() => {
      statusCommitTimerRef.current = null;
      const sanitized = draftStatusesRef.current.map(sanitizeStatusPayload);
      draftStatusesRef.current = sanitized;
      onUpdateStatuses(sanitized);
    }, 450);
  };

  const handleDelete = (id: string) => {
    if (draftStatusesRef.current.length <= 1) {
      setStatusError('You must have at least one status in the network.');
      return;
    }
    setStatusError(null);
    commitStatusesImmediate(draftStatusesRef.current.filter((s) => s.id !== id));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-xl border rounded-2xl shadow-2xl flex flex-col overflow-hidden theme-border-hover"
        style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
      >
        
        {/* Header */}
        <div 
          className="flex items-center justify-between px-6 py-4 border-b"
          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
        >
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="text-base font-bold" style={{ color: theme.textColor }}>Manager</h2>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg border hover:opacity-80 cursor-pointer transition-opacity"
            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Admin Tabs */}
        <div 
          className="flex border-b px-6 pt-3 gap-3"
          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('statuses')}
            className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'statuses' ? 'opacity-100' : 'opacity-60 hover:opacity-90'
            }`}
            style={{ color: theme.textColor, borderColor: activeTab === 'statuses' ? theme.textColor : 'transparent' }}
          >
            Statuses
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('store')}
            className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeTab === 'store' ? 'opacity-100' : 'opacity-60 hover:opacity-90'
            }`}
            style={{ color: theme.textColor, borderColor: activeTab === 'store' ? theme.textColor : 'transparent' }}
          >
            Borders
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs overflow-y-auto max-h-[70vh]">
          {statusError && (
            <div className="p-2.5 rounded-xl bg-red-950/80 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{statusError}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusError(null)}
                className="text-red-300 hover:text-white text-[11px] font-bold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
          {activeTab === 'statuses' ? (
            <>
          
          {/* Add New Status Form */}
          <form 
            onSubmit={handleAddStatus} 
            className="p-4 rounded-xl border space-y-3 theme-border-hover"
            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
          >
            <span className="font-bold block text-xs uppercase tracking-wider" style={{ color: theme.textColor }}>
              Create New Status Rank
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="new-status-name" className="block mb-1 opacity-70" style={{ color: theme.textColor }}>Status Name</label>
                <input
                  id="new-status-name"
                  name="statusName"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.shortField}
                  placeholder="e.g. Super Love Bloom"
                  value={newName}
                  onChange={(e) => setNewName(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                  className="w-full border rounded-lg px-3 py-1.5 focus:outline-none theme-border-hover"
                  style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                />
              </div>

              <div>
                <label htmlFor="new-status-multiplier" className="block mb-1 opacity-70" style={{ color: theme.textColor }}>Multiplier (x)</label>
                <input
                  id="new-status-multiplier"
                  name="multiplier"
                  type="number"
                  step="0.05"
                  min="0"
                  max="100"
                  required
                  value={newMultiplier}
                  onChange={(e) => setNewMultiplier(clampFiniteNumber(e.target.value, 0, 100, 0))}
                  className="w-full border rounded-lg px-3 py-1.5 font-bold focus:outline-none theme-border-hover"
                  style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                />
              </div>

              <div>
                <label htmlFor="new-status-price" className="block mb-1 opacity-70" style={{ color: theme.textColor }}>Price (Love)</label>
                <input
                  id="new-status-price"
                  name="price"
                  type="number"
                  min="0"
                  max={FIELD_LIMITS.loveAmountMax}
                  step="50"
                  value={newPrice}
                  onChange={(e) => setNewPrice(clampFiniteNumber(e.target.value, 0, FIELD_LIMITS.loveAmountMax, 0))}
                  className="w-full border rounded-lg px-3 py-1.5 font-bold focus:outline-none theme-border-hover"
                  style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div>
                <label htmlFor="new-status-badge-icon" className="block mb-1 opacity-70" style={{ color: theme.textColor }}>Badge Color & Icon</label>
                <div className="flex items-center gap-2">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewColor(c)}
                      className={`w-6 h-6 rounded-full border-2 ${
                        newColor === c ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <input
                    id="new-status-badge-icon"
                    name="badgeIcon"
                    type="text"
                    maxLength={FIELD_LIMITS.emoticon}
                    value={isSafeImageSrc(newBadgeIcon) ? '🖼️' : newBadgeIcon}
                    onChange={(e) => setNewBadgeIcon(sanitizeLiveInput(e.target.value, FIELD_LIMITS.emoticon))}
                    placeholder="Icon"
                    className="w-12 border rounded-lg px-1.5 py-1 text-center text-sm font-bold focus:outline-none theme-border-hover"
                    style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                    title="Badge Icon Emoji"
                    disabled={isSafeImageSrc(newBadgeIcon)}
                  />
                  <label htmlFor="new-status-badge-upload" className="cursor-pointer">
                    <input
                      id="new-status-badge-upload"
                      name="badgeUpload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) {
                          setStatusError(null);
                          try {
                            const resized = await resizeImageToMax(file, 400, 400);
                            const safeUrl = sanitizeImageSrc(resized);
                            if (!safeUrl) {
                              setStatusError('Invalid or unsupported image file.');
                              return;
                            }
                            setNewBadgeIcon(safeUrl);
                          } catch (err: any) {
                            console.error(err);
                            setStatusError(err?.message || 'Could not load selected image.');
                          }
                        }
                      }}
                    />
                    <span
                      className="text-[10px] px-2 py-1 rounded border hover:opacity-80 transition-opacity"
                      style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                    >
                      Upload Img
                    </span>
                  </label>
                  {isSafeImageSrc(newBadgeIcon) && (
                    <button
                      type="button"
                      onClick={() => setNewBadgeIcon('⚡')}
                      className="text-[9px] text-red-400 hover:text-red-300"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <label htmlFor="new-status-magic-accounting" className="flex items-center gap-1.5 cursor-pointer text-[11px] pt-1" style={{ color: theme.textColor }}>
                <input
                  id="new-status-magic-accounting"
                  name="allowMagicAndAccounting"
                  type="checkbox"
                  checked={newAllowMagicAndAccounting}
                  onChange={(e) => setNewAllowMagicAndAccounting(e.target.checked)}
                  className="rounded text-pink-500 focus:ring-pink-500 w-3.5 h-3.5"
                  style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                />
                <span>Allow Magic Power & Accounting View</span>
              </label>

              <button
                type="submit"
                className="ml-auto px-4 py-1.5 rounded-lg font-bold flex items-center gap-1.5 shadow-md transition-all border cursor-pointer theme-border-hover"
                style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Status
              </button>
            </div>
          </form>

          {/* Existing Statuses List */}
          <div className="space-y-2">
            <span className="font-bold block text-xs uppercase tracking-wider opacity-70" style={{ color: theme.textColor }}>
              Configured Status Multipliers & Prices ({draftStatuses.length})
            </span>

            <div className="space-y-2">
              {draftStatuses.map((status) => {
                const count = ponies.filter(
                  (p) => p.status === status.id || p.status === status.name
                ).length;

                return (
                  <div
                    key={status.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border text-xs theme-border-hover"
                    style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                  >
                    <div className="flex items-center gap-2.5 flex-1 min-w-[150px]">
                      <span
                        className="w-3.5 h-3.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: status.color }}
                      />
                      <div className="w-8 h-8 rounded border flex items-center justify-center shrink-0 overflow-hidden" style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}>
                        {isSafeImageSrc(status.badgeIcon) ? (
                          <img src={sanitizeImageSrc(status.badgeIcon)} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-sm">{status.badgeIcon || '⭐'}</span>
                        )}
                      </div>
                      <input
                        id={`status-icon-${status.id}`}
                        name={`status-icon-${status.id}`}
                        type="text"
                        maxLength={FIELD_LIMITS.emoticon}
                        value={isSafeImageSrc(status.badgeIcon) ? '🖼️' : status.badgeIcon || '⭐'}
                        onChange={(e) =>
                          handleUpdate(status.id, { badgeIcon: sanitizeLiveInput(e.target.value, FIELD_LIMITS.emoticon) })
                        }
                        onBlur={flushPendingCommits}
                        className="w-10 border rounded text-center text-xs p-1"
                        style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                        title="Badge Icon (Emoji or Image URL)"
                        aria-label={`Badge icon for ${status.name}`}
                        disabled={isSafeImageSrc(status.badgeIcon)}
                      />
                      <label htmlFor={`status-file-${status.id}`} className="cursor-pointer">
                        <input
                          id={`status-file-${status.id}`}
                          name={`status-file-${status.id}`}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) {
                              setStatusError(null);
                              try {
                                const resized = await resizeImageToMax(file, 400, 400);
                                const safeUrl = sanitizeImageSrc(resized);
                                if (!safeUrl) {
                                  setStatusError('Invalid or unsupported image file.');
                                  return;
                                }
                                handleUpdate(status.id, { badgeIcon: safeUrl }, true);
                              } catch (err: any) {
                                console.error(err);
                                setStatusError(err?.message || 'Could not load selected image.');
                              }
                            }
                          }}
                        />
                        <span
                          className="text-[9px] px-1.5 py-0.5 rounded border hover:opacity-80 transition-opacity"
                          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                        >
                          Img
                        </span>
                      </label>
                      {isSafeImageSrc(status.badgeIcon) && (
                        <button
                          type="button"
                          onClick={() => handleUpdate(status.id, { badgeIcon: '⚡' }, true)}
                          className="text-[9px] text-red-400 hover:text-red-300"
                        >
                          ✕
                        </button>
                      )}
                      <input
                        id={`status-name-${status.id}`}
                        name={`status-name-${status.id}`}
                        type="text"
                        maxLength={FIELD_LIMITS.shortField}
                        value={status.name}
                        onChange={(e) =>
                          handleUpdate(status.id, { name: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) })
                        }
                        onBlur={flushPendingCommits}
                        className="bg-transparent font-bold border-b border-transparent focus:outline-none flex-1"
                        style={{ color: theme.textColor }}
                        aria-label={`Status name for ${status.name}`}
                      />
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      <label htmlFor={`status-magic-${status.id}`} className="flex items-center gap-1 cursor-pointer text-[10px]" style={{ color: theme.textColor }}>
                        <input
                          id={`status-magic-${status.id}`}
                          name={`status-magic-${status.id}`}
                          type="checkbox"
                          checked={!!status.allowMagicAndAccounting}
                          onChange={(e) => handleUpdate(status.id, { allowMagicAndAccounting: e.target.checked }, true)}
                          className="rounded text-pink-500 focus:ring-pink-500 w-3 h-3"
                          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                        />
                        <span>Magic & Accounting View</span>
                      </label>

                      <div className="flex items-center gap-1">
                        <label htmlFor={`status-mult-${status.id}`} className="opacity-70" style={{ color: theme.textColor }}>Mult:</label>
                        <input
                          id={`status-mult-${status.id}`}
                          name={`status-mult-${status.id}`}
                          type="number"
                          step="0.05"
                          min="0"
                          max="100"
                          value={status.multiplier}
                          onChange={(e) =>
                            handleUpdate(status.id, {
                              multiplier: clampFiniteNumber(e.target.value, 0, 100, 0),
                            })
                          }
                          onBlur={flushPendingCommits}
                          className="w-14 border rounded px-1 py-0.5 text-center font-bold focus:outline-none"
                          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                        />
                        <span className="opacity-60" style={{ color: theme.textColor }}>x</span>
                      </div>

                      <div className="flex items-center gap-1">
                        <label htmlFor={`status-price-${status.id}`} className="opacity-70" style={{ color: theme.textColor }}>Price:</label>
                        <input
                          id={`status-price-${status.id}`}
                          name={`status-price-${status.id}`}
                          type="number"
                          step="25"
                          min="0"
                          max={FIELD_LIMITS.loveAmountMax}
                          value={status.price ?? 0}
                          onChange={(e) =>
                            handleUpdate(status.id, {
                              price: clampFiniteNumber(e.target.value, 0, FIELD_LIMITS.loveAmountMax, 0),
                            })
                          }
                          onBlur={flushPendingCommits}
                          className="w-16 border rounded px-1 py-0.5 text-center font-bold focus:outline-none"
                          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                        />
                        <span className="opacity-60 text-[10px]" style={{ color: theme.textColor }}>Love</span>
                      </div>

                      <span 
                        className="text-[11px] px-2 py-0.5 rounded border"
                        style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                      >
                        {count} {count === 1 ? 'pony' : 'ponies'}
                      </span>
                      
                      <button
                        type="button"
                        onClick={() => {
                          flushPendingCommits();
                          setEditingBadgeStatusId(status.id);
                        }}
                        className="p-1 rounded border hover:opacity-80 cursor-pointer"
                        style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                        title="Edit Badge Page"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(status.id)}
                        className="p-1 rounded bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-800/40"
                        title="Delete status"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Add Store Border Form */}
              <form 
                onSubmit={handleAddBorder}
                className="p-4 rounded-xl border space-y-3 theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
              >
                <span className="font-bold block text-xs uppercase tracking-wider" style={{ color: theme.textColor }}>
                  Create Border
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="new-border-name" className="block mb-1 opacity-70" style={{ color: theme.textColor }}>Border Name</label>
                    <input
                      id="new-border-name"
                      name="borderName"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.shortField}
                      placeholder="e.g. Celestial Starlight"
                      value={newBorderName}
                      onChange={(e) => setNewBorderName(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                      className="w-full border rounded-lg px-3 py-1.5 focus:outline-none"
                      style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                    />
                  </div>

                  <div>
                    <label htmlFor="new-border-price" className="block mb-1 opacity-70" style={{ color: theme.textColor }}>Price (Love)</label>
                    <input
                      id="new-border-price"
                      name="borderPrice"
                      type="number"
                      min="0"
                      max={FIELD_LIMITS.loveAmountMax}
                      step="50"
                      value={newBorderPrice}
                      onChange={(e) => setNewBorderPrice(clampFiniteNumber(e.target.value, 0, FIELD_LIMITS.loveAmountMax, 0))}
                      className="w-full border rounded-lg px-3 py-1.5 font-bold focus:outline-none"
                      style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                    />
                  </div>

                  <div>
                    <label htmlFor="new-border-icon" className="block mb-1 opacity-70" style={{ color: theme.textColor }}>Icon (Emoji / Img)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="new-border-icon"
                        name="borderIcon"
                        type="text"
                        maxLength={FIELD_LIMITS.emoticon}
                        value={isSafeImageSrc(newBorderIcon) ? '🖼️' : newBorderIcon}
                        disabled={isSafeImageSrc(newBorderIcon)}
                        onChange={(e) => setNewBorderIcon(sanitizeLiveInput(e.target.value, FIELD_LIMITS.emoticon))}
                        className="w-full border rounded-lg px-2 py-1.5 text-center font-bold focus:outline-none"
                        style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                      />
                      <label htmlFor="new-border-upload-file" className="cursor-pointer shrink-0">
                        <input
                          id="new-border-upload-file"
                          name="borderUploadFile"
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) {
                              setStatusError(null);
                              try {
                                const resized = await resizeImageToMax(file, 400, 400);
                                const safeUrl = sanitizeImageSrc(resized);
                                if (!safeUrl) {
                                  setStatusError('Invalid or unsupported image file.');
                                  return;
                                }
                                setNewBorderIcon(safeUrl);
                              } catch (err: any) {
                                console.error(err);
                                setStatusError(err?.message || 'Could not load selected image.');
                              }
                            }
                          }}
                        />
                        <span
                          className="text-[10px] px-2 py-1 rounded border hover:opacity-80 transition-opacity"
                          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                        >
                          Img
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <label htmlFor="new-border-color" className="opacity-70" style={{ color: theme.textColor }}>Glow Color:</label>
                    <input
                      id="new-border-color"
                      name="borderColor"
                      type="color"
                      value={newBorderColor}
                      onChange={(e) => setNewBorderColor(e.target.value)}
                      className="w-7 h-7 bg-transparent border-0 cursor-pointer"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg font-bold flex items-center gap-1.5 shadow-md border cursor-pointer"
                    style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
                  >
                    <Plus className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
                    Add Border to Exchange
                  </button>
                </div>
              </form>

              {/* Manage Existing Store Borders */}
              <div className="space-y-2">
                <span className="font-bold block text-xs uppercase tracking-wider opacity-70" style={{ color: theme.textColor }}>
                  Borders ({storeBorders.length})
                </span>

                <div className="space-y-2">
                  {storeBorders.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border text-xs theme-border-hover"
                      style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span 
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-base border-2 font-bold shrink-0 overflow-hidden"
                          style={{ borderColor: sanitizeCssColor(b.borderColor, '#ec4899'), backgroundColor: `${sanitizeCssColor(b.borderColor, '#ec4899')}20` }}
                        >
                          {isSafeImageSrc(b.icon) ? (
                            <img src={sanitizeImageSrc(b.icon)} alt={b.name} className="w-full h-full object-cover" />
                          ) : (
                            b.icon
                          )}
                        </span>
                        <div className="min-w-0">
                          <strong className="block text-xs truncate" style={{ color: theme.textColor }}>{b.name}</strong>
                          <span className="text-[10px] opacity-60 block truncate">{b.description}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex items-center gap-1">
                          <label htmlFor={`border-price-${b.id}`} className="opacity-70 text-[11px]" style={{ color: theme.textColor }}>Price:</label>
                          <input
                            id={`border-price-${b.id}`}
                            name={`border-price-${b.id}`}
                            type="number"
                            step="50"
                            min="0"
                            max={FIELD_LIMITS.loveAmountMax}
                            value={borderPriceDrafts[b.id] ?? b.price}
                            onChange={(e) => handleUpdateBorderPrice(b.id, Number(e.target.value), false)}
                            onBlur={(e) => handleUpdateBorderPrice(b.id, Number(e.target.value), true)}
                            className="w-20 border rounded px-1.5 py-0.5 text-center font-bold focus:outline-none text-xs"
                            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                          />
                          <span className="opacity-60 text-[10px]" style={{ color: theme.textColor }}>Love</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteBorder(b.id)}
                          className="p-1 rounded bg-red-950/30 hover:bg-red-900/50 text-red-400 border border-red-800/40"
                          title="Remove border from store"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div 
          className="px-6 py-4 border-t flex justify-end"
          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
        >
          <button
            onClick={handleClose}
            className="px-5 py-2 rounded-xl font-bold text-xs border cursor-pointer theme-border-hover"
            style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
          >
            Done
          </button>
        </div>
      </div>

      {/* Template Badge Special Page Editor Modal */}
      <BadgeSpecialPageModal
        isOpen={!!editingBadgeStatus}
        onClose={() => setEditingBadgeStatusId(null)}
        status={editingBadgeStatus}
        pony={null}
        isAdmin={true}
        initialEditing={true}
        onUpdateStatus={(updated) => {
          commitStatusesImmediate(
            draftStatusesRef.current.map((s) => (s.id === updated.id ? updated : s))
          );
        }}
      />
    </div>
  );
};
