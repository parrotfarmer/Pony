import React, { useState } from 'react';
import { PonyNode, CustomStatus, ConnectionType, DEFAULT_PONY_CAPACITY } from '../types/pony';
import { X, Upload, Smile } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { ImageCropperModal } from './ImageCropperModal';
import { resizeImageToMax } from '../utils/imageUtils';
import { getSortedStatuses, findNextOpenGridSlot } from '../utils/calculations';
import {
  FIELD_LIMITS,
  isSafeImageSrc,
  sanitizeImageSrc,
  sanitizeLiveInput,
  sanitizePonyPayload,
} from '../utils/inputValidation';

interface AddPonyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddPony: (newPony: PonyNode, connectToId?: string, connType?: ConnectionType) => void;
  existingPonies: PonyNode[];
  targetDate: string;
  statuses: CustomStatus[];
  initialPos?: { x: number; y: number } | null;
  canAddPony?: boolean;
}

export const AddPonyModal: React.FC<AddPonyModalProps> = ({
  isOpen,
  onClose,
  onAddPony,
  existingPonies: _existingPonies,
  targetDate,
  statuses,
  initialPos,
  canAddPony = true,
}) => {
  const { theme, adminSettings } = useSettings();
  const { user } = useAuth();

  const [name, setName] = useState('');
  const [species, setSpecies] = useState('');
  const [element, setElement] = useState('');
  const [location, setLocation] = useState('');
  const [avatarIcon, setAvatarIcon] = useState('💖');
  const [notes, setNotes] = useState('');
  const [favoriteTreat, setFavoriteTreat] = useState('');
  const [hobby, setHobby] = useState('');
  const [personality, setPersonality] = useState('');
  const [backstory, setBackstory] = useState('');
  const [magicalAffinity, setMagicalAffinity] = useState('');
  const [friendshipLevel, setFriendshipLevel] = useState('');
  const [cutieMark, setCutieMark] = useState('');
  const [cutieMarkMeaning, setCutieMarkMeaning] = useState('');
  const [residence, setResidence] = useState('');
  const [cropperRawImage, setCropperRawImage] = useState<string | null>(null);
  const [isEditingEmoticon, setIsEditingEmoticon] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddPony || !user) return;
    if (!name.trim()) return;

    const id = `pony-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fallbackSlot = initialPos ? null : findNextOpenGridSlot(_existingPonies);
    const x = initialPos?.x ?? fallbackSlot!.x;
    const y = initialPos?.y ?? fallbackSlot!.y;

    const nowIso = new Date().toISOString();
    const todayDate = nowIso.split('T')[0];

    const newPony: PonyNode = {
      id,
      name: name.trim().slice(0, FIELD_LIMITS.ponyName),
      species: species.trim() || '',
      element: element.trim() || '',
      location: location.trim() || '',
      color: '#ec4899',
      accentColor: '#f472b6',
      avatarIcon: avatarIcon.trim() || '💖',
      notes: notes.trim(),
      x,
      y,
      loveRatePerDay: DEFAULT_PONY_CAPACITY,
      startDate: targetDate || todayDate,
      customDaysOverride: null,
      status: getSortedStatuses(statuses)[0]?.id || 'active',
      totalOverallLove: 0,
      currentLoveTotal: 0,
      lastAccruedDate: todayDate,
      lastAccruedAt: nowIso,
      ownerId: user.uid,
      ownerName: user.displayName || 'Community Member',
      customData: {},
      favoriteTreat,
      hobby,
      personality,
      backstory,
      magicalAffinity,
      friendshipLevel,
      cutieMark,
      cutieMarkMeaning,
      residence,
    };

    onAddPony(sanitizePonyPayload(newPony, user.displayName || 'Pony'));
    onClose();
    setName('');
    setNotes('');
    setFavoriteTreat('');
    setHobby('');
    setPersonality('');
    setBackstory('');
    setMagicalAffinity('');
    setFriendshipLevel('');
    setCutieMark('');
    setCutieMarkMeaning('');
    setResidence('');
    setAvatarIcon('💖');
    setIsEditingEmoticon(false);
    setUploadError(null);
  };

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setUploadError(null);
    if (!file) return;
    try {
      const resizedRaw = await resizeImageToMax(file, 400, 400);
      setCropperRawImage(resizedRaw);
    } catch (err: any) {
      console.error('Image load error:', err);
      setUploadError(err?.message || 'Could not load selected image. Please try another image.');
    }
  };

  const safeAvatarSrc = sanitizeImageSrc(avatarIcon);
  const hasImageAvatar = isSafeImageSrc(avatarIcon);
  const effectiveBorderColor = theme.transparentAllBorders ? 'transparent' : theme.borderColor;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 py-8 bg-black/85 animate-in fade-in duration-200 overflow-y-auto">
      <div 
        className="relative w-full max-w-lg max-h-[85vh] border rounded-2xl shadow-2xl flex flex-col my-auto overflow-hidden theme-border-hover"
        style={{ borderColor: effectiveBorderColor, backgroundColor: theme.bgColor, color: theme.textColor }}
      >
        
        {/* Header */}
        <div 
          className="flex items-center justify-between px-6 py-4 border-b shrink-0"
          style={{ borderColor: effectiveBorderColor, backgroundColor: theme.bgColor }}
        >
          <div>
            <h2 className="text-base font-bold" style={{ color: theme.textColor }}>Add Pony</h2>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-lg border hover:opacity-80 transition-opacity cursor-pointer"
            style={{ borderColor: effectiveBorderColor, backgroundColor: theme.bgColor, color: theme.textColor }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
          {uploadError && (
            <div className="px-3 py-2 rounded-xl bg-red-950/80 border border-red-500/40 text-red-200 text-xs font-medium">
              {uploadError}
            </div>
          )}

          {/* Name & Avatar Icon */}
          <div className="flex items-center gap-3">
            <div className="relative group/icon w-14 h-14 flex-shrink-0">
              {hasImageAvatar || isEditingEmoticon ? (
                isEditingEmoticon ? (
                  <input
                    id="add-pony-avatar-emoticon"
                    name="avatarEmoticon"
                    type="text"
                    autoFocus
                    maxLength={FIELD_LIMITS.emoticon}
                    value={hasImageAvatar ? '' : avatarIcon}
                    onChange={(e) => setAvatarIcon(sanitizeLiveInput(e.target.value, FIELD_LIMITS.emoticon))}
                    onBlur={() => setIsEditingEmoticon(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Escape') setIsEditingEmoticon(false);
                    }}
                    placeholder="🦄"
                    className="w-full h-full rounded-xl border-2 text-center text-sm font-bold focus:outline-none"
                    style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                    aria-label="Edit pony emoticon"
                  />
                ) : (
                  <img 
                    src={safeAvatarSrc} 
                    alt="Preview" 
                    className="w-full h-full rounded-xl object-cover border" 
                    style={{ borderColor: effectiveBorderColor }}
                  />
                )
              ) : (
                <div 
                  className="w-full h-full rounded-xl border flex items-center justify-center font-bold overflow-hidden px-1 text-center"
                  style={{
                    backgroundColor: theme.bgColor,
                    borderColor: effectiveBorderColor,
                    color: theme.textColor,
                    fontSize: [...avatarIcon].length >= 4 ? '11px' : [...avatarIcon].length >= 2 ? '15px' : '24px',
                  }}
                >
                  {avatarIcon}
                </div>
              )}
              {adminSettings.allowAvatarImageUpload && !hasImageAvatar && !isEditingEmoticon && (
                <label htmlFor="add-pony-avatar-file-upload" className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-xl opacity-0 group-hover/icon:opacity-100 transition-opacity cursor-pointer" title="Upload custom avatar image">
                  <Upload className="w-4 h-4 text-white" />
                  <input
                    id="add-pony-avatar-file-upload"
                    name="avatarFileUpload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={handleIconUpload}
                  />
                </label>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsEditingEmoticon(!isEditingEmoticon);
                }}
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border flex items-center justify-center shadow-md cursor-pointer hover:scale-110 transition-transform z-20"
                style={{
                  backgroundColor: theme.buttonColor,
                  color: theme.buttonTextColor,
                  borderColor: effectiveBorderColor,
                }}
                title="Edit emoji or emoticon"
              >
                <Smile className="w-2.5 h-2.5" />
              </button>
            </div>
            <div className="flex-1">
              <label htmlFor="add-pony-name" className="text-[10px] font-bold uppercase mb-0.5 block opacity-70" style={{ color: theme.textColor }}>Pony Name *</label>
              <input
                id="add-pony-name"
                name="name"
                type="text"
                required
                maxLength={FIELD_LIMITS.ponyName}
                placeholder=""
                value={name}
                onChange={(e) => setName(sanitizeLiveInput(e.target.value, FIELD_LIMITS.ponyName))}
                className="w-full border rounded-lg px-3 py-2 font-bold focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
          </div>

          {/* Species & Element */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="add-pony-species" className="font-medium block mb-1" style={{ color: theme.textColor }}>
                Species
              </label>
              <input
                id="add-pony-species"
                name="species"
                type="text"
                maxLength={FIELD_LIMITS.shortField}
                value={species}
                onChange={(e) => setSpecies(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                className="w-full border rounded-lg px-3 py-2 focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
            <div>
              <label htmlFor="add-pony-element" className="font-medium block mb-1" style={{ color: theme.textColor }}>
                Element / Affinity
              </label>
              <input
                id="add-pony-element"
                name="element"
                type="text"
                maxLength={FIELD_LIMITS.shortField}
                value={element}
                onChange={(e) => setElement(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                className="w-full border rounded-lg px-3 py-2 focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
          </div>

          {/* Extended Profile Fields */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="add-pony-favoriteTreat" className="text-[10px] font-bold uppercase mb-0.5 block opacity-70" style={{ color: theme.textColor }}>
                Favorite Treat
              </label>
              <input
                id="add-pony-favoriteTreat"
                name="favoriteTreat"
                type="text"
                maxLength={FIELD_LIMITS.shortField}
                value={favoriteTreat}
                onChange={(e) => setFavoriteTreat(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                placeholder=""
                className="w-full border rounded-lg px-3 py-2 focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
            <div>
              <label htmlFor="add-pony-hobby" className="text-[10px] font-bold uppercase mb-0.5 block opacity-70" style={{ color: theme.textColor }}>
                Hobby
              </label>
              <input
                id="add-pony-hobby"
                name="hobby"
                type="text"
                maxLength={FIELD_LIMITS.shortField}
                value={hobby}
                onChange={(e) => setHobby(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                placeholder=""
                className="w-full border rounded-lg px-3 py-2 focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
            <div>
              <label htmlFor="add-pony-personality" className="text-[10px] font-bold uppercase mb-0.5 block opacity-70" style={{ color: theme.textColor }}>
                Personality
              </label>
              <input
                id="add-pony-personality"
                name="personality"
                type="text"
                maxLength={FIELD_LIMITS.shortField}
                value={personality}
                onChange={(e) => setPersonality(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                placeholder=""
                className="w-full border rounded-lg px-3 py-2 focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
            <div>
              <label htmlFor="add-pony-magicalAffinity" className="text-[10px] font-bold uppercase mb-0.5 block opacity-70" style={{ color: theme.textColor }}>
                Magical Affinity
              </label>
              <input
                id="add-pony-magicalAffinity"
                name="magicalAffinity"
                type="text"
                maxLength={FIELD_LIMITS.shortField}
                value={magicalAffinity}
                onChange={(e) => setMagicalAffinity(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                placeholder=""
                className="w-full border rounded-lg px-3 py-2 focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
          </div>

          {/* Cutie Mark & Location */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="add-pony-cutieMark" className="text-[10px] font-bold uppercase mb-0.5 block opacity-70" style={{ color: theme.textColor }}>
                Cutie Mark
              </label>
              <input
                id="add-pony-cutieMark"
                name="cutieMark"
                type="text"
                maxLength={FIELD_LIMITS.cutieMark}
                value={cutieMark}
                onChange={(e) => setCutieMark(sanitizeLiveInput(e.target.value, FIELD_LIMITS.cutieMark))}
                placeholder=""
                className="w-full border rounded-lg px-3 py-2 focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
            <div>
              <label htmlFor="add-pony-location" className="text-[10px] font-bold uppercase mb-0.5 block opacity-70" style={{ color: theme.textColor }}>
                Location
              </label>
              <input
                id="add-pony-location"
                name="location"
                type="text"
                maxLength={FIELD_LIMITS.shortField}
                value={location}
                onChange={(e) => setLocation(sanitizeLiveInput(e.target.value, FIELD_LIMITS.shortField))}
                className="w-full border rounded-lg px-3 py-2 focus:outline-none theme-border-hover"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              />
            </div>
          </div>

          {/* Backstory */}
          <div>
            <div className="flex items-center justify-between mb-0.5">
              <label htmlFor="add-pony-backstory" className="text-[10px] font-bold uppercase opacity-70" style={{ color: theme.textColor }}>
                Backstory
              </label>
              <span className="text-[10px] opacity-55" style={{ color: theme.textColor }}>
                {backstory.length}/{FIELD_LIMITS.backstory}
              </span>
            </div>
            <textarea
              id="add-pony-backstory"
              name="backstory"
              rows={2}
              maxLength={FIELD_LIMITS.backstory}
              value={backstory}
              onChange={(e) => setBackstory(sanitizeLiveInput(e.target.value, FIELD_LIMITS.backstory, true))}
              placeholder=""
              className="w-full border rounded-lg p-2.5 focus:outline-none resize-none theme-border-hover"
              style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
            />
          </div>

          {/* Information & Notes */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="add-pony-notes" className="font-medium opacity-70" style={{ color: theme.textColor }}>Notes</label>
              <span className="text-[10px] opacity-55" style={{ color: theme.textColor }}>
                {notes.length}/{FIELD_LIMITS.notes}
              </span>
            </div>
            <textarea
              id="add-pony-notes"
              name="notes"
              rows={3}
              maxLength={FIELD_LIMITS.notes}
              placeholder=""
              value={notes}
              onChange={(e) => setNotes(sanitizeLiveInput(e.target.value, FIELD_LIMITS.notes, true))}
              className="w-full border rounded-lg p-2.5 focus:outline-none resize-none theme-border-hover"
              style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
            />
          </div>

          {/* Actions */}
          <div 
            className="flex justify-end gap-2 pt-2 border-t"
            style={{ borderColor: effectiveBorderColor }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border font-medium cursor-pointer hover:opacity-80 transition-all theme-border-hover"
              style={{ backgroundColor: theme.bgColor, color: theme.textColor, borderColor: effectiveBorderColor }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl font-bold shadow-lg border transition-all cursor-pointer hover:opacity-90 theme-border-hover"
              style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
            >
              Add Pony
            </button>
          </div>
        </form>
      </div>

      {/* Image Cropper Modal */}
      <ImageCropperModal
        isOpen={!!cropperRawImage && adminSettings.allowAvatarImageUpload}
        imageSrc={cropperRawImage}
        onClose={() => setCropperRawImage(null)}
        onCropComplete={(croppedDataUrl) => {
          const safe = sanitizeImageSrc(croppedDataUrl);
          if (safe) {
            setAvatarIcon(safe);
            setUploadError(null);
          } else {
            setUploadError('Invalid image format. Please upload a PNG, JPEG, WebP, or GIF.');
          }
          setCropperRawImage(null);
        }}
        title="Crop & Zoom Avatar Image"
        outputWidth={400}
        outputHeight={400}
      />
    </div>
  );
};
