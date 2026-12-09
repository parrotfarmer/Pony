import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { PonyNode, WebConnection } from '../types/pony';
import { buildPonyFriendsBookmarklet, buildPonyFriendsBookmarksHtml, buildPonyFriendsUserscript } from '../utils/ponyFriendsBookmarklet';
import { hasBackendSyncServer } from '../utils/apiEnv';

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
  const { theme } = useSettings();
  const { user } = useAuth();
  const [syncToken, setSyncToken] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [savedBookmarksHtml, setSavedBookmarksHtml] = useState(false);
  const [isUserscriptOpen, setIsUserscriptOpen] = useState(false);
  const [copiedUserscript, setCopiedUserscript] = useState(false);
  const [savedUserscript, setSavedUserscript] = useState(false);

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
    if (!isOpen || !user || !hasBackendSyncServer()) {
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

  const effectiveBorderColor = theme.transparentAllBorders || theme.bookmarkletTransparentBorders ? 'transparent' : theme.borderColor;
  const effectiveBorderHoverColor = theme.transparentAllBorders || theme.bookmarkletTransparentBorders ? 'transparent' : theme.borderHoverColor;

  const bookmarkletOptions = useMemo(() => ({
    appOrigin,
    syncToken,
    sourcePonyId: effectiveSourcePonyId,
    registeredPonies: ponies.map((p) => ({ id: p.id, name: p.name })),
    connectedPonyIds,
    theme: {
      bgColor: theme.bgColor,
      textColor: theme.textColor,
      borderColor: effectiveBorderColor,
      borderHoverColor: effectiveBorderHoverColor,
      buttonColor: theme.buttonColor,
      buttonTextColor: theme.buttonTextColor,
      bookmarkletBgOpacity: theme.bookmarkletBgOpacity ?? 1,
      bookmarkletTransparentBorders: Boolean(theme.bookmarkletTransparentBorders || theme.transparentAllBorders),
    },
  }), [
    appOrigin,
    syncToken,
    effectiveSourcePonyId,
    ponies,
    connectedPonyIds,
    theme.bgColor,
    theme.textColor,
    effectiveBorderColor,
    effectiveBorderHoverColor,
    theme.buttonColor,
    theme.buttonTextColor,
    theme.bookmarkletBgOpacity,
    theme.bookmarkletTransparentBorders,
    theme.transparentAllBorders,
  ]);

  const bookmarkletHref = useMemo(() => {
    return buildPonyFriendsBookmarklet(bookmarkletOptions);
  }, [bookmarkletOptions]);

  const userscriptCode = useMemo(() => {
    return buildPonyFriendsUserscript(bookmarkletOptions);
  }, [bookmarkletOptions]);

  const bookmarksHtml = useMemo(() => {
    return buildPonyFriendsBookmarksHtml(bookmarkletOptions);
  }, [bookmarkletOptions]);

  if (!isOpen) return null;

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        return ok;
      } catch {
        return false;
      }
    }
  };

  const handleCopy = async () => {
    if (await copyTextToClipboard(bookmarkletHref)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCopyUserscript = async () => {
    if (await copyTextToClipboard(userscriptCode)) {
      setCopiedUserscript(true);
      setTimeout(() => setCopiedUserscript(false), 2000);
    }
  };

  const handleSaveUserscript = async () => {
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      zip.file('pony-friends.user.js', userscriptCode);
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'pony-friends-userscript.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSavedUserscript(true);
      setTimeout(() => setSavedUserscript(false), 2000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleSaveBookmarksHtml = () => {
    try {
      const blob = new Blob([bookmarksHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'pony-friends-bookmark.html';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSavedBookmarksHtml(true);
      setTimeout(() => setSavedBookmarksHtml(false), 2000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-xl border rounded-2xl shadow-2xl flex flex-col overflow-hidden theme-border-hover"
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

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveBookmarksHtml}
                  className="inline-flex items-center px-3 py-2 rounded-xl font-semibold text-xs border hover:opacity-85 transition-all cursor-pointer theme-border-hover"
                  style={{
                    backgroundColor: theme.bgColor,
                    color: theme.textColor,
                    borderColor: effectiveBorderColor,
                  }}
                  title="Download a bookmarks .html file containing the Pony Friends bookmarklet"
                >
                  <span>{savedBookmarksHtml ? 'Saved!' : 'Save HTML'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsUserscriptOpen((prev) => !prev)}
                  aria-expanded={isUserscriptOpen}
                  className="inline-flex items-center px-3 py-2 rounded-xl font-semibold text-xs border hover:opacity-85 transition-all cursor-pointer theme-border-hover"
                  style={{
                    backgroundColor: isUserscriptOpen ? theme.buttonColor : theme.bgColor,
                    color: isUserscriptOpen ? theme.buttonTextColor : theme.textColor,
                    borderColor: effectiveBorderColor,
                  }}
                >
                  <span>Userscript</span>
                </button>
              </div>
            </div>

            <p className="text-[10px] opacity-70 leading-relaxed" style={{ color: theme.textColor }}>
              Drag the <strong>Pony Friends</strong> button above to your browser&apos;s bookmarks bar, then click it while on Pony Town. You can also save <strong>pony-friends-bookmark.html</strong> to import the bookmarklet into browsers that support HTML bookmark imports.
            </p>

            {isUserscriptOpen && (
              <div
                className="mt-3 pt-3 border-t space-y-2.5"
                style={{ borderColor: effectiveBorderColor }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold" style={{ color: theme.textColor }}>
                    Userscript
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveUserscript}
                    className="inline-flex items-center px-4 py-2 rounded-xl font-bold text-xs border shadow-md hover:opacity-90 transition-all cursor-pointer theme-border-hover"
                    style={{
                      backgroundColor: theme.buttonColor,
                      color: theme.buttonTextColor,
                      borderColor: effectiveBorderColor,
                    }}
                  >
                    <span>{savedUserscript ? 'Saved!' : 'Save Userscript'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyUserscript}
                    className="inline-flex items-center px-3 py-2 rounded-xl font-semibold text-xs border hover:opacity-85 transition-all cursor-pointer theme-border-hover"
                    style={{
                      backgroundColor: theme.bgColor,
                      color: theme.textColor,
                      borderColor: effectiveBorderColor,
                    }}
                  >
                    <span>{copiedUserscript ? 'Copied!' : 'Copy Userscript'}</span>
                  </button>
                </div>

                <p className="text-[10px] opacity-70 leading-relaxed" style={{ color: theme.textColor }}>
                  Save <strong>pony-friends.user.js</strong> or copy the script into a userscript manager.
                </p>
              </div>
            )}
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
