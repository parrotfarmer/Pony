import firebaseConfig from '../../firebase-applet-config.json';
import { PONY_FRIENDS_BOOKMARKLET_RUNNER } from './bookmarkletRunner';

export interface BookmarkletRegisteredPony {
  id: string;
  name: string;
}

export interface BookmarkletTheme {
  bgColor: string;
  textColor: string;
  borderColor: string;
  borderHoverColor: string;
  buttonColor: string;
  buttonTextColor: string;
  bookmarkletBgOpacity?: number;
  bookmarkletTransparentBorders?: boolean;
}

export interface BuildBookmarkletOptions {
  appOrigin: string;
  syncToken: string;
  sourcePonyId: string;
  registeredPonies: BookmarkletRegisteredPony[];
  connectedPonyIds: string[];
  theme: BookmarkletTheme;
}

export function buildPonyFriendsBookmarklet({
  appOrigin,
  syncToken,
  sourcePonyId,
  registeredPonies,
  connectedPonyIds,
  theme,
}: BuildBookmarkletOptions): string {
  const safeOrigin = (appOrigin || '').replace(/\/+$/, '');
  const compactSeed = registeredPonies
    .filter((p) => p && p.id && p.name)
    .slice(0, 400)
    .map((p) => [p.id, p.name]);

  const uniqueConnectedIds = Array.from(new Set(connectedPonyIds.filter(Boolean))).slice(0, 400);

  const config = {
    appOrigin: safeOrigin,
    profileBaseUrl: safeOrigin ? `${safeOrigin}/` : 'https://parrotfarmer.github.io/Pony/',
    addFriendUrl: `${safeOrigin}/api/add-friend`,
    removeFriendUrl: `${safeOrigin}/api/remove-friend`,
    registeredPoniesUrl: `${safeOrigin}/api/registered-ponies`,
    firestoreProjectId: firebaseConfig.projectId || '',
    firestoreDbId: firebaseConfig.firestoreDatabaseId || '(default)',
    firestoreApiKey: firebaseConfig.apiKey || '',
    syncToken: syncToken || '',
    sourcePonyId: sourcePonyId || '',
    seedPonies: compactSeed,
    connectedPonyIds: uniqueConnectedIds,
    theme: {
      bgColor: theme.bgColor || '#030712',
      textColor: theme.textColor || '#f9fafb',
      borderColor: theme.borderColor || '#06b6d4',
      borderHoverColor: theme.borderHoverColor || '#38bdf8',
      buttonColor: theme.buttonColor || '#3b82f6',
      buttonTextColor: theme.buttonTextColor || '#ffffff',
      bookmarkletBgOpacity: typeof theme.bookmarkletBgOpacity === 'number' ? theme.bookmarkletBgOpacity : 1,
      bookmarkletTransparentBorders: Boolean(theme.bookmarkletTransparentBorders),
    },
  };

  // Run inline in the javascript: URI so pony.town's script-src-elem CSP cannot block external script tags,
  // using minified code + minimal URI encoding (encodeURI + # escape) to keep the URL as short as possible.
  const configJson = JSON.stringify(config)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const scriptBody = `${PONY_FRIENDS_BOOKMARKLET_RUNNER}(window,document,${configJson});`;

  return `javascript:${encodeURI(scriptBody).replace(/#/g, '%23').replace(/\?/g, '%3F')}`;
}