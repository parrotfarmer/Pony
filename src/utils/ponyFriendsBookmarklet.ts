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
  ownerId?: string;
  sourcePonyId: string;
  registeredPonies: BookmarkletRegisteredPony[];
  connectedPonyIds: string[];
  theme: BookmarkletTheme;
  isUserscript?: boolean;
}

function buildPonyFriendsConfig({
  appOrigin,
  syncToken,
  ownerId = '',
  sourcePonyId,
  registeredPonies,
  connectedPonyIds,
  theme,
  isUserscript = false,
}: BuildBookmarkletOptions) {
  const safeOrigin = (appOrigin || '').replace(/\/+$/, '');
  const uniqueConnectedIds = Array.from(new Set(connectedPonyIds.filter(Boolean))).slice(0, 1200);
  const priorityIds = new Set(uniqueConnectedIds);
  if (sourcePonyId) priorityIds.add(sourcePonyId);

  const prioritizedPonies = registeredPonies.filter((p) => p && p.id && p.name && priorityIds.has(p.id));
  const remainingPonies = registeredPonies.filter((p) => p && p.id && p.name && !priorityIds.has(p.id));
  const compactSeed = [...prioritizedPonies, ...remainingPonies]
    .slice(0, 1200)
    .map((p) => [p.id, p.name]);

  return {
    isUserscript: Boolean(isUserscript),
    appOrigin: safeOrigin && /^https?:\/\//i.test(safeOrigin) ? safeOrigin : '',
    profileBaseUrl: safeOrigin && /^https?:\/\//i.test(safeOrigin) ? `${safeOrigin}/` : 'https://parrotfarmer.github.io/Pony/',
    addFriendUrl: safeOrigin && /^https?:\/\//i.test(safeOrigin) ? `${safeOrigin}/api/add-friend` : '',
    removeFriendUrl: safeOrigin && /^https?:\/\//i.test(safeOrigin) ? `${safeOrigin}/api/remove-friend` : '',
    registeredPoniesUrl: safeOrigin && /^https?:\/\//i.test(safeOrigin) ? `${safeOrigin}/api/registered-ponies` : '',
    firestoreProjectId: firebaseConfig.projectId || '',
    firestoreDbId: firebaseConfig.firestoreDatabaseId || '(default)',
    firestoreApiKey: firebaseConfig.apiKey || '',
    syncToken: syncToken || '',
    ownerId: ownerId || '',
    sourcePonyId: sourcePonyId || '',
    seedPonies: compactSeed,
    connectedPonyIds: uniqueConnectedIds,
    theme: {
      bgColor: /^#([0-9a-fA-F]{3,8})$/.test(theme.bgColor || '') || /^rgba?\(/.test(theme.bgColor || '') ? theme.bgColor : '#030712',
      textColor: /^#([0-9a-fA-F]{3,8})$/.test(theme.textColor || '') || /^rgba?\(/.test(theme.textColor || '') ? theme.textColor : '#f9fafb',
      borderColor: /^#([0-9a-fA-F]{3,8})$/.test(theme.borderColor || '') || /^rgba?\(/.test(theme.borderColor || '') ? theme.borderColor : '#06b6d4',
      borderHoverColor: /^#([0-9a-fA-F]{3,8})$/.test(theme.borderHoverColor || '') || /^rgba?\(/.test(theme.borderHoverColor || '') ? theme.borderHoverColor : '#38bdf8',
      buttonColor: /^#([0-9a-fA-F]{3,8})$/.test(theme.buttonColor || '') || /^rgba?\(/.test(theme.buttonColor || '') ? theme.buttonColor : '#3b82f6',
      buttonTextColor: /^#([0-9a-fA-F]{3,8})$/.test(theme.buttonTextColor || '') || /^rgba?\(/.test(theme.buttonTextColor || '') ? theme.buttonTextColor : '#ffffff',
      bookmarkletBgOpacity: typeof theme.bookmarkletBgOpacity === 'number' ? Math.max(0, Math.min(1, theme.bookmarkletBgOpacity)) : 1,
      bookmarkletTransparentBorders: Boolean(theme.bookmarkletTransparentBorders),
    },
  };
}

function serializeBookmarkletConfig(config: ReturnType<typeof buildPonyFriendsConfig>): string {
  return JSON.stringify(config)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function getPonyFriendsRunnerFunction(): string {
  return PONY_FRIENDS_BOOKMARKLET_RUNNER
    .trim()
    .replace(/;\s*$/, '')
    .replace(/\)\s*\(\s*window\s*,\s*document\s*\)$/, ')');
}

export function buildPonyFriendsBookmarklet(options: BuildBookmarkletOptions): string {
  const config = buildPonyFriendsConfig({ ...options, isUserscript: false });
  const configJson = serializeBookmarkletConfig(config);
  const runnerFn = getPonyFriendsRunnerFunction();

  // Run inline in the javascript: URI so pony.town's script-src-elem CSP cannot block external script tags,
  // using minified code + minimal URI encoding (encodeURI + # escape) to keep the URL as short as possible.
  const scriptBody = `${runnerFn}(window,document,${configJson});`;

  return `javascript:${encodeURI(scriptBody).replace(/#/g, '%23').replace(/\?/g, '%3F')}`;
}

export function buildPonyFriendsUserscript(options: BuildBookmarkletOptions): string {
  const config = buildPonyFriendsConfig({ ...options, isUserscript: true });
  const configJson = serializeBookmarkletConfig(config);
  const runnerFn = getPonyFriendsRunnerFunction();
  let appConnectHost = '';
  try {
    if (config.appOrigin) {
      appConnectHost = new URL(config.appOrigin).hostname;
    }
  } catch {}
  const connectHosts = Array.from(
    new Set(
      [
        'firestore.googleapis.com',
        appConnectHost,
        'ais-dev-lmhozculahikynaealplvb-37470597442.us-east1.run.app',
        'ais-pre-lmhozculahikynaealplvb-37470597442.us-east1.run.app',
      ].filter(Boolean)
    )
  );

  return [
    '// ==UserScript==',
    '// @name         Pony Friends',
    '// @namespace    https://pony.town/',
    '// @version      1.0.0',
    '// @description  Pony Friends chat logger, friend highlighter, login notifications, and Pony Network sync for Pony Town.',
    '// @match        https://pony.town/*',
    '// @match        https://*.pony.town/*',
    '// @grant        GM_registerMenuCommand',
    '// @grant        GM_xmlhttpRequest',
    '// @grant        GM.xmlHttpRequest',
    '// @grant        unsafeWindow',
    ...connectHosts.map((h) => `// @connect      ${h}`),
    '// @connect      *',
    '// @run-at       document-idle',
    '// @noframes',
    '// ==/UserScript==',
    '',
    '(function () {',
    "  'use strict';",
    '',
    "  var targetWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;",
    '  if (targetWin.top !== targetWin.self) return;',
    '',
    `  var cfg = ${configJson};`,
    '',
    "  var gmXhr = typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : (typeof GM !== 'undefined' && GM && typeof GM.xmlHttpRequest === 'function' ? GM.xmlHttpRequest : null);",
    '  if (gmXhr) {',
    '    cfg.gmRequest = function (opts) {',
    '      return new Promise(function (resolve, reject) {',
    '        try {',
    '          gmXhr({',
    "            method: (opts && opts.method) || 'GET',",
    '            url: opts && opts.url,',
    '            headers: (opts && opts.headers) || {},',
    '            data: opts && opts.body !== undefined ? opts.body : undefined,',
    '            timeout: 15000,',
    '            onload: function (res) {',
    '              resolve({',
    '                ok: res.status >= 200 && res.status < 300,',
    '                status: res.status,',
    '                text: function () { return Promise.resolve(res.responseText || ""); },',
    '                json: function () {',
    '                  return new Promise(function (resFn, rejFn) {',
    '                    try { resFn(JSON.parse(res.responseText || "null")); } catch (err) { rejFn(err); }',
    '                  });',
    '                }',
    '              });',
    '            },',
    '            onerror: function (err) { reject(err || new Error("GM_xmlhttpRequest error")); },',
    '            ontimeout: function () { reject(new Error("GM_xmlhttpRequest timeout")); }',
    '          });',
    '        } catch (err) {',
    '          reject(err);',
    '        }',
    '      });',
    '    };',
    '  }',
    '',
    '  function runPonyFriends() {',
    '    try {',
    '      targetWin.__PT_CFG = cfg;',
    '    } catch (err) {}',
    `    ${runnerFn}(targetWin, document, cfg);`,
    '',
    '    try {',
    '      var doc = document;',
    '      var floatBtnId = "pt-fo-float-btn";',
    '      function ensureFloatBtn() {',
    '        var fb = doc.getElementById(floatBtnId);',
    '        if (!fb) {',
    '          fb = doc.createElement("div");',
    '          fb.id = floatBtnId;',
    '          fb.innerHTML = "&#129412;";',
    '          fb.title = "Open Pony Friends";',
    '          var btnColor = (cfg.theme && cfg.theme.buttonColor) || "#3b82f6";',
    '          var btnText = (cfg.theme && cfg.theme.buttonTextColor) || "#ffffff";',
    '          var borderCol = (cfg.theme && cfg.theme.borderColor) || "#06b6d4";',
    '          fb.style.cssText = "position:fixed;top:16px;right:14px;z-index:2147483647;width:38px;height:38px;border-radius:50%;background:" + btnColor + ";color:" + btnText + ";border:2px solid " + borderCol + ";display:none;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.6);font-size:18px;user-select:none;";',
    '          fb.onclick = function() {',
    '            var modal = doc.getElementById("pt-friends-only-modal");',
    '            if (modal) {',
    '              modal.style.display = "flex";',
    '            }',
    '            fb.style.display = "none";',
    '            try { if (typeof targetWin.__ptRunSync === "function") targetWin.__ptRunSync(!0); } catch (err) {}',
    '          };',
    '          (doc.body || doc.documentElement).appendChild(fb);',
    '        }',
    '        return fb;',
    '      }',
    '',
    '      function applyUserscriptUiTweaks() {',
    '        var modal = doc.getElementById("pt-friends-only-modal");',
    '        var closeBtn = doc.getElementById("pt-fo-close-btn");',
    '        var backupBtn = doc.getElementById("pt-fo-backup-btn");',
    '        if (backupBtn && backupBtn.parentNode) {',
    '          backupBtn.parentNode.removeChild(backupBtn);',
    '        }',
    '        var fb = ensureFloatBtn();',
    '        if (closeBtn && closeBtn.getAttribute("data-min-patched") !== "1") {',
    '          closeBtn.setAttribute("data-min-patched", "1");',
    '          closeBtn.innerHTML = "&#8722;";',
    '          closeBtn.title = "Minimize";',
    '          closeBtn.style.fontSize = "18px";',
    '          closeBtn.onclick = function(e) {',
    '            if (e) { e.stopPropagation(); }',
    '            if (modal) {',
    '              modal.style.display = "none";',
    '            }',
    '            fb.style.display = "flex";',
    '          };',
    '        }',
    '      }',
    '      applyUserscriptUiTweaks();',
    '      var observer = new MutationObserver(applyUserscriptUiTweaks);',
    '      observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true });',
    '    } catch (e) {}',
    '  }',
    '',
    "  if (typeof GM_registerMenuCommand === 'function') {",
    "    GM_registerMenuCommand('Toggle Pony Friends', runPonyFriends);",
    '  }',
    '',
    '  if (document.body) {',
    '    runPonyFriends();',
    '  } else {',
    "    document.addEventListener('DOMContentLoaded', runPonyFriends, { once: true });",
    '  }',
    '})();',
    '',
  ].join('\n');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildPonyFriendsBookmarksHtml(options: BuildBookmarkletOptions): string {
  const bookmarkletHref = buildPonyFriendsBookmarklet(options);
  const addDate = Math.floor(Date.now() / 1000);

  return [
    '<!DOCTYPE html>',
    '<html>',
    '<head>',
    '  <meta charset="utf-8">',
    '  <title>Pony Friends Bookmark</title>',
    '</head>',
    '<body style="background:#030712;color:#f9fafb;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0;padding:20px;text-align:center;">',
    '  <div style="max-width:380px;background:#111827;border:1px solid #374151;border-radius:12px;padding:24px;box-shadow:0 10px 25px rgba(0,0,0,0.5);">',
    '    <h2 style="font-size:16px;margin-bottom:8px;color:#f9fafb;">Pony Friends Bookmark</h2>',
    '    <p style="font-size:12px;opacity:0.8;margin-bottom:16px;line-height:1.4;">Drag this button to your bookmarks bar, or click it to run:</p>',
    `    <a href="${escapeHtmlAttr(bookmarkletHref)}" style="display:inline-block;background:#3b82f6;color:#ffffff;font-weight:bold;font-size:13px;padding:10px 18px;border-radius:8px;text-decoration:none;">Pony Friends</a>`,
    '  </div>',
    '  <!-- Netscape Bookmark Format for Import -->',
    '  <div style="display:none;">',
    '    <!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '    <META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '    <TITLE>Bookmarks</TITLE>',
    '    <H1>Bookmarks</H1>',
    '    <DL><p>',
    `        <DT><A HREF="${escapeHtmlAttr(bookmarkletHref)}" ADD_DATE="${addDate}">Pony Friends</A>`,
    '    </DL><p>',
    '  </div>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}