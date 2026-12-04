import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { PonyNode, WebConnection } from '../types/pony';
import { buildPonyFriendsBookmarklet } from '../utils/ponyFriendsBookmarklet';

interface DownloadsModalProps {
  isOpen: boolean;
  onClose: () => void;
  ponies: PonyNode[];
  connections: WebConnection[];
  currentUserPony: PonyNode | null;
}

export const DownloadsModal: React.FC<DownloadsModalProps> = ({
  isOpen,
  onClose,
  ponies,
  connections,
  currentUserPony,
}) => {
  const { theme, dailyFreeGifts } = useSettings();
  const { user } = useAuth();
  const [syncToken, setSyncToken] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const appOrigin = typeof window !== 'undefined'
    ? window.location.href.split('?')[0].split('#')[0].replace(/\/index\.html$/i, '')
    : '';

  const userOwnedPonies = useMemo(() => {
    return user ? ponies.filter((p) => p.ownerId === user.uid) : [];
  }, [ponies, user]);

  const effectiveSourcePonyId = useMemo(() => {
    return currentUserPony?.id || userOwnedPonies[0]?.id || '';
  }, [currentUserPony, userOwnedPonies]);

  const connectedPonyIds = useMemo(() => {
    const userOwnedIds = new Set(userOwnedPonies.map((p) => p.id));
    if (currentUserPony) userOwnedIds.add(currentUserPony.id);
    if (userOwnedIds.size === 0) return [];
    const ids: string[] = [];
    for (const c of connections) {
      if (userOwnedIds.has(c.source) && !userOwnedIds.has(c.target)) {
        ids.push(c.target);
      } else if (userOwnedIds.has(c.target) && !userOwnedIds.has(c.source)) {
        ids.push(c.source);
      }
    }
    return Array.from(new Set(ids));
  }, [connections, currentUserPony, userOwnedPonies]);

  useEffect(() => {
    if (!isOpen || !user) {
      if (!user) setSyncToken('');
      return;
    }

    let cancelled = false;
    const fetchToken = async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/pony-friends/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ sourcePonyId: effectiveSourcePonyId }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { token?: string };
        if (!cancelled && data.token) {
          setSyncToken(data.token);
          try {
            localStorage.setItem('pt_sync_token', data.token);
          } catch {}
        }
      } catch {
        // Ignore network errors cleanly
      }
    };

    void fetchToken();
    return () => {
      cancelled = true;
    };
  }, [isOpen, user, currentUserPony?.id]);

  const effectiveBorderColor = theme.transparentAllBorders ? 'transparent' : theme.borderColor;
  const effectiveBorderHoverColor = theme.transparentAllBorders ? 'transparent' : theme.borderHoverColor;

  const scopedDailyFreeGifts = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(dailyFreeGifts || {})) {
      if (typeof v === 'string' && v) {
        map[k] = v;
        if (k.includes('__')) {
          const targetId = k.split('__')[1];
          if (targetId) map[targetId] = v;
        }
      }
    }
    return map;
  }, [dailyFreeGifts]);

  const bookmarkletHref = useMemo(() => {
    return buildPonyFriendsBookmarklet({
      appOrigin,
      syncToken,
      sourcePonyId: effectiveSourcePonyId,
      registeredPonies: ponies.map((p) => ({ id: p.id, name: p.name })),
      connectedPonyIds,
      dailyFreeGifts: scopedDailyFreeGifts,
      theme: {
        bgColor: theme.bgColor,
        textColor: theme.textColor,
        borderColor: effectiveBorderColor,
        borderHoverColor: effectiveBorderHoverColor,
        buttonColor: theme.buttonColor,
        buttonTextColor: theme.buttonTextColor,
        bookmarkletBgOpacity: theme.bookmarkletBgOpacity ?? 1,
        bookmarkletTransparentBorders: Boolean(theme.bookmarkletTransparentBorders),
      },
    });
  }, [
    appOrigin,
    syncToken,
    effectiveSourcePonyId,
    ponies,
    connectedPonyIds,
    scopedDailyFreeGifts,
    theme.bgColor,
    theme.textColor,
    effectiveBorderColor,
    effectiveBorderHoverColor,
    theme.buttonColor,
    theme.buttonTextColor,
    theme.bookmarkletBgOpacity,
    theme.bookmarkletTransparentBorders,
  ]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(bookmarkletHref);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-lg border rounded-2xl shadow-2xl flex flex-col overflow-hidden theme-border-hover"
        style={{ backgroundColor: theme.bgColor, color: theme.textColor, borderColor: effectiveBorderColor }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 border-b"
          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
        >
          <h2 className="text-base font-bold" style={{ color: theme.textColor }}>Bookmarklet</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border hover:opacity-80 cursor-pointer"
            style={{ backgroundColor: theme.bgColor, color: theme.textColor, borderColor: effectiveBorderColor }}
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 text-xs overflow-y-auto max-h-[80vh]">
          <div
            className="p-4 rounded-xl border space-y-3"
            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm font-bold" style={{ color: theme.textColor }}>
                  <span>Pony Friends</span>
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                ref={(el) => {
                  if (el) {
                    el.setAttribute('href', bookmarkletHref);
                  }
                }}
                onClick={(e) => e.preventDefault()}
                draggable
                className="inline-flex items-center px-4 py-2 rounded-xl font-bold text-xs border shadow-md cursor-grab active:cursor-grabbing hover:opacity-90 transition-all theme-border-hover"
                style={{
                  backgroundColor: theme.buttonColor,
                  color: theme.buttonTextColor,
                  borderColor: effectiveBorderColor,
                }}
                title="Drag this Pony Friends button to your browser bookmarks bar"
              >
                <span>Pony Friends</span>
              </a>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center px-3 py-2 rounded-xl font-semibold text-xs border hover:opacity-85 transition-all cursor-pointer theme-border-hover"
                style={{
                  backgroundColor: theme.bgColor,
                  color: theme.textColor,
                  borderColor: effectiveBorderColor,
                }}
              >
                <span>{copied ? 'Copied!' : 'Copy Bookmarklet'}</span>
              </button>
            </div>

            <p className="text-[10px] opacity-70 leading-relaxed" style={{ color: theme.textColor }}>
              Drag the <strong>Pony Friends</strong> button above to your browser&apos;s bookmarks bar (or copy the bookmarklet URL into a new bookmark), then click it while on Pony Town.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-6 py-4 border-t flex justify-end"
          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl font-bold text-xs shadow-md border cursor-pointer hover:opacity-90 transition-all theme-border-hover"
            style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
