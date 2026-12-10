import React, { useState, useMemo } from 'react';
import { 
  PonyNode, 
  WebConnection, 
  CustomStatus, 
  EditableHeaders, 
  DEFAULT_PONY_CAPACITY 
} from '../types/pony';
import { useSettings } from '../context/SettingsContext';
import { 
  calculateDaysActive, 
  calculatePonyDailyRate, 
  calculatePonyAccumulatedLove,
  sortPonies,
  filterPoniesBySearch,
  PONY_SORT_OPTIONS,
  PonySortKey
} from '../utils/calculations';
import { resizeImageToMax } from '../utils/imageUtils';
import {
  FIELD_LIMITS,
  clampFiniteNumber,
  isSafeImageSrc,
  sanitizeImageSrc,
  sanitizeLiveInput,
  sanitizeText,
} from '../utils/inputValidation';
import { 
  X, 
  Plus, 
  Trash2, 
  Copy, 
  Sparkles,
  Search,
  Eye,
  Upload,
  AlertCircle
} from 'lucide-react';

interface BulkEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  ponies: PonyNode[];
  connections?: WebConnection[];
  onUpdatePony: (pony: PonyNode) => void;
  onDeletePony: (id: string) => void;
  onAddPony: (pony: PonyNode) => void;
  targetDate: string;
  statuses: CustomStatus[];
  headers: EditableHeaders;
  onUpdateHeaders: (headers: EditableHeaders) => void;
  onOpenStatusManager: () => void;
  isAdmin: boolean;
  onGiveTreat: (ponyId: string, amount: number) => void;
  onUpdatePayout: (ponyId: string, percentage: number) => void;
  onTogglePonyAdmin: (ponyId: string, isAppAdmin: boolean) => void;
  onOpenAdminPopup?: (type: any, title: string, message: string, confirmLabel: string, onConfirm: (val?: any) => void, entityName?: string) => void;
  onNavigateToPony: (id: string) => void;
}

export const BulkEditorModal: React.FC<BulkEditorModalProps> = ({
  isOpen,
  onClose,
  ponies,
  connections = [],
  onUpdatePony,
  onDeletePony,
  onAddPony,
  targetDate,
  statuses,
  headers,
  onUpdateHeaders,
  onOpenStatusManager,
  isAdmin: _isAdmin,
  onGiveTreat,
  onUpdatePayout,
  onTogglePonyAdmin,
  onOpenAdminPopup,
  onNavigateToPony,
}) => {
  const { theme, adminSettings } = useSettings();
  const effectiveBorderColor = theme.transparentAllBorders ? 'transparent' : theme.borderColor;
  const [sortKey, setSortKey] = useState<PonySortKey>('name_asc');
  const [modalSearchQuery, setModalSearchQuery] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const sortedAndFilteredPonies = useMemo(() => {
    const filtered = filterPoniesBySearch(ponies, modalSearchQuery);
    return sortPonies(filtered, sortKey, connections, statuses, targetDate);
  }, [ponies, modalSearchQuery, sortKey, connections, statuses, targetDate]);

  if (!isOpen) return null;

  const handleDuplicate = (pony: PonyNode) => {
    const newId = `pony-${Date.now().toString().slice(-4)}`;
    const copySuffix = ' (Copy)';
    const baseName = sanitizeText(pony.name, FIELD_LIMITS.ponyName - copySuffix.length) || 'Pony';
    const cloned: PonyNode = {
      ...pony,
      id: newId,
      name: `${baseName}${copySuffix}`,
      x: pony.x + 35,
      y: pony.y + 35,
    };
    onAddPony(cloned);
  };

  const handleQuickAdd = () => {
    const count = ponies.length + 1;
    const newPony: PonyNode = {
      id: `pony-${Date.now().toString().slice(-4)}`,
      name: `Pony ${count}`,
      species: 'Pegasus',
      element: 'Harmonic Love',
      location: 'Ponyville',
      color: '#ec4899',
      accentColor: '#f472b6',
      avatarIcon: '💖',
      notes: '',
      x: 450 + (Math.random() - 0.5) * 200,
      y: 300 + (Math.random() - 0.5) * 150,
      loveRatePerDay: DEFAULT_PONY_CAPACITY,
      startDate: new Date().toISOString().split('T')[0],
      status: statuses[0]?.id || 'active',
      targetRecipientId: null,
    };
    onAddPony(newPony);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-7xl max-h-[92vh] border rounded-2xl shadow-2xl flex flex-col overflow-hidden theme-border-hover"
        style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
      >
        
        {/* Modal Header */}
        <div 
          className="flex items-center justify-between px-6 py-4 border-b"
          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
        >
          <div className="flex items-center gap-3">
            <div>
              <input
                id="bulk-matrix-title"
                name="matrixTitle"
                type="text"
                maxLength={FIELD_LIMITS.headerTitle}
                value={headers.matrixTitle}
                onChange={(e) => onUpdateHeaders({ ...headers, matrixTitle: sanitizeLiveInput(e.target.value, FIELD_LIMITS.headerTitle) })}
                className="text-lg font-bold bg-transparent border-b border-transparent focus:outline-none"
                style={{ color: theme.textColor }}
                title="Click to rename"
                aria-label="Matrix title"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenStatusManager}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer theme-border-hover"
              style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
              Statuses
            </button>

            <button
              onClick={handleQuickAdd}
              className="px-4 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 shadow-md transition-all border cursor-pointer theme-border-hover"
              style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Pony
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg border hover:opacity-80 cursor-pointer transition-opacity"
              style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Table */}
        <div className="flex-1 overflow-auto p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-1 min-w-[200px] max-w-md relative">
              <Search className="w-3.5 h-3.5 absolute left-3 pointer-events-none opacity-70" style={{ color: theme.textColor }} />
              <input
                id="bulk-modal-search"
                name="modalSearchQuery"
                type="text"
                maxLength={FIELD_LIMITS.searchQuery}
                value={modalSearchQuery}
                onChange={(e) => setModalSearchQuery(sanitizeLiveInput(e.target.value, FIELD_LIMITS.searchQuery))}
                placeholder="Search ponies in full table..."
                className="w-full border rounded-xl pl-9 pr-8 py-1.5 text-xs focus:outline-none shadow-inner theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                aria-label="Search ponies in full table"
              />
              {modalSearchQuery && (
                <button
                  onClick={() => setModalSearchQuery('')}
                  className="absolute right-2.5 hover:opacity-100 opacity-70 cursor-pointer"
                  style={{ color: theme.textColor }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="bulk-sort-key" className="font-medium opacity-70" style={{ color: theme.textColor }}>Sort by:</label>
              <select
                id="bulk-sort-key"
                name="sortKey"
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as PonySortKey)}
                className="border rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                aria-label="Sort ponies by"
              >
                {PONY_SORT_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value} style={{ backgroundColor: theme.bgColor, color: theme.textColor }}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {uploadError && (
            <div className="mb-4 p-2.5 rounded-xl bg-red-950/80 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{uploadError}</span>
              </div>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                className="text-red-300 hover:text-white text-[11px] font-bold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
          <div 
            className="border rounded-xl theme-border-hover overflow-x-auto"
            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
          >
            <table className="min-w-max text-left text-xs w-full" style={{ color: theme.textColor }}>
              <thead 
                className="uppercase tracking-wider text-[11px] border-b"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              >
                <tr>
                  <th className="py-3 px-3 font-semibold text-left whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colName}</span>
                  </th>
                  <th className="py-3 px-3 font-semibold text-left whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colSpeciesElement}</span>
                  </th>
                  <th className="py-3 px-3 font-semibold text-center whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colLoveDay}</span>
                  </th>
                  <th className="py-3 px-3 font-semibold text-left whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colStatus}</span>
                  </th>
                  <th className="py-3 px-3 font-semibold text-left whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colStartDate}</span>
                  </th>
                  <th className="py-3 px-3 font-semibold text-center whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colDays}</span>
                  </th>
                  <th className="py-3 px-3 font-semibold text-center whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colTotal}</span>
                  </th>
                  <th className="py-3 px-3 font-semibold text-left whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colRecipient}</span>
                  </th>
                  <th className="py-3 px-3 font-semibold text-center text-amber-400 whitespace-nowrap">Admin</th>
                  <th className="py-3 px-3 font-semibold text-center whitespace-nowrap" style={{ color: theme.textColor }}>Payout %</th>
                  <th className="py-3 px-3 font-semibold text-center whitespace-nowrap" style={{ color: theme.textColor }}>Treat</th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    <span className="font-bold" style={{ color: theme.textColor }}>{headers.colActions}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {sortedAndFilteredPonies.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-8 text-center opacity-70" style={{ color: theme.textColor }}>
                      No ponies found. Try adjusting your search query or sort order.
                    </td>
                  </tr>
                ) : (
                  sortedAndFilteredPonies.map((pony) => {
                    const days = calculateDaysActive(pony.startDate, targetDate, pony.customDaysOverride);
                    const dailyEffective = calculatePonyDailyRate(pony, statuses);
                    const totalYield = calculatePonyAccumulatedLove(pony, targetDate, statuses);

                    return (
                      <tr key={pony.id} className="hover:bg-white/5 transition-colors">
                        {/* Name & Avatar */}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <div className="relative group/edit-avatar w-10 h-10 shrink-0">
                              <div
                                className="w-full h-full rounded-lg border flex items-center justify-center text-base overflow-hidden shadow-sm"
                                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                              >
                                {isSafeImageSrc(pony.avatarIcon) ? (
                                  <img src={sanitizeImageSrc(pony.avatarIcon)} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  pony.avatarIcon || '💖'
                                )}
                              </div>
                              {adminSettings.allowAvatarImageUpload && (
                                <label htmlFor={`bulk-upload-${pony.id}`} className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg opacity-0 group-hover/edit-avatar:opacity-100 transition-opacity cursor-pointer">
                                  <Upload className="w-3 h-3 text-white" />
                                  <input 
                                    id={`bulk-upload-${pony.id}`}
                                    name={`bulk-upload-${pony.id}`}
                                    type="file" 
                                    accept="image/png,image/jpeg,image/webp,image/gif" 
                                    className="hidden" 
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      if (file) {
                                        setUploadError(null);
                                        try {
                                          const resized = await resizeImageToMax(file, 400, 400);
                                          const safeUrl = sanitizeImageSrc(resized);
                                          if (!safeUrl) {
                                            setUploadError('Invalid or unsupported image file.');
                                            return;
                                          }
                                          onUpdatePony({ ...pony, avatarIcon: safeUrl });
                                        } catch (err: any) {
                                          console.error(err);
                                          setUploadError(err?.message || 'Could not load selected image. Please try another image.');
                                        }
                                      }
                                    }} 
                                  />
                                </label>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <input
                                  id={`bulk-name-${pony.id}`}
                                  name={`bulk-name-${pony.id}`}
                                  type="text"
                                  maxLength={FIELD_LIMITS.ponyName}
                                  value={pony.name}
                                  onChange={(e) => onUpdatePony({ ...pony, name: sanitizeLiveInput(e.target.value, FIELD_LIMITS.ponyName) })}
                                  className="bg-transparent font-bold hover:border-b focus:outline-none focus:border-b w-28"
                                  style={{ color: theme.textColor }}
                                  placeholder="Pony Name"
                                  aria-label={`Pony Name for ${pony.name}`}
                                />
                                <button
                                  onClick={() => onNavigateToPony(pony.id)}
                                  className="p-1 rounded border hover:opacity-80 transition-opacity cursor-pointer"
                                  style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                                  title="View Profile"
                                >
                                  <Eye className="w-3 h-3" />
                                </button>
                              </div>
                              <input
                                id={`bulk-location-${pony.id}`}
                                name={`bulk-location-${pony.id}`}
                                type="text"
                                maxLength={FIELD_LIMITS.shortField}
                                value={pony.location}
                                onChange={(e) => onUpdatePony({ ...pony, location: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) })}
                                className="bg-transparent text-[10px] opacity-70 hover:border-b focus:outline-none w-24 block"
                                style={{ color: theme.textColor }}
                                placeholder="Location"
                                aria-label={`Location for ${pony.name}`}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Species & Element */}
                        <td className="py-2.5 px-3">
                          <input
                            id={`bulk-species-${pony.id}`}
                            name={`bulk-species-${pony.id}`}
                            type="text"
                            maxLength={FIELD_LIMITS.shortField}
                            value={pony.species}
                            onChange={(e) => onUpdatePony({ ...pony, species: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) })}
                            className="bg-transparent text-xs font-semibold border-b border-transparent focus:outline-none w-24 block mb-0.5"
                            style={{ color: theme.textColor }}
                            placeholder="Species"
                            aria-label={`Species for ${pony.name}`}
                          />
                          <input
                            id={`bulk-element-${pony.id}`}
                            name={`bulk-element-${pony.id}`}
                            type="text"
                            maxLength={FIELD_LIMITS.shortField}
                            value={pony.element}
                            onChange={(e) => onUpdatePony({ ...pony, element: sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField) })}
                            className="bg-transparent text-[11px] opacity-70 border-b border-transparent focus:outline-none w-28 block"
                            style={{ color: theme.textColor }}
                            placeholder="Element"
                            aria-label={`Element for ${pony.name}`}
                          />
                        </td>

                        {/* Love / Day */}
                        <td className="py-2.5 px-3">
                          <input
                            id={`bulk-rate-${pony.id}`}
                            name={`bulk-rate-${pony.id}`}
                            type="number"
                            min="0"
                            max={FIELD_LIMITS.loveRateMax}
                            value={pony.loveRatePerDay}
                            onChange={(e) => onUpdatePony({ ...pony, loveRatePerDay: clampFiniteNumber(e.target.value, 0, FIELD_LIMITS.loveRateMax, 0) })}
                            className="w-16 border rounded px-1.5 py-1 font-bold text-center focus:outline-none"
                            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                            aria-label={`Daily Love Rate for ${pony.name}`}
                          />
                        </td>

                        {/* Status */}
                        <td className="py-2.5 px-3">
                          <select
                            id={`bulk-status-${pony.id}`}
                            name={`bulk-status-${pony.id}`}
                            value={pony.status}
                            onChange={(e) => onUpdatePony({ ...pony, status: e.target.value })}
                            className="border rounded px-1.5 py-1 text-xs focus:outline-none"
                            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                            aria-label={`Status for ${pony.name}`}
                          >
                            {statuses.map((s) => (
                              <option key={s.id} value={s.id} style={{ backgroundColor: theme.bgColor, color: theme.textColor }}>
                                {s.name} ({s.multiplier}x)
                              </option>
                            ))}
                          </select>
                          <span className="text-[10px] opacity-75 block mt-0.5" style={{ color: theme.textColor }}>
                            Eff: +{dailyEffective} Love/day
                          </span>
                        </td>

                        {/* Set Start Date */}
                        <td className="py-2.5 px-3">
                          <input
                            id={`bulk-startdate-${pony.id}`}
                            name={`bulk-startdate-${pony.id}`}
                            type="date"
                            value={pony.startDate}
                            onChange={(e) => onUpdatePony({ ...pony, startDate: e.target.value, customDaysOverride: null })}
                            className="border rounded px-1.5 py-1 text-xs focus:outline-none"
                            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                            aria-label={`Start Date for ${pony.name}`}
                          />
                        </td>

                        {/* Days Active */}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1">
                            <input
                              id={`bulk-days-${pony.id}`}
                              name={`bulk-days-${pony.id}`}
                              type="number"
                              min="0"
                              max={FIELD_LIMITS.daysOverrideMax}
                              value={pony.customDaysOverride !== null && pony.customDaysOverride !== undefined ? pony.customDaysOverride : days}
                              onChange={(e) => {
                                const val = e.target.value === '' ? null : clampFiniteNumber(e.target.value, 0, FIELD_LIMITS.daysOverrideMax, 0);
                                onUpdatePony({ ...pony, customDaysOverride: val });
                              }}
                              className="w-12 border rounded px-1 py-1 font-semibold text-center focus:outline-none"
                              style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                              aria-label={`Total Days Active for ${pony.name}`}
                            />
                            <span className="opacity-70 text-[10px]" style={{ color: theme.textColor }}>d</span>
                          </div>
                        </td>

                        {/* Total Harvested Accumulated */}
                        <td className="py-2.5 px-3">
                          <span className="font-extrabold text-xs" style={{ color: theme.textColor }}>
                            {totalYield.toLocaleString()}
                          </span>
                        </td>

                        {/* OPTION TO SET WHICH PONY THAT LOVE IS GOING TO */}
                         <td className="py-2.5 px-3">
                          <select
                            id={`bulk-recipient-${pony.id}`}
                            name={`bulk-recipient-${pony.id}`}
                            value={pony.targetRecipientId || ''}
                            onChange={(e) =>
                              onUpdatePony({
                                ...pony,
                                targetRecipientId: e.target.value || null,
                              })
                            }
                            className="w-36 border rounded px-2 py-1 text-xs focus:outline-none"
                            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                            aria-label={`Target Love Recipient for ${pony.name}`}
                          >
                            <option value="" style={{ backgroundColor: theme.bgColor, color: theme.textColor }}>General Reservoir</option>
                            {ponies
                              .filter((other) => other.id !== pony.id)
                              .map((other) => (
                                <option key={other.id} value={other.id} style={{ backgroundColor: theme.bgColor, color: theme.textColor }}>
                                  ➔ {isSafeImageSrc(other.avatarIcon) ? '🖼️' : (other.avatarIcon || '💖')} {other.name}
                                </option>
                              ))}
                          </select>
                        </td>

                        {/* Admin Status Checkbox */}
                        <td className="py-2.5 px-3 text-center">
                          <input
                            id={`bulk-admin-${pony.id}`}
                            name={`bulk-admin-${pony.id}`}
                            type="checkbox"
                            checked={!!pony.isAdmin}
                            onChange={(e) => onTogglePonyAdmin(pony.id, e.target.checked)}
                            className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 cursor-pointer"
                            style={{ borderColor: effectiveBorderColor, backgroundColor: theme.bgColor }}
                            aria-label={`Admin status for ${pony.name}`}
                          />
                        </td>

                        {/* Reservoir Payout % */}
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <input
                              id={`bulk-payout-${pony.id}`}
                              name={`bulk-payout-${pony.id}`}
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={pony.payoutPercentage || 0}
                              onChange={(e) => onUpdatePayout(pony.id, clampFiniteNumber(e.target.value, 0, 100, 0))}
                              className="w-16 border rounded px-1 py-1 font-bold text-center focus:outline-none"
                              style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                              aria-label={`Reservoir Payout Percentage for ${pony.name}`}
                            />
                            <span className="opacity-70" style={{ color: theme.textColor }}>%</span>
                          </div>
                        </td>

                        {/* Give Treat Button */}
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => {
                              if (onOpenAdminPopup && onGiveTreat) {
                                onOpenAdminPopup(
                                  'treat',
                                  'Grant Reservoir Treat',
                                  `Allocate a specific amount of love from the general reservoir to ${pony.name}.`,
                                  'Give Treat',
                                  (amount: number) => onGiveTreat(pony.id, amount),
                                  pony.name
                                );
                              }
                            }}
                            className="p-1.5 rounded border hover:opacity-80 cursor-pointer transition-opacity"
                            style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
                            title="Give reservoir treat"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                          {pony.treatsReceived ? (
                            <div className="text-[9px] opacity-80 mt-0.5" style={{ color: theme.textColor }}>+{pony.treatsReceived}</div>
                          ) : null}
                        </td>

                        {/* Actions */}
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleDuplicate(pony)}
                              className="p-1.5 rounded border hover:opacity-80 cursor-pointer transition-opacity"
                              style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                              title="Duplicate"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onDeletePony(pony.id)}
                              className="p-1.5 rounded bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-800/40 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-6 py-4 border-t flex flex-wrap items-center justify-between gap-4 text-xs"
          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
        >
          <div className="flex items-center gap-6">
            <div>
              <span className="opacity-70" style={{ color: theme.textColor }}>Total Ponies:</span>{' '}
              <strong className="text-sm" style={{ color: theme.textColor }}>{ponies.length}</strong>
            </div>
            <div>
              <span className="opacity-70" style={{ color: theme.textColor }}>Total Daily Inflow:</span>{' '}
              <strong className="text-sm" style={{ color: theme.textColor }}>
                +{ponies.reduce((sum, p) => sum + calculatePonyDailyRate(p, statuses), 0).toLocaleString()} / day
              </strong>
            </div>
            <div>
              <span className="opacity-70" style={{ color: theme.textColor }}>Total Harvested:</span>{' '}
              <strong className="text-sm" style={{ color: theme.textColor }}>
                {ponies.reduce((sum, p) => sum + calculatePonyAccumulatedLove(p, targetDate, statuses), 0).toLocaleString()} Love
              </strong>
            </div>
          </div>

          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl font-bold text-xs shadow-md transition-all border cursor-pointer hover:opacity-90"
            style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
