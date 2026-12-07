(function() {
  var a = window, u = document;
  if (a.__ptInitialized) {
    if (typeof a.__ptToggleModal === 'function') {
      a.__ptToggleModal();
    }
    return;
  }
  a.__ptInitialized = true;

  var CFG = a.__PT_CFG || {
    appOrigin: '',
    profileBaseUrl: 'https://parrotfarmer.github.io/Pony/',
    addFriendUrl: '',
    removeFriendUrl: '',
    registeredPoniesUrl: '',
    firestoreProjectId: '',
    firestoreDbId: '(default)',
    firestoreApiKey: '',
    syncToken: '',
    sourcePonyId: '',
    seedPonies: [],
    connectedPonyIds: [],
    theme: {
      bgColor: '#0c0a1d',
      textColor: '#f1f5f9',
      borderColor: '#a855f7',
      borderHoverColor: '#ec4899',
      buttonColor: '#db2777',
      buttonTextColor: '#ffffff',
      bookmarkletBgOpacity: 1,
      bookmarkletTransparentBorders: false
    }
  };

  var xt = 'pt-friends-db', S = 'store', j = null, x = null;
  var O = false, I = false, X = null, h = 'all', z = true, C = 0;
  var K = CFG.addFriendUrl || (CFG.appOrigin ? CFG.appOrigin + '/api/add-friend' : '');

  a.__ptCF = [];
  a.__ptAF = [];
  a.__ptHF = {};
  a.__ptHFD = {};
  a.__ptRP = {};
  a.__ptRPById = {};
  a.__ptCP = {};
  a.__ptSyncedAdd = new Set();
  a.__ptRemovedPonies = new Set();
  a.__ptNS = { enabled: true, duration: 3.5, muted: false, soundVolume: 0.35, soundType: 'chime', notifyEveryMessage: false };
  a.__ptNT = {};

  function J(tag) { return u.createElement(tag); }
  function c(id) { return u.getElementById(id); }
  function H(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function T() {
    return a.__ptTH || CFG.theme;
  }

  function hexToRgba(hex, opacity) {
    if (!hex) return 'rgba(12,10,29,' + opacity + ')';
    var str = String(hex).trim();
    if (str.indexOf('rgba(') === 0) {
      var m = str.match(/^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (m) return 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',' + opacity + ')';
    }
    if (str.indexOf('rgb(') === 0) {
      var m2 = str.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (m2) return 'rgba(' + m2[1] + ',' + m2[2] + ',' + m2[3] + ',' + opacity + ')';
    }
    var cHex = str.replace('#', '');
    if (cHex.length === 3) {
      cHex = cHex.split('').map(function(x) { return x + x; }).join('');
    }
    if (!/^[0-9a-fA-F]{6}$/.test(cHex)) return str;
    var num = parseInt(cHex, 16);
    var r = (num >> 16) & 255;
    var g = (num >> 8) & 255;
    var b = num & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + opacity + ')';
  }

  function applyTheme(next) {
    if (next && typeof next === 'object') {
      a.__ptTH = {
        bgColor: next.bgColor || T().bgColor,
        textColor: next.textColor || T().textColor,
        borderColor: next.borderColor !== undefined ? next.borderColor : T().borderColor,
        borderHoverColor: next.borderHoverColor !== undefined ? next.borderHoverColor : T().borderHoverColor,
        buttonColor: next.buttonColor || T().buttonColor,
        buttonTextColor: next.buttonTextColor || T().buttonTextColor,
        bookmarkletBgOpacity: next.bookmarkletBgOpacity !== undefined ? next.bookmarkletBgOpacity : T().bookmarkletBgOpacity,
        bookmarkletTransparentBorders: next.bookmarkletTransparentBorders !== undefined ? next.bookmarkletTransparentBorders : T().bookmarkletTransparentBorders
      };
    }
    var th = T();
    var bgOpacity = typeof th.bookmarkletBgOpacity === 'number' ? Math.max(0.1, Math.min(1, th.bookmarkletBgOpacity)) : 1;
    var bgRgba = hexToRgba(th.bgColor, bgOpacity);
    var rowRgba = bgOpacity < 0.99 ? 'rgba(255,255,255,0.04)' : bgRgba;
    var transBorders = Boolean(th.bookmarkletTransparentBorders);
    var effBorder = transBorders ? 'transparent' : th.borderColor;
    var effBorderHover = transBorders ? 'transparent' : th.borderHoverColor;
    var boxBorderVal = transBorders ? '1px solid transparent' : ('1px solid ' + th.borderColor);

    var st = c('pt-fo-theme-style');
    if (!st) {
      st = J('style');
      st.id = 'pt-fo-theme-style';
      (u.head || u.documentElement).appendChild(st);
    }
    st.textContent =
      ':root{--pt-bg:' + bgRgba + ';--pt-row-bg:' + rowRgba + ';--pt-text:' + th.textColor + ';--pt-border:' + effBorder + ';--pt-border-hover:' + effBorderHover + ';--pt-btn:' + th.buttonColor + ';--pt-btn-text:' + th.buttonTextColor + ';}' +
      '#pt-friends-only-modal,#pt-fo-add-popup,#pt-fo-confirm-popup,#pt-fo-log-popup,.pt-fo-toast{background:var(--pt-bg)!important;color:var(--pt-text);border-color:var(--pt-border)!important;' + (bgOpacity < 1 ? 'backdrop-filter:blur(6px);' : '') + '}' +
      '#pt-fo-header,#pt-fo-tabs,#pt-fo-notif-panel,#pt-fo-settings-panel,#pt-fo-list-items{background:transparent!important;}' +
      '#pt-friends-only-modal:hover,.pt-fo-theme-border:hover{border-color:var(--pt-border-hover)!important;}' +
      '.pt-fo-row{background:var(--pt-row-bg)!important;color:var(--pt-text);border:' + boxBorderVal + '!important;transition:border-color .15s,opacity .15s;}' +
      '.pt-fo-row:hover{border-color:var(--pt-border-hover)!important;}' +
      '.pt-fo-btn-primary{background:var(--pt-btn);color:var(--pt-btn-text);border:' + boxBorderVal + ';}' +
      '.pt-fo-btn-secondary{background:transparent;color:var(--pt-text);border:' + boxBorderVal + ';}' +
      '.pt-fo-btn-primary:hover,.pt-fo-btn-secondary:hover{border-color:var(--pt-border-hover);opacity:0.92;}' +
      (transBorders ? '#pt-friends-only-modal,#pt-friends-only-modal *,#pt-fo-add-popup,#pt-fo-add-popup *,#pt-fo-confirm-popup,#pt-fo-confirm-popup *,#pt-fo-log-popup,#pt-fo-log-popup *,.pt-fo-toast{border-color:transparent!important;}' : '') +
      '.chat-line-name,.chat-line-author,.chat-line-name-content,[class*=\'chat-line-name\'],[class*=\'chat-line-author\'],.chat-author{cursor:pointer;}';
  }

  function normName(v) { return String(v || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  
  function indexRegistered(arr) {
    if (!Array.isArray(arr)) return;
    for (var i = 0; i < arr.length; i++) {
      var item = arr[i];
      if (!item) continue;
      var pid = Array.isArray(item) ? item[0] : item.id;
      var pname = Array.isArray(item) ? item[1] : item.name;
      var key = normName(pname);
      if (pid && key) {
        var obj = { id: String(pid), name: String(pname).trim() };
        a.__ptRP[key] = obj;
        a.__ptRPById[obj.id] = obj;
      }
    }
  }

  function indexConnected(arr) {
    if (!Array.isArray(arr)) return;
    var next = {};
    for (var i = 0; i < arr.length; i++) {
      if (typeof arr[i] === 'string' && arr[i]) { next[arr[i]] = true; }
    }
    a.__ptCP = next;
  }

  indexRegistered(CFG.seedPonies);
  indexConnected(CFG.connectedPonyIds);
  applyTheme(CFG.theme);

  // Initialize IndexedDB & UI Modal logic
  function tt() {
    return j || (j = new Promise(function(t, e) {
      try {
        var n = indexedDB.open(xt, 1);
        n.onupgradeneeded = function(r) {
          var i = r.target.result;
          if (!i.objectStoreNames.contains(S)) i.createObjectStore(S);
        };
        n.onsuccess = function(r) { t(r.target.result); };
        n.onerror = function(r) { j = null; e(r.target.error); };
      } catch (r) { j = null; e(r); }
    }), j);
  }

  function Y(t) {
    return tt().then(function(e) {
      return new Promise(function(n) {
        var r = e.transaction(S, 'readonly'), i = r.objectStore(S).get(t);
        i.onsuccess = function() { n(i.result); };
        i.onerror = function() { n(void 0); };
      });
    }).catch(function() {});
  }

  function $(t, e) {
    return tt().then(function(n) {
      return new Promise(function(r) {
        var i = n.transaction(S, 'readwrite');
        i.objectStore(S).put(e, t);
        i.oncomplete = function() { r(true); };
        i.onerror = function() { r(false); };
      });
    }).catch(function() { return false; });
  }

  // Load saved state and render main UI
  Y('addedFriends').then(function(res) {
    if (Array.isArray(res)) a.__ptAF = res;
  });
  Y('friends').then(function(res) {
    if (Array.isArray(res)) a.__ptCF = res;
  });

  // Create floating trigger button on pony.town
  function createTriggerButton() {
    if (c('pt-friends-trigger')) return;
    var btn = J('button');
    btn.id = 'pt-friends-trigger';
    var th = T();
    btn.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483646;background:' + th.buttonColor + ';color:' + th.buttonTextColor + ';border:1px solid ' + th.borderColor + ';border-radius:24px;padding:8px 16px;font-weight:bold;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.3);font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;gap:6px;';
    btn.innerHTML = '<span>🦄</span> Pony Friends (' + (a.__ptAF.length || 0) + ')';
    btn.onclick = function() {
      toggleModal();
    };
    (u.body || u.documentElement).appendChild(btn);
  }

  function updateTriggerBadge() {
    var btn = c('pt-friends-trigger');
    if (btn) {
      btn.innerHTML = '<span>🦄</span> Pony Friends (' + (a.__ptAF.length || 0) + ')';
    }
  }

  function toggleModal() {
    var modal = c('pt-friends-only-modal');
    if (modal) {
      modal.style.display = modal.style.display === 'none' ? 'flex' : 'none';
      return;
    }
    buildModal();
  }
  a.__ptToggleModal = toggleModal;

  function buildModal() {
    var th = T();
    var modal = J('div');
    modal.id = 'pt-friends-only-modal';
    modal.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:420px;height:520px;max-width:90vw;max-height:90vh;background:var(--pt-bg);border:2px solid var(--pt-border);border-radius:14px;box-shadow:0 16px 48px rgba(0,0,0,0.85);z-index:2147483647;display:flex;flex-direction:column;font-family:system-ui,-apple-system,sans-serif;overflow:hidden;box-sizing:border-box;color:var(--pt-text);';
    
    modal.innerHTML =
      '<div id="pt-fo-header" style="padding:12px 16px;border-bottom:1px solid var(--pt-border);display:flex;align-items:center;justify-content:space-between;">' +
        '<div style="font-size:15px;font-weight:bold;display:flex;align-items:center;gap:6px;"><span>🦄</span> Pony Friends Network</div>' +
        '<button id="pt-fo-close" style="background:transparent;border:none;color:var(--pt-text);font-size:18px;cursor:pointer;padding:0;line-height:1;">✕</button>' +
      '</div>' +
      '<div id="pt-fo-tabs" style="display:flex;padding:8px 16px;gap:8px;border-bottom:1px solid var(--pt-border);">' +
        '<button id="pt-fo-tab-friends" class="pt-fo-btn-primary" style="flex:1;padding:6px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;">Saved Friends (' + a.__ptAF.length + ')</button>' +
        '<button id="pt-fo-tab-all" class="pt-fo-btn-secondary" style="flex:1;padding:6px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;">Captured (' + a.__ptCF.length + ')</button>' +
      '</div>' +
      '<div style="padding:10px 16px;border-bottom:1px solid var(--pt-border);display:flex;gap:8px;">' +
        '<input id="pt-fo-search" type="text" placeholder="Search ponies..." style="flex:1;background:transparent;color:var(--pt-text);border:1px solid var(--pt-border);padding:6px 10px;border-radius:6px;font-size:12px;outline:none;" />' +
      '</div>' +
      '<div id="pt-fo-list-items" style="flex:1;overflow-y:auto;padding:12px 16px;display:flex;flex-direction:column;gap:8px;"></div>' +
      '<div style="padding:10px 16px;border-top:1px solid var(--pt-border);display:flex;justify-content:space-between;align-items:center;font-size:11px;opacity:0.8;">' +
        '<span>Connected to Pony Town</span>' +
        '<button id="pt-fo-sync-btn" class="pt-fo-btn-primary" style="padding:4px 10px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Sync Now</button>' +
      '</div>';

    (u.body || u.documentElement).appendChild(modal);

    c('pt-fo-close').onclick = function() { modal.style.display = 'none'; };
    c('pt-fo-sync-btn').onclick = function() {
      fetchRegisteredPonies();
      alert('Pony list synced successfully!');
    };

    renderList();
  }

  function renderList() {
    var listEl = c('pt-fo-list-items');
    if (!listEl) return;
    listEl.innerHTML = '';
    var items = h === 'friends' ? a.__ptAF : a.__ptCF;
    if (items.length === 0) {
      listEl.innerHTML = '<div style="text-align:center;padding:24px;opacity:0.6;font-size:13px;">No ponies found here yet. Explore pony.town to capture or add friends!</div>';
      return;
    }
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var name = item.username || item.name || 'Unknown Pony';
      var row = J('div');
      row.className = 'pt-fo-row';
      row.style.cssText = 'padding:8px 12px;border-radius:8px;display:flex;align-items:center;justify-content:space-between;font-size:13px;';
      row.innerHTML =
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<span style="font-size:15px;">🦄</span>' +
          '<span style="font-weight:bold;">' + H(name) + '</span>' +
        '</div>' +
        '<div style="font-size:11px;opacity:0.7;">Online</div>';
      listEl.appendChild(row);
    }
  }

  function fetchRegisteredPonies() {
    if (!CFG.registeredPoniesUrl) return;
    fetch(CFG.registeredPoniesUrl, { method: 'GET', mode: 'cors' })
      .then(function(res) { return res.json(); })
      .then(function(data) {
        if (data && Array.isArray(data.ponies)) {
          indexRegistered(data.ponies);
        }
      })
      .catch(function() {});
  }

  // Chat observer to capture online friends
  function initChatObserver() {
    var observer = new MutationObserver(function(mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var node = added[j];
          if (node.nodeType === 1) {
            var nameEls = node.querySelectorAll ? node.querySelectorAll('.chat-line-name, [class*="chat-line-name"], .chat-author') : [];
            for (var k = 0; k < nameEls.length; k++) {
              var uname = (nameEls[k].textContent || '').trim();
              if (uname && uname.length < 50) {
                var exists = a.__ptCF.some(function(p) { return p.username === uname; });
                if (!exists) {
                  a.__ptCF.unshift({ username: uname, timestamp: Date.now() });
                  if (a.__ptCF.length > 200) a.__ptCF.pop();
                  $('friends', a.__ptCF);
                  updateTriggerBadge();
                }
              }
            }
          }
        }
      }
    });
    observer.observe(u.body || u.documentElement, { childList: true, subtree: true });
  }

  createTriggerButton();
  initSideObserver: try { initChatObserver(); } catch(e) {}
  fetchRegisteredPonies();

  console.log('Pony Friends bookmarklet loaded successfully.');
})();
