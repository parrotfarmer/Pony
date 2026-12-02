import firebaseConfig from '../../firebase-applet-config.json';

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
}

export interface BuildBookmarkletOptions {
  appOrigin: string;
  syncToken: string;
  sourcePonyId: string;
  registeredPonies: BookmarkletRegisteredPony[];
  connectedPonyIds: string[];
  dailyFreeGifts?: Record<string, string>;
  theme: BookmarkletTheme;
}

export function buildPonyFriendsBookmarklet({
  appOrigin,
  syncToken,
  sourcePonyId,
  registeredPonies,
  connectedPonyIds,
  dailyFreeGifts,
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
    addFriendUrl: `${safeOrigin}/api/add-friend`,
    removeFriendUrl: `${safeOrigin}/api/remove-friend`,
    sendFreeGiftUrl: `${safeOrigin}/api/send-free-gift`,
    registeredPoniesUrl: `${safeOrigin}/api/registered-ponies`,
    firestoreProjectId: firebaseConfig.projectId || '',
    firestoreDbId: firebaseConfig.firestoreDatabaseId || '(default)',
    firestoreApiKey: firebaseConfig.apiKey || '',
    syncToken: syncToken || '',
    sourcePonyId: sourcePonyId || '',
    seedPonies: compactSeed,
    connectedPonyIds: uniqueConnectedIds,
    dailyFreeGifts: dailyFreeGifts || {},
    theme: {
      bgColor: theme.bgColor || '#0c0a1d',
      textColor: theme.textColor || '#f1f5f9',
      borderColor: theme.borderColor || '#a855f7',
      borderHoverColor: theme.borderHoverColor || '#ec4899',
      buttonColor: theme.buttonColor || '#db2777',
      buttonTextColor: theme.buttonTextColor || '#ffffff',
    },
  };

  const scriptBody = `(function(a,u){
var CFG=${JSON.stringify(config)};
function c(T){return u.getElementById(T);}
function J(T){return u.createElement(T);}
try{
var K=CFG.addFriendUrl;
var U,mt=new Set(["system","server","announcement","console","admin","mod","bot","rejoined"]),xt="pt_logger_db",S="pt_store",j=null,x=null,O=!1,I=!1,X=null,h="all";
var ct=400,pt=0,k=!1,P=[],C=null,z=!0,B=null;
a.__ptSF=a.__ptSF||new Set();
a.__ptCF=a.__ptCF||[];
a.__ptAF=a.__ptAF||[];
a.__ptHF=a.__ptHF||{};
a.__ptRP=a.__ptRP||{};
a.__ptRPById=a.__ptRPById||{};
a.__ptCP=a.__ptCP||{};
a.__ptOP=a.__ptOP||{};
a.__ptGF=a.__ptGF||{};
a.__ptGFInFlight=a.__ptGFInFlight||{};
a.__ptServerToday=a.__ptServerToday||"";
a.__ptNS=a.__ptNS||{enabled:!0,duration:1.5,soundEnabled:!0,soundVolume:0.35,soundType:"chime",notifyNetwork:!0,notifyChat:!0};
a.__ptNT=a.__ptNT||{};
a.__ptAC=a.__ptAC||null;
a.__ptLastSoundAt=a.__ptLastSoundAt||0;
a.__ptIDBReady=Boolean(a.__ptIDBReady);
a.__ptNPVisible=!1;
a.__ptSyncedAdd=a.__ptSyncedAdd||new Set();
a.__ptRemovedPonies=a.__ptRemovedPonies||new Set();
a.__ptLogName=a.__ptLogName||"PT Log";
a.__ptLogParent=a.__ptLogParent||null;
a.__ptTH=CFG.theme;
U=a.__ptSF;

function T(){
  return a.__ptTH||CFG.theme;
}
function applyTheme(next){
  if(next&&typeof next==="object"){
    a.__ptTH={
      bgColor:next.bgColor||T().bgColor,
      textColor:next.textColor||T().textColor,
      borderColor:next.borderColor!==undefined?next.borderColor:T().borderColor,
      borderHoverColor:next.borderHoverColor!==undefined?next.borderHoverColor:T().borderHoverColor,
      buttonColor:next.buttonColor||T().buttonColor,
      buttonTextColor:next.buttonTextColor||T().buttonTextColor
    };
  }
  var th=T();
  var st=c("pt-fo-theme-style");
  if(!st){
    st=J("style");
    st.id="pt-fo-theme-style";
    (u.head||u.documentElement).appendChild(st);
  }
  st.textContent=
    ":root{--pt-bg:"+th.bgColor+";--pt-text:"+th.textColor+";--pt-border:"+th.borderColor+";--pt-border-hover:"+th.borderHoverColor+";--pt-btn:"+th.buttonColor+";--pt-btn-text:"+th.buttonTextColor+";}"+
    "#pt-friends-only-modal,#pt-fo-add-popup,#pt-fo-confirm-popup,#pt-fo-log-popup,#pt-friends-only-hud,.pt-fo-toast{background:var(--pt-bg);color:var(--pt-text);border-color:var(--pt-border);}"+
    "#pt-friends-only-modal:hover,#pt-friends-only-hud:hover,.pt-fo-theme-border:hover{border-color:var(--pt-border-hover)!important;}"+
    ".pt-fo-row{background:var(--pt-bg);color:var(--pt-text);border:1px solid var(--pt-border);transition:border-color .15s,opacity .15s;}"+
    ".pt-fo-row:hover{border-color:var(--pt-border-hover);}"+
    ".pt-fo-btn-primary{background:var(--pt-btn);color:var(--pt-btn-text);border:1px solid var(--pt-border);}"+
    ".pt-fo-btn-secondary{background:var(--pt-bg);color:var(--pt-text);border:1px solid var(--pt-border);}"+
    ".pt-fo-btn-primary:hover,.pt-fo-btn-secondary:hover{border-color:var(--pt-border-hover);opacity:0.92;}";
  var tabAll=c("pt-fo-tab-all"),tabFriends=c("pt-fo-tab-friends");
  if(tabAll&&tabFriends){
    tabAll.style.background=h==="all"?th.buttonColor:th.bgColor;
    tabAll.style.color=h==="all"?th.buttonTextColor:th.textColor;
    tabAll.style.border="1px solid "+th.borderColor;
    tabFriends.style.background=h==="friends"?th.buttonColor:th.bgColor;
    tabFriends.style.color=h==="friends"?th.buttonTextColor:th.textColor;
    tabFriends.style.border="1px solid "+th.borderColor;
  }
  var nBtn=c("pt-fo-notif-btn");
  if(nBtn){
    nBtn.style.background=a.__ptNPVisible?th.buttonColor:th.bgColor;
    nBtn.style.color=a.__ptNPVisible?th.buttonTextColor:th.textColor;
    nBtn.style.border="1px solid "+th.borderColor;
  }
  var nPanel=c("pt-fo-notif-panel");
  if(nPanel){
    nPanel.style.background=th.bgColor;
    nPanel.style.color=th.textColor;
    nPanel.style.borderBottom="1px solid "+th.borderColor;
  }
}

function normName(v){return String(v||"").trim().toLowerCase();}
function syncConnectedPoniesToFriendsList(connIds){
  if(!Array.isArray(connIds))return !1;
  var changed=!1,th=T();
  for(var i=0;i<connIds.length;i++){
    var cid=connIds[i];
    if(!cid)continue;
    if(a.__ptRemovedPonies&&a.__ptRemovedPonies.has(cid))continue;
    var rp=a.__ptRPById?a.__ptRPById[cid]:null;
    if(!rp){
      var allK=Object.keys(a.__ptRP||{});
      for(var k=0;k<allK.length;k++){
        if(a.__ptRP[allK[k]]&&a.__ptRP[allK[k]].id===cid){
          rp=a.__ptRP[allK[k]];
          break;
        }
      }
    }
    if(!rp||!rp.name)continue;
    if(CFG.sourcePonyId&&rp.id===CFG.sourcePonyId)continue;
    var kname=normName(rp.name);
    if(!kname)continue;
    if(a.__ptRemovedPonies&&a.__ptRemovedPonies.has(kname))continue;
    var inAf=!1;
    for(var j=0;j<a.__ptAF.length;j++){
      if(normName(a.__ptAF[j]&&a.__ptAF[j].username)===kname){
        inAf=!0;
        break;
      }
    }
    if(!inAf){
      var col=(a.__ptHF&&a.__ptHF[kname])||th.buttonColor||"#ec4899";
      a.__ptAF.unshift({
        username:rp.name,
        color:col,
        timestamp:Date.now()
      });
      if(!a.__ptHF[kname]){a.__ptHF[kname]=col;}
      changed=!0;
    }
  }
  if(changed){
    A(!0);
    nt();
    var modal=c("pt-friends-only-modal");
    if(modal&&modal.style.display!=="none"){w();}
  }
  return changed;
}

function syncSavedFriendsToPonyNetwork(){
  if(!CFG.syncToken)return;
  for(var i=0;i<a.__ptAF.length;i++){
    var item=a.__ptAF[i];
    if(!item||!item.username)continue;
    var rp=findRegisteredPony(item.username);
    if(rp&&rp.id){
      if(CFG.sourcePonyId&&rp.id===CFG.sourcePonyId)continue;
      if(isConnectedPony(rp))continue;
      var sKey=normName(item.username)+"__"+rp.id;
      if(!a.__ptSyncedAdd.has(sKey)){
        a.__ptSyncedAdd.add(sKey);
        sendFriendSync(item.username,rp,item.color||"#ec4899");
      }
    }
  }
}

function indexRegistered(arr){
  if(!Array.isArray(arr))return;
  for(var i=0;i<arr.length;i++){
    var item=arr[i];
    if(!item)continue;
    var pid=Array.isArray(item)?item[0]:item.id;
    var pname=Array.isArray(item)?item[1]:item.name;
    var key=normName(pname);
    if(pid&&key){
      var obj={id:String(pid),name:String(pname).trim()};
      a.__ptRP[key]=obj;
      a.__ptRPById[obj.id]=obj;
    }
  }
  if(a.__ptCP){syncConnectedPoniesToFriendsList(Object.keys(a.__ptCP));}
  syncSavedFriendsToPonyNetwork();
}
function indexConnected(arr){
  if(!Array.isArray(arr))return;
  var next={};
  for(var i=0;i<arr.length;i++){
    if(typeof arr[i]==="string"&&arr[i]){next[arr[i]]=!0;}
  }
  a.__ptCP=next;
  syncConnectedPoniesToFriendsList(arr);
}
indexRegistered(CFG.seedPonies);
indexConnected(CFG.connectedPonyIds);

function todayStr(){
  return a.__ptServerToday||(new Date().toISOString().split("T")[0]);
}
function giftKey(pid){
  return (CFG.sourcePonyId||"default")+"__"+String(pid||"");
}
function mergeDailyGifts(map){
  if(!map||typeof map!=="object")return;
  var ks=Object.keys(map);
  for(var i=0;i<ks.length;i++){
    var k=ks[i],val=map[k];
    if(typeof val!=="string"||!val)continue;
    var sk=k.indexOf("__")>=0?k:giftKey(k);
    if(!a.__ptGF[sk]||val>a.__ptGF[sk]){a.__ptGF[sk]=val;}
  }
}
mergeDailyGifts(CFG.dailyFreeGifts);

function findRegisteredPony(name){
  var key=normName(name);
  return key&&a.__ptRP[key]?a.__ptRP[key]:null;
}
function isConnectedPony(rp){
  return Boolean(rp&&rp.id&&a.__ptCP&&a.__ptCP[rp.id]);
}
function isPonyOnline(rp){
  return Boolean(rp&&rp.id&&a.__ptOP&&a.__ptOP[rp.id]);
}
function renderPresenceDot(rp){
  if(!isConnectedPony(rp))return"";
  var online=isPonyOnline(rp);
  return online
    ?'<span title="Online on Pony Network" style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#22c55e;box-shadow:0 0 6px rgba(34,197,94,0.9);flex-shrink:0;"></span>'
    :'<span title="Offline on Pony Network" style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#64748b;opacity:0.45;flex-shrink:0;"></span>';
}
function getDailyGiftCooldownInfo(){
  var now=new Date();
  var nextUtc=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1,0,0,0,0));
  var diffMs=Math.max(0,nextUtc.getTime()-now.getTime());
  var totalMin=Math.floor(diffMs/60000);
  var hrs=Math.floor(totalMin/60);
  var mins=totalMin%60;
  var timeStr=hrs>0?(hrs+"h "+mins+"m"):(mins+"m");
  return{
    diffMs:diffMs,
    hours:hrs,
    minutes:mins,
    timeStr:timeStr,
    title:"Daily gift on cooldown: resets in "+timeStr+" (00:00 UTC)"
  };
}
function canGiftPony(rp){
  return Boolean(rp&&rp.id&&CFG.syncToken&&CFG.sourcePonyId&&CFG.sendFreeGiftUrl&&rp.id!==CFG.sourcePonyId);
}
function hasGiftedToday(rp){
  return Boolean(rp&&rp.id&&a.__ptGF&&a.__ptGF[giftKey(rp.id)]===todayStr());
}
function isSavedFriend(username){
  var key=normName(username);
  if(!key)return !1;
  if(a.__ptHF&&a.__ptHF[key])return !0;
  for(var i=0;i<a.__ptAF.length;i++){
    if(normName(a.__ptAF[i]&&a.__ptAF[i].username)===key)return !0;
  }
  return !1;
}
function getProfileUrl(rp){
  var base=CFG.appOrigin||a.location.origin;
  var sep=base.slice(-1)==="/"?"":"/";
  return base+sep+"?pony="+encodeURIComponent(rp.id);
}
function getNotifSettings(){
  var s=a.__ptNS||{};
  var dur=Number(s.duration);
  if(!(dur>=0.4&&dur<=10))dur=1.5;
  var vol=Number(s.soundVolume);
  if(!(vol>=0&&vol<=1))vol=0.35;
  var st=typeof s.soundType==="string"&&s.soundType?s.soundType:"chime";
  return{
    enabled:s.enabled!==!1,
    duration:dur,
    soundEnabled:s.soundEnabled!==!1,
    soundVolume:vol,
    soundType:st,
    notifyNetwork:s.notifyNetwork!==!1,
    notifyChat:s.notifyChat!==!1
  };
}
function updateNotifSettings(patch){
  var cur=getNotifSettings();
  var next={
    enabled:patch.enabled!==undefined?Boolean(patch.enabled):cur.enabled,
    duration:patch.duration!==undefined?Math.min(10,Math.max(0.4,Number(patch.duration)||1.5)):cur.duration,
    soundEnabled:patch.soundEnabled!==undefined?Boolean(patch.soundEnabled):cur.soundEnabled,
    soundVolume:patch.soundVolume!==undefined?Math.min(1,Math.max(0,Number(patch.soundVolume))):cur.soundVolume,
    soundType:typeof patch.soundType==="string"&&patch.soundType?patch.soundType:cur.soundType,
    notifyNetwork:patch.notifyNetwork!==undefined?Boolean(patch.notifyNetwork):cur.notifyNetwork,
    notifyChat:patch.notifyChat!==undefined?Boolean(patch.notifyChat):cur.notifyChat
  };
  a.__ptNS=next;
  $("notifSettings",next);
  return next;
}
function isVisibleElem(el){
  if(!el)return !1;
  if(el.offsetParent!==null)return !0;
  try{
    var rect=el.getBoundingClientRect();
    return rect.width>0&&rect.height>0;
  }catch(e){
    return !1;
  }
}
function isLoggedInPonyTown(){
  try{
    var host=(a.location&&a.location.hostname||"").toLowerCase();
    if(host!=="pony.town"&&!host.endsWith(".pony.town"))return !1;
    if(u.querySelector(".chat-log, .chat-box, #chat-log, [class*='chat-log'], .chat-line, [class*='chat-line'], .chat-textarea"))return !0;
    var authEls=u.querySelectorAll("a[href*='/auth/'], [class*='sign-in'], [class*='signin']");
    for(var ai=0;ai<authEls.length;ai++){
      if(isVisibleElem(authEls[ai]))return !1;
    }
    var btns=u.querySelectorAll("button, a");
    for(var bi=0;bi<btns.length;bi++){
      var b=btns[bi];
      if(b.closest&&b.closest("#pt-friends-only-hud, #pt-friends-only-modal, #pt-fo-add-popup, #pt-fo-confirm-popup, #pt-fo-log-popup, #pt-fo-toast-wrap"))continue;
      if(!isVisibleElem(b))continue;
      var txt=(b.textContent||"").trim().toLowerCase();
      if(txt==="sign in"||txt==="log in"||txt.indexOf("sign in with")===0)return !1;
    }
    var accEls=u.querySelectorAll("[class*='account-button'], [class*='account-box'], a[href*='/account']");
    for(var ci=0;ci<accEls.length;ci++){
      if(isVisibleElem(accEls[ci]))return !0;
    }
    for(var di=0;di<btns.length;di++){
      var b2=btns[di];
      if(b2.closest&&b2.closest("#pt-friends-only-hud, #pt-friends-only-modal, #pt-fo-add-popup, #pt-fo-confirm-popup, #pt-fo-log-popup, #pt-fo-toast-wrap"))continue;
      if(!isVisibleElem(b2))continue;
      var txt2=(b2.textContent||"").trim().toLowerCase();
      if(txt2==="play"||txt2==="sign out"||txt2==="log out"||txt2==="account")return !0;
    }
    return !1;
  }catch(e){
    return !1;
  }
}
function unlockAudio(){
  try{
    var AC=a.AudioContext||a.webkitAudioContext;
    if(!AC)return null;
    if(!a.__ptAC){a.__ptAC=new AC();}
    if(a.__ptAC&&a.__ptAC.state==="suspended"){
      a.__ptAC.resume().catch(function(){});
    }
    return a.__ptAC;
  }catch(e){
    return null;
  }
}
function playSoftNotifSound(forceTest){
  var ns=getNotifSettings();
  if(!forceTest&&(!ns.enabled||!ns.soundEnabled))return;
  if(ns.soundVolume<=0.005)return;
  var nowMs=Date.now();
  if(!forceTest&&nowMs-(a.__ptLastSoundAt||0)<1800)return;
  a.__ptLastSoundAt=nowMs;
  var ctx=unlockAudio();
  if(!ctx)return;
  try{
    var baseGain=Math.min(0.22,Math.max(0.01,ns.soundVolume*0.22));
    var presets={
      chime:[{f:523.25,d:0,l:0.28,w:"sine"},{f:659.25,d:0.09,l:0.32,w:"sine"},{f:783.99,d:0.18,l:0.38,w:"sine"}],
      bell:[{f:659.25,d:0,l:0.34,w:"sine"},{f:987.77,d:0.08,l:0.42,w:"sine"}],
      soft:[{f:440,d:0,l:0.26,w:"sine"},{f:554.37,d:0.11,l:0.36,w:"triangle"}],
      dew:[{f:587.33,d:0,l:0.22,w:"sine"},{f:739.99,d:0.08,l:0.26,w:"sine"},{f:880,d:0.16,l:0.38,w:"sine"}]
    };
    var notes=presets[ns.soundType]||presets.chime;
    var t0=ctx.currentTime+0.015;
    for(var i=0;i<notes.length;i++){
      var ntItem=notes[i];
      var osc=ctx.createOscillator();
      var g=ctx.createGain();
      osc.type=ntItem.w||"sine";
      osc.frequency.setValueAtTime(ntItem.f,t0+ntItem.d);
      g.gain.setValueAtTime(0.0001,t0+ntItem.d);
      g.gain.linearRampToValueAtTime(baseGain,t0+ntItem.d+0.028);
      g.gain.exponentialRampToValueAtTime(0.0001,t0+ntItem.d+ntItem.l);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0+ntItem.d);
      osc.stop(t0+ntItem.d+ntItem.l+0.02);
    }
  }catch(e){}
}
function showFriendToast(username,subtitle,accentColor){
  var ns=getNotifSettings();
  var th=T();
  var wrap=c("pt-fo-toast-wrap");
  if(!wrap){
    wrap=J("div");
    wrap.id="pt-fo-toast-wrap";
    wrap.style.cssText="position:fixed;top:16px;right:68px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;pointer-events:none;max-width:290px;font-family:system-ui,-apple-system,sans-serif;";
    (u.body||u.documentElement).appendChild(wrap);
  }
  while(wrap.children.length>=3){
    wrap.removeChild(wrap.firstChild);
  }
  var toast=J("div");
  toast.className="pt-fo-toast";
  var accent=accentColor||th.buttonColor||"#ec4899";
  toast.style.cssText="background:"+th.bgColor+";color:"+th.textColor+";border:1px solid "+th.borderColor+";border-left:4px solid "+accent+";border-radius:10px;padding:8px 12px;box-shadow:0 10px 28px rgba(0,0,0,0.75);display:flex;align-items:center;gap:9px;pointer-events:auto;cursor:pointer;opacity:0;transform:translateX(14px);transition:opacity 0.2s ease,transform 0.2s ease;min-width:200px;";
  toast.innerHTML=
    '<span style="font-size:16px;line-height:1;flex-shrink:0;">\\u{1F984}</span>'+
    '<div style="display:flex;flex-direction:column;min-width:0;flex:1;">'+
      '<div style="font-size:12px;font-weight:bold;color:'+th.textColor+';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+H(username)+'</div>'+
      '<div style="font-size:10px;color:'+th.textColor+';opacity:0.78;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+H(subtitle||"Logged in")+'</div>'+
    '</div>';
  wrap.appendChild(toast);
  var removed=!1;
  var dismiss=function(){
    if(removed)return;
    removed=!0;
    toast.style.opacity="0";
    toast.style.transform="translateX(14px)";
    setTimeout(function(){
      toast.parentNode&&toast.parentNode.removeChild(toast);
    },220);
  };
  toast.onclick=dismiss;
  a.requestAnimationFrame?a.requestAnimationFrame(function(){
    toast.style.opacity="1";
    toast.style.transform="translateX(0)";
  }):(toast.style.opacity="1",toast.style.transform="translateX(0)");
  var holdMs=Math.max(400,Math.min(10000,Math.round(ns.duration*1000)));
  setTimeout(dismiss,holdMs);
}
function notifyFriendLogin(username,subtitle,sourceType){
  if(!a.__ptIDBReady)return;
  var ns=getNotifSettings();
  if(!ns.enabled)return;
  if(sourceType==="chat"&&!ns.notifyChat)return;
  if(sourceType==="network"&&!ns.notifyNetwork)return;
  if(!isLoggedInPonyTown())return;
  var key=normName(username);
  if(!key||!isSavedFriend(username))return;
  var rp=findRegisteredPony(username);
  if(rp&&CFG.sourcePonyId&&rp.id===CFG.sourcePonyId)return;
  var td=todayStr();
  var ntMap=a.__ptNT||{};
  var ks=Object.keys(ntMap);
  for(var ki=0;ki<ks.length;ki++){
    if(ntMap[ks[ki]]!==td){delete ntMap[ks[ki]];}
  }
  if(ntMap[key]===td)return;
  ntMap[key]=td;
  a.__ptNT=ntMap;
  $("notifiedToday",ntMap);
  var accent=(a.__ptHF&&a.__ptHF[key])||T().buttonColor||"#ec4899";
  showFriendToast(username,subtitle,accent);
  playSoftNotifSound(!1);
}

function tt(){
  return j||(j=new Promise(function(t,e){
    try{
      var n=indexedDB.open(xt,1);
      n.onupgradeneeded=function(r){
        var i=r.target.result;
        i.objectStoreNames.contains(S)||i.createObjectStore(S);
      };
      n.onsuccess=function(r){t(r.target.result);};
      n.onerror=function(r){j=null;e(r.target.error);};
    }catch(r){j=null;e(r);}
  }),j);
}
function Y(t){
  return tt().then(function(e){
    return new Promise(function(n){
      var r=e.transaction(S,"readonly"),i=r.objectStore(S).get(t);
      i.onsuccess=function(){n(i.result);};
      i.onerror=function(){n(void 0);};
    });
  }).catch(function(){});
}
function $(t,e){
  return tt().then(function(n){
    return new Promise(function(r){
      var i=n.transaction(S,"readwrite");
      i.objectStore(S).put(e,t);
      i.oncomplete=function(){r(!0);};
      i.onerror=function(){r(!1);};
    });
  }).catch(function(){return !1;});
}
function et(){
  $("friends",a.__ptCF);
  $("addedFriends",a.__ptAF);
  $("highlightedFriends",a.__ptHF);
  $("registeredPonies",a.__ptRP);
  $("connectedPonies",a.__ptCP);
  $("dailyFreeGifts",a.__ptGF);
  if(a.__ptRemovedPonies){$("removedPonies",Array.from(a.__ptRemovedPonies));}
}
function A(t){
  if(O=!0,X&&(clearTimeout(X),X=null),t){et();return;}
  X=setTimeout(function(){X=null;et();},1200);
}
function M(){
  var t=a.__ptCF.slice().reverse(),
      e=t.map(function(o){return{username:o.username,channel:o.channel||"say",timestamp:o.timestamp,dateTime:o.timestamp?new Date(o.timestamp).toLocaleString():"",source:o.source||"pony.town"};}),
      n=t.map(function(o){return o.username;}).join("\\n"),
      r=a.__ptAF.map(function(o){return{username:o.username,color:o.color||"#ec4899",timestamp:o.timestamp,dateTime:o.timestamp?new Date(o.timestamp).toLocaleString():""};}),
      i=a.__ptAF.map(function(o){return o.username;}).join("\\n");
  return{friendsJson:JSON.stringify(e,null,2),friendsTxt:n,savedJson:JSON.stringify(r,null,2),savedTxt:i};
}
function sanitizeFolderName(nm){
  var clean=String(nm||"").replace(/[\\/:*?"<>|]/g,"").trim();
  return clean||"PT Log";
}
function isMissingDirErr(err){
  if(!err)return !1;
  var nm=String(err.name||""),msg=String(err.message||"").toLowerCase();
  return nm==="NotFoundError"||nm==="InvalidStateError"||msg.indexOf("not found")>=0||msg.indexOf("could not be found")>=0||msg.indexOf("no longer exists")>=0||msg.indexOf("does not exist")>=0;
}
function clearMissingPtLog(){
  x=null;
  a.__ptLogParent=null;
  $("dirHandle",null);
  $("dirParentHandle",null);
  L();
}
function N(t,e){
  var n=c("pt-fo-backup-btn");
  n&&(n.textContent=t,e&&(n.style.background=e));
}
function updateExportTooltips(){
  var tBtn=c("pt-fo-save-txt"),jBtn=c("pt-fo-save-json");
  if(tBtn){
    tBtn.title=h==="all"?"Manually save captured-friends.txt":"Manually save saved-friends.txt";
  }
  if(jBtn){
    jBtn.title=h==="all"?"Manually save captured-friends.json":"Manually save saved-friends.json";
  }
}
function L(){
  var t=c("pt-fo-backup-btn"),cfg=c("pt-fo-log-cfg-btn");
  var logLabel=a.__ptLogName||(x&&x.name)||"PT Log";
  var shortLbl=logLabel.length>11?logLabel.slice(0,10)+"...":logLabel;
  if(t){
    if(!x){
      t.textContent="Set PT Log";
      t.style.background="#d97706";
      t.title="Click to choose PT Log folder location and name";
    }else{
      typeof x.queryPermission=="function"&&x.queryPermission({mode:"readwrite"}).then(function(e){
        e==="granted"
          ?(t.textContent=shortLbl,t.style.background="#059669",t.title="Auto-saving saved-friends.json to "+logLabel+" (click to save)")
          :(t.textContent="Link "+shortLbl,t.style.background="#d97706",t.title="Click to re-enable write access to "+logLabel);
      }).catch(function(){
        t.textContent=shortLbl;
        t.style.background="#059669";
      });
    }
  }
  if(cfg){
    cfg.style.display=typeof a.showDirectoryPicker=="function"?"inline-flex":"none";
    cfg.title=x?"Move location or rename "+logLabel:"Configure PT Log location and folder name";
  }
  updateExportTooltips();
}
async function Q(t,e,n){
  var r=await t.getFileHandle(e,{create:!0}),i=await r.createWritable();
  await i.write(n);
  await i.close();
}
async function verifyDirAlive(dir){
  if(!dir)return !1;
  try{
    if(typeof dir.entries==="function"){
      var iter=dir.entries();
      await iter.next();
    }
    return !0;
  }catch(err){
    return !1;
  }
}
async function copyDirFiles(srcDir,dstDir){
  if(!srcDir||!dstDir||srcDir===dstDir)return;
  try{
    if(typeof srcDir.entries!=="function")return;
    var iter=srcDir.entries();
    while(!0){
      var step=await iter.next();
      if(step.done)break;
      var name=step.value[0],handle=step.value[1];
      if(handle&&handle.kind==="file"){
        try{
          var file=await handle.getFile();
          var text=await file.text();
          await Q(dstDir,name,text);
        }catch(fe){}
      }
    }
  }catch(ce){}
}
async function bt(folderName,moveFromOld){
  if(typeof a.showDirectoryPicker!="function")return null;
  var cleanName=sanitizeFolderName(folderName);
  var picked=await a.showDirectoryPicker({id:"pt-log",startIn:"downloads",mode:"readwrite"});
  var targetDir=picked,parentDir=null;
  if(!picked.name||picked.name.toLowerCase()!==cleanName.toLowerCase()){
    targetDir=await picked.getDirectoryHandle(cleanName,{create:!0});
    parentDir=picked;
  }
  var oldDir=moveFromOld?x:null,oldParent=moveFromOld?a.__ptLogParent:null;
  if(oldDir&&oldDir!==targetDir){
    var sameDir=!1;
    try{sameDir=typeof oldDir.isSameEntry==="function"?await oldDir.isSameEntry(targetDir):!1;}catch(e){}
    if(!sameDir){
      await copyDirFiles(oldDir,targetDir);
      if(oldParent&&oldDir.name){
        try{
          var sameParent=parentDir&&typeof oldParent.isSameEntry==="function"?await oldParent.isSameEntry(parentDir):!1;
          if(!sameParent||oldDir.name!==targetDir.name){
            await oldParent.removeEntry(oldDir.name,{recursive:!0});
          }
        }catch(re){}
      }
    }
  }
  x=targetDir;
  a.__ptLogParent=parentDir;
  a.__ptLogName=targetDir.name||cleanName;
  await $("dirHandle",targetDir);
  await $("dirParentHandle",parentDir);
  await $("logFolderName",a.__ptLogName);
  return targetDir;
}
async function renameExistingPtLog(newName){
  var cleanName=sanitizeFolderName(newName);
  if(!x||!a.__ptLogParent)return !1;
  var perm="granted";
  if(typeof a.__ptLogParent.queryPermission==="function"){
    perm=await a.__ptLogParent.queryPermission({mode:"readwrite"});
    if(perm!=="granted"&&typeof a.__ptLogParent.requestPermission==="function"){
      perm=await a.__ptLogParent.requestPermission({mode:"readwrite"});
    }
  }
  if(perm!=="granted")throw new Error("Permission denied");
  var oldDir=x,oldName=oldDir.name||a.__ptLogName||"PT Log";
  if(!(await verifyDirAlive(oldDir)))throw Object.assign(new Error("Directory not found"),{name:"NotFoundError"});
  if(oldName===cleanName){
    a.__ptLogName=cleanName;
    await $("logFolderName",cleanName);
    return !0;
  }
  var newDir=await a.__ptLogParent.getDirectoryHandle(cleanName,{create:!0});
  await copyDirFiles(oldDir,newDir);
  try{
    if(oldName&&oldName!==newDir.name){
      await a.__ptLogParent.removeEntry(oldName,{recursive:!0});
    }
  }catch(re){}
  x=newDir;
  a.__ptLogName=newDir.name||cleanName;
  await $("dirHandle",newDir);
  await $("logFolderName",a.__ptLogName);
  return !0;
}
function saveManualFile(fileName,content,mime,btnEl,idleLabel,fallbackDownload){
  var doneFlash=function(txt){
    if(btnEl){
      btnEl.textContent=txt;
      setTimeout(function(){btnEl.textContent=idleLabel;},1500);
    }
  };
  if(!x||typeof a.showDirectoryPicker!="function"){
    fallbackDownload(fileName,content,mime);
    doneFlash("Saved!");
    return;
  }
  (async function(){
    try{
      var perm="granted";
      if(typeof x.queryPermission=="function"){
        perm=await x.queryPermission({mode:"readwrite"});
        if(perm!=="granted"&&typeof x.requestPermission=="function"){
          perm=await x.requestPermission({mode:"readwrite"});
        }
      }
      if(perm!=="granted"){
        fallbackDownload(fileName,content,mime);
        doneFlash("Saved!");
        return;
      }
      if(!(await verifyDirAlive(x))){
        clearMissingPtLog();
        openPtLogModal("No PT Log folder found to write to. Choose a new location and folder name.","PT Log",{fileName:fileName,content:content,mime:mime,btnEl:btnEl,idleLabel:idleLabel});
        return;
      }
      await Q(x,fileName,content);
      doneFlash("Saved!");
    }catch(err){
      if(isMissingDirErr(err)){
        clearMissingPtLog();
        openPtLogModal("No PT Log folder found to write to. Choose a new location and folder name.","PT Log",{fileName:fileName,content:content,mime:mime,btnEl:btnEl,idleLabel:idleLabel});
        return;
      }
      fallbackDownload(fileName,content,mime);
      doneFlash("Saved!");
    }
  })();
}
function openPtLogModal(noticeMsg,defaultName,pendingFile){
  var prevLog=c("pt-fo-log-popup");prevLog&&prevLog.remove();
  var prevAdd=c("pt-fo-add-popup");prevAdd&&prevAdd.remove();
  var prevConfirm=c("pt-fo-confirm-popup");prevConfirm&&prevConfirm.remove();
  var th=T(),curName=defaultName||a.__ptLogName||(x&&x.name)||"PT Log";
  var o=310,s=Math.max(12,a.innerWidth-o-22),g=68,p=J("div");
  p.id="pt-fo-log-popup";
  p.style.cssText="position:fixed;left:"+s+"px;top:"+g+"px;width:"+o+"px;background:"+th.bgColor+";border:2px solid "+th.borderColor+";border-radius:12px;padding:12px 14px;box-shadow:0 12px 36px rgba(0,0,0,0.85);color:"+th.textColor+";z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;";
  var closePopup=function(){p.remove();u.removeEventListener("mousedown",outsideHandler,!0);};
  var outsideHandler=function(ev){p.contains(ev.target)||closePopup();};
  setTimeout(function(){u.addEventListener("mousedown",outsideHandler,!0);},50);
  var canRenameInPlace=Boolean(x&&a.__ptLogParent);
  var statusLine=noticeMsg
    ?'<div id="pt-fo-log-status" style="font-size:11px;color:#fbbf24;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);border-radius:7px;padding:6px 8px;margin-bottom:8px;line-height:1.35;">'+H(noticeMsg)+'</div>'
    :'<div id="pt-fo-log-status" style="font-size:11px;color:'+th.textColor+';opacity:0.85;margin-bottom:8px;">'+(x?"Current folder: <strong>"+H(a.__ptLogName||x.name||"PT Log")+"</strong>":"Choose a location and folder name (saves saved-friends.json).")+'</div>';
  var manualRow=x
    ?'<div style="margin-top:10px;padding-top:8px;border-top:1px solid '+th.borderColor+';display:flex;flex-direction:column;gap:5px;">'+
        '<div style="font-size:10px;color:'+th.textColor+';opacity:0.75;font-weight:bold;">Manual Saves to Folder:</div>'+
        '<div style="display:flex;flex-wrap:wrap;gap:4px;">'+
          '<button type="button" data-pt-manual-save="captured-friends.json" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:3px 6px;border-radius:5px;font-size:10px;cursor:pointer;">captured-friends.json</button>'+
          '<button type="button" data-pt-manual-save="captured-friends.txt" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:3px 6px;border-radius:5px;font-size:10px;cursor:pointer;">captured-friends.txt</button>'+
          '<button type="button" data-pt-manual-save="saved-friends.txt" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:3px 6px;border-radius:5px;font-size:10px;cursor:pointer;">saved-friends.txt</button>'+
        '</div>'+
      '</div>'
    :"";
  p.innerHTML=
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
      '<span style="font-size:13px;font-weight:bold;color:'+th.textColor+';display:flex;align-items:center;gap:6px;"><span>&#128193;</span> '+(x?"Move / Rename PT Log":"Set PT Log Location")+'</span>'+
      '<button id="pt-fo-log-close" style="background:transparent;border:none;color:'+th.textColor+';opacity:0.75;font-size:14px;cursor:pointer;padding:0;line-height:1;" title="Close">\\u2715</button>'+
    '</div>'+
    statusLine+
    '<div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;">'+
      '<label style="font-size:10px;color:'+th.textColor+';opacity:0.85;font-weight:bold;">Folder Name:</label>'+
      '<input id="pt-fo-log-name" type="text" value="'+H(curName)+'" placeholder="PT Log" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:5px 8px;border-radius:6px;font-size:12px;outline:none;" />'+
    '</div>'+
    '<div style="display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap;">'+
      '<button type="button" id="pt-fo-log-cancel" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:5px 10px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Cancel</button>'+
      (canRenameInPlace?'<button type="button" id="pt-fo-log-rename" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:5px 10px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Rename</button>':"")+
      '<button type="button" id="pt-fo-log-pick" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">'+(x?"Move Location":"Choose Location & Save")+'</button>'+
    '</div>'+
    manualRow;
  (u.body||u.documentElement).appendChild(p);
  var cl=c("pt-fo-log-close"),ca=c("pt-fo-log-cancel"),nmIn=c("pt-fo-log-name"),renBtn=c("pt-fo-log-rename"),pickBtn=c("pt-fo-log-pick"),stEl=c("pt-fo-log-status");
  cl&&(cl.onclick=closePopup);
  ca&&(ca.onclick=closePopup);
  renBtn&&(renBtn.onclick=function(){
    var targetNm=sanitizeFolderName(nmIn?nmIn.value:"PT Log");
    renBtn.disabled=!0;
    renBtn.textContent="Renaming...";
    renameExistingPtLog(targetNm).then(function(){
      O=!0;
      F(!0);
      L();
      closePopup();
    }).catch(function(err){
      renBtn.disabled=!1;
      renBtn.textContent="Rename";
      if(isMissingDirErr(err)){
        clearMissingPtLog();
        if(stEl){stEl.style.color="#fbbf24";stEl.textContent="Previous folder was deleted. Choose a new location below.";}
      }else if(stEl){
        stEl.style.color="#f87171";stEl.textContent="Could not rename in place. Try Move Location.";
      }
    });
  });
  pickBtn&&(pickBtn.onclick=function(){
    var targetNm=sanitizeFolderName(nmIn?nmIn.value:"PT Log");
    var wasLinked=Boolean(x);
    bt(targetNm,wasLinked).then(function(dir){
      if(!dir)return;
      if(pendingFile&&pendingFile.fileName){
        Q(dir,pendingFile.fileName,pendingFile.content).then(function(){
          if(pendingFile.btnEl){
            pendingFile.btnEl.textContent="Saved!";
            setTimeout(function(){pendingFile.btnEl.textContent=pendingFile.idleLabel;},1500);
          }
        }).catch(function(){});
      }
      O=!0;
      F(!0);
      L();
      closePopup();
    }).catch(function(err){
      if(err&&err.name==="AbortError")return;
      if(stEl){stEl.style.color="#f87171";stEl.textContent="Could not open selected location. Please try again.";}
    });
  });
  var mBtns=p.querySelectorAll("button[data-pt-manual-save]");
  for(var mi=0;mi<mBtns.length;mi++){
    mBtns[mi].onclick=function(ev){
      var fKey=ev.currentTarget.getAttribute("data-pt-manual-save"),btnRef=ev.currentTarget,d=M();
      var map={
        "captured-friends.json":{c:d.friendsJson,m:"application/json"},
        "captured-friends.txt":{c:d.friendsTxt,m:"text/plain"},
        "saved-friends.txt":{c:d.savedTxt,m:"text/plain"}
      };
      var entry=map[fKey];
      if(!entry)return;
      saveManualFile(fKey,entry.c,entry.m,btnRef,fKey,function(){});
    };
  }
}
function F(t){
  if(!(I||!x)&&!(!t&&!O)&&!(!t&&a.__ptAF.length===0)){
    var e=M();
    I=!0;
    (async function(){
      try{
        var n="granted";
        if(typeof x.queryPermission=="function"&&(n=await x.queryPermission({mode:"readwrite"})),n!=="granted"&&t&&typeof x.requestPermission=="function"&&(n=await x.requestPermission({mode:"readwrite"})),n!=="granted"){I=!1;L();return;}
        if(!(await verifyDirAlive(x))){
          I=!1;
          clearMissingPtLog();
          if(t){
            openPtLogModal("No PT Log folder found to write to. Choose a new location and folder name.","PT Log",null);
          }
          return;
        }
        await Q(x,"saved-friends.json",e.savedJson);
        O=!1;I=!1;
        t?(N("Saved!","#059669"),setTimeout(L,1500)):L();
      }catch(err){
        I=!1;
        if(isMissingDirErr(err)){
          clearMissingPtLog();
          if(t){
            openPtLogModal("No PT Log folder found to write to. Choose a new location and folder name.","PT Log",null);
          }
          return;
        }
        t&&(N("Err","#dc2626"),setTimeout(L,2000));
      }
    })();
  }
}
function syncRegisteredPonies(){
  var syncUrl=CFG.registeredPoniesUrl+(CFG.syncToken?"?token="+encodeURIComponent(CFG.syncToken)+(isLoggedInPonyTown()?"&ptLoggedIn=1":""):"");
  fetch(syncUrl,{method:"GET",mode:"cors"}).then(function(res){
    if(!res.ok)throw new Error("HTTP "+res.status);
    return res.json();
  }).then(function(data){
    if(!data)return;
    if(typeof data.todayStr==="string"&&data.todayStr){
      a.__ptServerToday=data.todayStr;
    }
    if(Array.isArray(data.ponies)){
      indexRegistered(data.ponies);
      $("registeredPonies",a.__ptRP);
    }
    if(Array.isArray(data.connectedPonyIds)){
      indexConnected(data.connectedPonyIds);
      $("connectedPonies",a.__ptCP);
      syncConnectedPoniesToFriendsList(data.connectedPonyIds);
    }
    if(data.dailyFreeGifts&&typeof data.dailyFreeGifts==="object"){
      mergeDailyGifts(data.dailyFreeGifts);
      $("dailyFreeGifts",a.__ptGF);
    }
    if(data.theme&&typeof data.theme==="object"){
      applyTheme(data.theme);
    }
    syncSavedFriendsToPonyNetwork();
    if(Array.isArray(data.onlinePonyIds)){
      var nextOnline={};
      for(var oi=0;oi<data.onlinePonyIds.length;oi++){
        var opid=data.onlinePonyIds[oi];
        if(opid){nextOnline[opid]=!0;}
        var orp=opid&&a.__ptRPById?a.__ptRPById[opid]:null;
        if(orp&&isConnectedPony(orp)&&orp.id!==CFG.sourcePonyId){
          notifyFriendLogin(orp.name,"Online on Pony Network","network");
        }
      }
      a.__ptOP=nextOnline;
    }
    var l=c("pt-friends-only-modal");
    if(l&&l.style.display!=="none"){
      var le=c("pt-fo-list-items"),atBottom=q(le),fromBottom=le?le.scrollHeight-le.scrollTop:0;
      w();
      if(le&&!atBottom){le.scrollTop=Math.max(0,le.scrollHeight-fromBottom);z=!1;C=le.scrollTop;}
    }
  }).catch(function(){
    if(!CFG.firestoreProjectId)return;
    var fUrl="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(CFG.firestoreProjectId)+"/databases/"+encodeURIComponent(CFG.firestoreDbId||"(default)")+"/documents/ponies?pageSize=500"+(CFG.firestoreApiKey?"&key="+encodeURIComponent(CFG.firestoreApiKey):"");
    fetch(fUrl).then(function(r){return r.ok?r.json():null;}).then(function(d){
      if(!d||!Array.isArray(d.documents))return;
      var parsed=[];
      for(var i=0;i<d.documents.length;i++){
        var docItem=d.documents[i],fields=docItem.fields||{};
        var pid=(fields.id&&fields.id.stringValue)||(docItem.name||"").split("/").pop()||"";
        var pname=(fields.name&&fields.name.stringValue)||"";
        if(pid&&pname)parsed.push({id:pid,name:pname});
      }
      indexRegistered(parsed);
      $("registeredPonies",a.__ptRP);
      if(a.__ptCP){syncConnectedPoniesToFriendsList(Object.keys(a.__ptCP));}
      syncSavedFriendsToPonyNetwork();
      var l=c("pt-friends-only-modal");
      if(l&&l.style.display!=="none"){
        var le=c("pt-fo-list-items"),atBottom=q(le),fromBottom=le?le.scrollHeight-le.scrollTop:0;
        w();
        if(le&&!atBottom){le.scrollTop=Math.max(0,le.scrollHeight-fromBottom);z=!1;C=le.scrollTop;}
      }
    }).catch(function(){});
  });
}
function refreshGiftButtonsInDom(targetId){
  if(!targetId)return;
  var th=T(),rp={id:targetId,name:""};
  var gifted=hasGiftedToday(rp),busy=Boolean(a.__ptGFInFlight[targetId]);
  var cdInfo=getDailyGiftCooldownInfo();
  var btns=u.querySelectorAll('button[data-gift-pony]');
  for(var i=0;i<btns.length;i++){
    var btn=btns[i];
    if(btn.getAttribute("data-gift-pony")!==targetId)continue;
    if(gifted){
      btn.disabled=!0;
      btn.innerHTML="\\u23F3 Cooldown";
      btn.style.background=th.bgColor;
      btn.style.color=th.textColor;
      btn.style.opacity="0.55";
      btn.style.cursor="not-allowed";
      btn.title=cdInfo.title;
    }else if(busy){
      btn.disabled=!0;
      btn.textContent="...";
      btn.style.background=th.buttonColor;
      btn.style.color=th.buttonTextColor;
      btn.style.opacity="0.75";
      btn.style.cursor="wait";
      btn.title="Sending free gift...";
    }else{
      btn.disabled=!1;
      btn.textContent="\\u{1F381} Gift";
      btn.style.background=th.buttonColor;
      btn.style.color=th.buttonTextColor;
      btn.style.opacity="1";
      btn.style.cursor="pointer";
      btn.title="Send +100 Free Daily Gift";
    }
  }
}
function sendFreeGift(rp,onDone){
  if(!canGiftPony(rp)){
    onDone&&onDone({error:!0});
    return;
  }
  if(hasGiftedToday(rp)){
    refreshGiftButtonsInDom(rp.id);
    onDone&&onDone({alreadySent:!0,dateStr:todayStr()});
    return;
  }
  if(a.__ptGFInFlight[rp.id])return;
  a.__ptGFInFlight[rp.id]=!0;
  refreshGiftButtonsInDom(rp.id);
  var finishUi=function(resData){
    delete a.__ptGFInFlight[rp.id];
    refreshGiftButtonsInDom(rp.id);
    onDone&&onDone(resData);
  };
  try{
    fetch(CFG.sendFreeGiftUrl,{
      method:"POST",
      mode:"cors",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        token:CFG.syncToken,
        sourcePonyId:CFG.sourcePonyId,
        targetPonyId:rp.id,
        username:rp.name,
        dateStr:todayStr()
      }),
      keepalive:!0
    }).then(function(res){
      return res.json().catch(function(){return null;}).then(function(data){
        return{ok:res.ok,data:data};
      });
    }).then(function(wrap){
      var d=wrap&&wrap.data;
      if(d&&(d.todayStr||d.dateStr)){a.__ptServerToday=d.todayStr||d.dateStr;}
      if(d&&(d.ok||d.alreadySent)){
        a.__ptGF[giftKey(rp.id)]=d.dateStr||todayStr();
        d.dailyFreeGifts&&mergeDailyGifts(d.dailyFreeGifts);
        $("dailyFreeGifts",a.__ptGF);
        finishUi(d);
        return;
      }
      finishUi({error:!0});
    }).catch(function(){
      finishUi({error:!0});
    });
  }catch(err){
    finishUi({error:!0});
  }
}
function sendFriendSync(username,rp,color){
  if(!CFG.syncToken||!rp||!rp.id)return;
  var payload={
    token:CFG.syncToken,
    sourcePonyId:CFG.sourcePonyId||"",
    username:username,
    targetPonyId:rp.id,
    color:color||"#ec4899",
    timestamp:Date.now()
  };
  if(rp.id){
    a.__ptCP[rp.id]=!0;
    $("connectedPonies",a.__ptCP);
  }
  var scheduleRefresh=function(){
    setTimeout(syncRegisteredPonies,2000);
    setTimeout(syncRegisteredPonies,5000);
  };
  try{
    fetch(K,{
      method:"POST",
      mode:"cors",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload),
      keepalive:!0
    }).then(function(res){
      if(!res.ok)throw new Error("sync");
      scheduleRefresh();
    }).catch(function(){
      try{
        var img=new Image();
        img.src=K+"?token="+encodeURIComponent(CFG.syncToken)+"&username="+encodeURIComponent(username)+"&targetPonyId="+encodeURIComponent(rp.id)+"&color="+encodeURIComponent(color||"#ec4899")+"&timestamp="+Date.now();
        scheduleRefresh();
      }catch(e){}
    });
  }catch(err){
    try{
      var img2=new Image();
      img2.src=K+"?token="+encodeURIComponent(CFG.syncToken)+"&username="+encodeURIComponent(username)+"&targetPonyId="+encodeURIComponent(rp.id)+"&color="+encodeURIComponent(color||"#ec4899")+"&timestamp="+Date.now();
      scheduleRefresh();
    }catch(e){}
  }
}
function sendFriendRemoveSync(username,rp){
  if(!CFG.syncToken||!CFG.removeFriendUrl)return;
  var targetId=rp?rp.id:"";
  var payload={
    token:CFG.syncToken,
    sourcePonyId:CFG.sourcePonyId||"",
    username:username,
    targetPonyId:targetId,
    timestamp:Date.now()
  };
  try{
    fetch(CFG.removeFriendUrl,{
      method:"POST",
      mode:"cors",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload),
      keepalive:!0
    }).catch(function(){
      try{
        var img=new Image();
        img.src=CFG.removeFriendUrl+"?token="+encodeURIComponent(CFG.syncToken)+"&username="+encodeURIComponent(username)+"&targetPonyId="+encodeURIComponent(targetId)+"&timestamp="+Date.now();
      }catch(e){}
    });
  }catch(err){}
}
function syncNotifPanelInputs(){
  var ns=getNotifSettings();
  var en=c("pt-fo-ns-enabled"),ch=c("pt-fo-ns-chat"),nw=c("pt-fo-ns-network"),dur=c("pt-fo-ns-dur"),durVal=c("pt-fo-ns-dur-val"),snd=c("pt-fo-ns-sound"),vol=c("pt-fo-ns-vol"),volVal=c("pt-fo-ns-vol-val"),typ=c("pt-fo-ns-type");
  if(en)en.checked=ns.enabled;
  if(ch)ch.checked=ns.notifyChat;
  if(nw)nw.checked=ns.notifyNetwork;
  if(dur)dur.value=String(ns.duration);
  if(durVal)durVal.textContent=ns.duration.toFixed(1)+"s";
  if(snd)snd.checked=ns.soundEnabled;
  var vp=Math.round(ns.soundVolume*100);
  if(vol)vol.value=String(vp);
  if(volVal)volVal.textContent=vp+"%";
  if(typ)typ.value=ns.soundType;
}
function dt(){
  Promise.all([Y("friends"),Y("dirHandle"),Y("addedFriends"),Y("highlightedFriends"),Y("registeredPonies"),Y("connectedPonies"),Y("dailyFreeGifts"),Y("notifSettings"),Y("notifiedToday"),Y("removedPonies"),Y("dirParentHandle"),Y("logFolderName")]).then(function(t){
    var e=Array.isArray(t[0])?t[0]:null;
    if(t[1]&&(x=t[1]),t[10]&&(a.__ptLogParent=t[10]),typeof t[11]==="string"&&t[11].trim()&&(a.__ptLogName=t[11].trim()),x&&!a.__ptLogName&&x.name&&(a.__ptLogName=x.name),t[2]&&Array.isArray(t[2])&&(a.__ptAF=t[2]),t[3]&&typeof t[3]=="object"&&(a.__ptHF=t[3]),t[4]&&typeof t[4]=="object"){
      var keys=Object.keys(t[4]);
      for(var idx=0;idx<keys.length;idx++){
        var kname=keys[idx],rpItem=t[4][kname];
        if(rpItem&&rpItem.id){
          if(!a.__ptRP[kname]){a.__ptRP[kname]=rpItem;}
          if(!a.__ptRPById[rpItem.id]){a.__ptRPById[rpItem.id]=rpItem;}
        }
      }
    }
    if(t[5]&&typeof t[5]=="object"){
      var ckeys=Object.keys(t[5]);
      for(var cidx=0;cidx<ckeys.length;cidx++){
        var cpid=ckeys[cidx];
        if(!a.__ptCP[cpid]&&t[5][cpid]){a.__ptCP[cpid]=!0;}
      }
    }
    if(t[6]&&typeof t[6]=="object"){
      mergeDailyGifts(t[6]);
    }
    if(t[7]&&typeof t[7]=="object"){
      a.__ptNS=t[7];
      a.__ptNS=getNotifSettings();
    }
    if(t[8]&&typeof t[8]=="object"){
      var td=todayStr(),cleanedNt={},ntKeys=Object.keys(t[8]);
      for(var nti=0;nti<ntKeys.length;nti++){
        var nk=ntKeys[nti];
        if(t[8][nk]===td){cleanedNt[nk]=td;}
      }
      a.__ptNT=cleanedNt;
    }
    if(t[9]&&Array.isArray(t[9])){
      a.__ptRemovedPonies=new Set(t[9]);
    }
    mergeDailyGifts(CFG.dailyFreeGifts);
    if(e&&e.length>0){
      for(var n=a.__ptCF.slice(),r=0;r<e.length;r++){
        var i=e[r];
        if(!(!i||!i.username)){
          var o=String(i.username).toLowerCase();
          U.has(o)||(U.add(o),n.push(i));
        }
      }
      a.__ptCF=n;
    }
    a.__ptIDBReady=!0;
    syncConnectedPoniesToFriendsList(CFG.connectedPonyIds);
    syncSavedFriendsToPonyNetwork();
    syncNotifPanelInputs();
    if(a.__ptCF.length>0||a.__ptAF.length>0){
      O=!0;
      var l=c("pt-friends-only-modal");
      l&&l.style.display!=="none"?w():(k=!1,P.length=0);
      setTimeout(function(){F(!1);},4000);
    }
    L();
    nt();
    ot();
    syncRegisteredPonies();
  }).catch(function(){
    a.__ptIDBReady=!0;
    ot();
    syncRegisteredPonies();
  });
}
function H(t){
  return String(t||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function E(t){
  if(!t)return"";
  var e=String(t).trim();
  e=e.replace(/^\\[(party|whisper|guild|say|system|pm|to\\s+[^\\]]+|from\\s+[^\\]]+)\\]\\s*/i,"");
  e=e.replace(/^\\((party|whisper|guild|say|system|pm)\\)\\s*/i,"");
  e=e.replace(/^\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:AM|PM|am|pm)?\\s*/i,"");
  e.startsWith("[")&&(e=e.slice(1));
  var n=e.indexOf("]:");
  if(n>0)e=e.slice(0,n);
  else if(e.endsWith("]"))e=e.slice(0,-1);
  else{
    var r=e.match(/^([^\\]]+?\\])\\s+[\\s\\S]+/);
    r&&r[1]&&(e=r[1].slice(0,-1));
  }
  e=e.replace(/[:\\s\\-\\u2013\\u2014]+$/,"");
  e=e.replace(/^[:\\s\\-\\u2013\\u2014]+/,"");
  e=e.replace(/\\s+/g," ").trim();
  return e;
}
function confirmRemoveFriendPopup(username,lowerKey,e){
  var prevAdd=c("pt-fo-add-popup");prevAdd&&prevAdd.remove();
  var prevConfirm=c("pt-fo-confirm-popup");prevConfirm&&prevConfirm.remove();
  var th=T();
  var r=e&&typeof e.clientX=="number"?e.clientX:a.innerWidth/2-145,
      i=e&&typeof e.clientY=="number"?e.clientY:a.innerHeight/2-90,
      o=290,l=175,
      s=Math.min(Math.max(12,r-120),Math.max(12,a.innerWidth-o-16)),
      g=Math.min(Math.max(12,i-20),Math.max(12,a.innerHeight-l-16)),
      p=J("div");
  p.id="pt-fo-confirm-popup";
  p.style.cssText="position:fixed;left:"+s+"px;top:"+g+"px;width:"+o+"px;background:"+th.bgColor+";border:2px solid "+th.borderColor+";border-radius:12px;padding:14px;box-shadow:0 12px 36px rgba(0,0,0,0.85);color:"+th.textColor+";z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;";
  var closePopup=function(){p.remove();u.removeEventListener("mousedown",outsideHandler,!0);};
  var outsideHandler=function(ev){p.contains(ev.target)||closePopup();};
  setTimeout(function(){u.addEventListener("mousedown",outsideHandler,!0);},50);

  function renderStepOne(){
    p.innerHTML=
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
        '<span style="font-size:13px;font-weight:bold;color:'+th.textColor+';">Remove Friend (1/2)</span>'+
        '<button id="pt-fo-confirm-close" style="background:transparent;border:none;color:'+th.textColor+';opacity:0.75;font-size:14px;cursor:pointer;padding:0;line-height:1;" title="Close">\\u2715</button>'+
      '</div>'+
      '<div style="font-size:12px;color:'+th.textColor+';opacity:0.9;margin-bottom:14px;line-height:1.4;">Remove <strong>'+H(username)+'</strong> from your Friends list?</div>'+
      '<div style="display:flex;justify-content:flex-end;gap:8px;">'+
        '<button id="pt-fo-confirm-cancel" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Cancel</button>'+
        '<button id="pt-fo-confirm-next" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:5px 14px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Continue</button>'+
      '</div>';
    var cl=c("pt-fo-confirm-close");cl&&(cl.onclick=closePopup);
    var ca=c("pt-fo-confirm-cancel");ca&&(ca.onclick=closePopup);
    var nx=c("pt-fo-confirm-next");nx&&(nx.onclick=function(ev){ev.stopPropagation();renderStepTwo();});
  }

  function renderStepTwo(){
    p.innerHTML=
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
        '<span style="font-size:13px;font-weight:bold;color:#f87171;">Final Confirmation (2/2)</span>'+
        '<button id="pt-fo-confirm-close" style="background:transparent;border:none;color:'+th.textColor+';opacity:0.75;font-size:14px;cursor:pointer;padding:0;line-height:1;" title="Close">\\u2715</button>'+
      '</div>'+
      '<div style="font-size:12px;color:'+th.textColor+';opacity:0.9;margin-bottom:14px;line-height:1.4;">Are you sure you want to permanently remove <strong>'+H(username)+'</strong> from Friends and clear their message highlight?</div>'+
      '<div style="display:flex;justify-content:flex-end;gap:8px;">'+
        '<button id="pt-fo-confirm-cancel" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Cancel</button>'+
        '<button id="pt-fo-confirm-final" style="background:#dc2626;color:#ffffff;border:1px solid #ef4444;padding:5px 14px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Confirm Remove</button>'+
      '</div>';
    var cl=c("pt-fo-confirm-close");cl&&(cl.onclick=closePopup);
    var ca=c("pt-fo-confirm-cancel");ca&&(ca.onclick=closePopup);
    var fn=c("pt-fo-confirm-final");
    fn&&(fn.onclick=function(){
      var rp=findRegisteredPony(username);
      if(rp&&rp.id){
        delete a.__ptCP[rp.id];
        if(a.__ptRemovedPonies){
          a.__ptRemovedPonies.add(rp.id);
          a.__ptRemovedPonies.add(lowerKey);
          $("removedPonies",Array.from(a.__ptRemovedPonies));
        }
        sendFriendRemoveSync(username,rp);
      }else if(a.__ptRemovedPonies){
        a.__ptRemovedPonies.add(lowerKey);
        $("removedPonies",Array.from(a.__ptRemovedPonies));
        sendFriendRemoveSync(username,null);
      }
      a.__ptAF=a.__ptAF.filter(function(item){return normName(item.username)!==lowerKey;});
      delete a.__ptHF[lowerKey];
      A(!0);
      F(!0);
      nt();
      w();
      closePopup();
    });
  }

  u.body.appendChild(p);
  renderStepOne();
}
function ut(t,e){
  var n=c("pt-fo-add-popup");n&&n.remove();
  var cpop=c("pt-fo-confirm-popup");cpop&&cpop.remove();
  var th=T();
  var r=e&&typeof e.clientX=="number"?e.clientX:a.innerWidth/2-145,
      i=e&&typeof e.clientY=="number"?e.clientY:a.innerHeight/2-95,
      o=290,l=220,
      s=Math.min(Math.max(12,r+12),Math.max(12,a.innerWidth-o-16)),
      g=Math.min(Math.max(12,i-20),Math.max(12,a.innerHeight-l-16)),
      p=J("div");
  p.id="pt-fo-add-popup";
  p.style.cssText="position:fixed;left:"+s+"px;top:"+g+"px;width:"+o+"px;background:"+th.bgColor+";border:2px solid "+th.borderColor+";border-radius:12px;padding:12px 14px;box-shadow:0 12px 36px rgba(0,0,0,0.85);color:"+th.textColor+";z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;";
  var f=(t.username||"").toLowerCase(),b=a.__ptHF[f]||t.color||th.buttonColor||"#ec4899";
  var rp=findRegisteredPony(t.username);
  var connected=isConnectedPony(rp);
  var canAutoConnect=Boolean(rp&&rp.id&&CFG.syncToken&&CFG.sourcePonyId&&rp.id!==CFG.sourcePonyId&&!connected);
  var canGift=canGiftPony(rp);
  var giftedToday=hasGiftedToday(rp);
  var giftBusy=Boolean(rp&&a.__ptGFInFlight[rp.id]);
  var presenceDot=renderPresenceDot(rp);
  var regBanner="";
  if(rp){
    var cdInfo=getDailyGiftCooldownInfo();
    var popupGiftRow=canGift
      ?'<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:2px;">'+
          '<button type="button" id="pt-fo-popup-gift" '+(giftedToday||giftBusy?"disabled":"")+' style="background:'+(giftedToday?th.bgColor:th.buttonColor)+';color:'+(giftedToday?th.textColor:th.buttonTextColor)+';border:1px solid '+th.borderColor+';opacity:'+(giftedToday?"0.6":"1")+';padding:3px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:'+(giftedToday?"not-allowed":giftBusy?"wait":"pointer")+';white-space:nowrap;" title="'+(giftedToday?H(cdInfo.title):"Send +100 Free Daily Gift")+'">'+(giftedToday?"\\u23F3 Cooldown ("+cdInfo.timeStr+")":giftBusy?"Sending...":"\\u{1F381} Send +100 Free Gift")+'</button>'+
          '<span id="pt-fo-popup-gift-msg" style="font-size:10px;color:'+th.textColor+';opacity:0.8;">'+(giftedToday?"Resets in "+cdInfo.timeStr:"")+'</span>'+
        '</div>'
      :"";
    regBanner=
      '<div style="font-size:11px;color:'+th.textColor+';margin-bottom:8px;display:flex;flex-direction:column;gap:6px;background:rgba(16,185,129,0.12);border:1px solid '+(connected?"rgba(34,197,94,0.5)":"rgba(16,185,129,0.35)")+';padding:6px 8px;border-radius:8px;">'+
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">'+
          '<span style="display:flex;align-items:center;gap:6px;color:'+(connected?(isPonyOnline(rp)?"#4ade80":"#94a3b8"):"#34d399")+';font-weight:bold;">'+presenceDot+'<span>'+(connected?(isPonyOnline(rp)?"Online on Pony Network":"Offline on Pony Network"):"Registered Pony: "+H(rp.name))+'</span></span>'+
          '<a id="pt-fo-popup-profile" href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" style="color:'+th.textColor+';font-weight:bold;text-decoration:underline;white-space:nowrap;">Profile</a>'+
        '</div>'+
        (!connected
          ?'<div style="font-size:10px;color:#34d399;opacity:0.95;display:flex;align-items:center;gap:4px;"><span>&#10003;</span><span>Will also be added on Pony Network</span></div>'
          :"")+
        popupGiftRow+
      '</div>';
  }
  p.innerHTML=
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
      '<span style="font-size:13px;font-weight:bold;color:'+th.textColor+';display:flex;align-items:center;gap:6px;"><span>\\u{1F984}</span> Add Friend</span>'+
      '<button id="pt-fo-popup-close-x" style="background:transparent;border:none;color:'+th.textColor+';opacity:0.75;font-size:14px;cursor:pointer;padding:0;line-height:1;" title="Close">\\u2715</button>'+
    '</div>'+
    '<div style="font-size:12px;color:'+th.textColor+';opacity:0.9;margin-bottom:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Add <strong>'+H(t.username)+'</strong> to Friends?</div>'+
    regBanner+
    '<div style="display:flex;align-items:center;justify-content:space-between;background:'+th.bgColor+';border:1px solid '+th.borderColor+';padding:6px 10px;border-radius:8px;margin-bottom:12px;">'+
      '<label style="font-size:11px;color:'+th.textColor+';opacity:0.85;font-weight:bold;">Highlight Color:</label>'+
      '<input type="color" id="pt-fo-popup-color" value="'+b+'" style="width:36px;height:24px;border:none;background:transparent;cursor:pointer;padding:0;" />'+
    '</div>'+
    '<div style="display:flex;justify-content:flex-end;gap:8px;">'+
      '<button id="pt-fo-popup-cancel" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Cancel</button>'+
      '<button id="pt-fo-popup-confirm" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:5px 14px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Add Friend</button>'+
    '</div>';
  u.body.appendChild(p);
  var d=function(){p.remove();u.removeEventListener("mousedown",m,!0);},
      m=function(ev){p.contains(ev.target)||d();};
  setTimeout(function(){u.addEventListener("mousedown",m,!0);},50);
  var v=c("pt-fo-popup-close-x");v&&(v.onclick=d);
  var y=c("pt-fo-popup-cancel");y&&(y.onclick=d);
  var prof=c("pt-fo-popup-profile");
  prof&&(prof.onclick=function(ev){ev.stopPropagation();});
  var pgift=c("pt-fo-popup-gift"),pgmsg=c("pt-fo-popup-gift-msg");
  if(pgift&&rp){
    pgift.onclick=function(ev){
      ev.stopPropagation();
      if(hasGiftedToday(rp)||a.__ptGFInFlight[rp.id])return;
      pgift.disabled=!0;
      pgift.textContent="Sending...";
      if(pgmsg){pgmsg.textContent="";}
      sendFreeGift(rp,function(res){
        var liveBtn=c("pt-fo-popup-gift"),liveMsg=c("pt-fo-popup-gift-msg");
        if(!liveBtn)return;
        var liveCd=getDailyGiftCooldownInfo();
        if(res&&res.ok){
          liveBtn.disabled=!0;
          liveBtn.innerHTML="\\u23F3 Cooldown ("+liveCd.timeStr+")";
          liveBtn.style.background=th.bgColor;
          liveBtn.style.color=th.textColor;
          liveBtn.style.opacity="0.6";
          liveBtn.style.cursor="not-allowed";
          liveBtn.title=liveCd.title;
          liveMsg&&(liveMsg.textContent="+100 Love sent!");
        }else if(res&&res.alreadySent){
          liveBtn.disabled=!0;
          liveBtn.innerHTML="\\u23F3 Cooldown ("+liveCd.timeStr+")";
          liveBtn.style.background=th.bgColor;
          liveBtn.style.color=th.textColor;
          liveBtn.style.opacity="0.6";
          liveBtn.style.cursor="not-allowed";
          liveBtn.title=liveCd.title;
          liveMsg&&(liveMsg.textContent="Cooldown: "+liveCd.timeStr);
        }else{
          liveBtn.disabled=!1;
          liveBtn.textContent="\\u{1F381} Retry Free Gift";
          liveBtn.style.cursor="pointer";
          liveMsg&&(liveMsg.textContent="Retry");
        }
      });
    };
  }
  var R=c("pt-fo-popup-confirm");
  R&&(R.onclick=function(){
    var col=c("pt-fo-popup-color"),st=col?col.value:(th.buttonColor||"#ec4899"),vt=!1;
    for(var W=0;W<a.__ptAF.length;W++){
      if(a.__ptAF[W].username.toLowerCase()===f){a.__ptAF[W].color=st;vt=!0;break;}
    }
    vt||a.__ptAF.unshift({username:t.username,color:st,timestamp:Date.now()});
    a.__ptHF[f]=st;
    if(a.__ptRemovedPonies){
      if(rp&&rp.id){a.__ptRemovedPonies.delete(rp.id);}
      a.__ptRemovedPonies.delete(f);
      $("removedPonies",Array.from(a.__ptRemovedPonies));
    }
    if(rp&&rp.id&&(!CFG.sourcePonyId||rp.id!==CFG.sourcePonyId)&&!connected){
      sendFriendSync(t.username,rp,st);
    }
    syncSavedFriendsToPonyNetwork();
    A(!0);
    F(!0);
    d();
    (h==="friends"||h==="all")&&w();
    nt();
  });
}
function nt(){
  for(var t=u.querySelectorAll(".chat-line, [class*='chat-line'], .chat-message"),e=0;e<t.length;e++){
    var n=t[e];
    var r=n.querySelector(".chat-line-name-content, .chat-line-name, .chat-line-author, [class*='chat-line-name']");
    if(!r)continue;
    var i=(r.textContent||"").trim(),o=E(i).toLowerCase();
    var l=o&&a.__ptHF[o]?a.__ptHF[o]:"";
    var prev=n.getAttribute("data-pt-highlighted-color")||"";
    if(l){
      if(prev!==l){
        n.style.borderLeft="4px solid "+l;
        r.style.color=l;
        r.style.fontWeight="bold";
        n.setAttribute("data-pt-highlighted","1");
        n.setAttribute("data-pt-highlighted-color",l);
      }
    }else if(n.getAttribute("data-pt-highlighted")==="1"){
      n.style.borderLeft="";
      r.style.color="";
      r.style.fontWeight="";
      n.removeAttribute("data-pt-highlighted");
      n.removeAttribute("data-pt-highlighted-color");
    }
  }
}
function rt(t,e,n){
  var r=E(t);
  if(!(!r||r.length<1||r.length>50)){
    var i=r.toLowerCase();
    if(!(i.includes("rejoined")||mt.has(i))){
      notifyFriendLogin(r,"Spoke in chat ("+(n||"say")+")","chat");
      if(!U.has(i)){
        U.add(i);
        var o={username:r,timestamp:Date.now(),channel:n||"say",source:"pony.town"};
        a.__ptCF.unshift(o);
        A(!1);
        ft(o);
      }
    }
  }
}
function V(t){
  if(!t)return"";
  if(t.nodeType===3)return t.nodeValue||"";
  if(t.nodeType===1){
    var e=t.tagName?t.tagName.toLowerCase():"";
    if(e==="img"||e==="svg"){
      var n=t.getAttribute&&(t.getAttribute("aria-label")||t.getAttribute("alt")||t.getAttribute("title"))||"";
      if(n&&n.trim())return n.trim();
      if(e==="img")return"";
    }
    var r="",i=t.childNodes;
    if(i&&i.length>0)for(var o=0;o<i.length;o++)r+=V(i[o]);
    else r=t.textContent||t.innerText||"";
    return r;
  }
  return"";
}
function Z(t){
  if(!(!t||t.nodeType!==1)&&!(t.id&&t.id.startsWith("pt-"))&&!(t.closest&&t.closest("#pt-friends-only-hud, #pt-friends-only-modal, #pt-fo-add-popup, #pt-fo-confirm-popup, #pt-fo-log-popup, #pt-fo-toast-wrap"))){
    t.matches&&t.matches(".chat-line-name-content, .chat-line-name, .chat-line-author, [class*='chat-line-name']")&&t.closest&&(t=t.closest(".chat-line, .chat-message")||t);
    var e=V(t).trim();
    if(!(!e||e.length>500)&&!(e.includes("rejoined")&&!e.includes("["))&&!e.startsWith("---")){
      var n="say",r=e.toLowerCase();
      r.includes("[party]")||r.includes("(party)")?n="party":r.includes("[whisper")||r.includes("(whisper)")?n="whisper":(r.includes("[guild]")||r.includes("(guild)"))&&(n="guild");
      var i=null;
      if(t.matches&&t.matches(".chat-line-name-content, .chat-line-name, .chat-line-author, [class*='chat-line-name']")?i=t:t.querySelector&&(i=t.querySelector(".chat-line-name-content, .chat-line-name, .chat-line-author, [class*='chat-line-name']")),i){
        var o=V(i).trim(),l=E(o);
        if(l.length>0&&l.length<=40){
          var s=e.startsWith(o)?e.slice(o.length):e.replace(o,"");
          s=s.replace(/^[:\\]\\s]+/,"").trim();
          var g=e.match(/(\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:AM|PM|am|pm)?)/i),p=g?g[1].trim():"";
          if(p&&s.startsWith(p)&&(s=s.slice(p.length).trim()),s.length>0){rt(l,s,n);return;}
        }
      }
      var f=e.match(/(?:\\[(?:party|whisper|guild|say|system|pm)\\]\\s*)?(\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:AM|PM|am|pm)?)\\s*\\[(.*)/i);
      if(f){
        var b="["+f[2],d=b.indexOf("]");
        if(d>0){
          var m=b.slice(0,d),v=E(m),y=b.slice(d+1).trim();
          v.length>0&&v.length<=40&&y.length>0&&rt(v,y,n);
        }
      }
    }
  }
}
function ot(){
  for(var t=u.querySelectorAll(".chat-line, [class*='chat-line'], .chat-message"),e=0;e<t.length;e++)Z(t[e]);
}
function it(t,e){
  if(!(!t||!e)){
    e.style.cursor="move";
    var n=0,r=0,i=0,o=0;
    e.onmousedown=function(l){
      l.target.tagName==="BUTTON"||l.target.tagName==="INPUT"||l.target.tagName==="A"||(l.preventDefault(),i=l.clientX,o=l.clientY,
      u.onmousemove=function(s){
        s.preventDefault();n=i-s.clientX;r=o-s.clientY;i=s.clientX;o=s.clientY;
        t.style.top=Math.max(0,t.offsetTop-r)+"px";
        t.style.left=Math.max(0,t.offsetLeft-n)+"px";
        t.style.right="auto";t.style.bottom="auto";
      },
      u.onmouseup=function(){u.onmousemove=null;u.onmouseup=null;});
    };
  }
}
function q(t){return t?t.scrollHeight-t.scrollTop-t.clientHeight<=35:!0;}
function D(t){
  var e=c("pt-fo-search"),n=e?e.value.toLowerCase().trim():"";
  return n?t.username.toLowerCase().includes(n)||(t.channel&&t.channel.toLowerCase().includes(n)):!0;
}
function G(t,e){
  var th=T();
  var n=J("div");
  n.className="pt-fo-row";
  var rp=findRegisteredPony(t.username);
  var connected=isConnectedPony(rp);
  var showGift=canGiftPony(rp);
  var gifted=showGift&&hasGiftedToday(rp);
  var gifting=showGift&&Boolean(a.__ptGFInFlight[rp.id]);
  var cdInfo=getDailyGiftCooldownInfo();
  var giftBtnHtml=showGift
    ?(gifted
        ?'<button type="button" data-gift-pony="'+H(rp.id)+'" disabled style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';opacity:0.55;padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;cursor:not-allowed;flex-shrink:0;white-space:nowrap;" title="'+H(cdInfo.title)+'">\\u23F3 Cooldown</button>'
        :gifting
          ?'<button type="button" data-gift-pony="'+H(rp.id)+'" disabled style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';opacity:0.75;padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;cursor:wait;flex-shrink:0;white-space:nowrap;" title="Sending free gift...">...</button>'
          :'<button type="button" data-gift-pony="'+H(rp.id)+'" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;flex-shrink:0;white-space:nowrap;" title="Send +100 Free Daily Gift to '+H(rp.name)+'">\\u{1F381} Gift</button>')
    :"";
  var presenceDot=renderPresenceDot(rp);
  n.style.cssText="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:"+th.bgColor+";color:"+th.textColor+";border:1px solid "+th.borderColor+";border-radius:8px;margin-bottom:6px;gap:6px;cursor:pointer;";
  if(e){
    var r=t.username.toLowerCase(),i=a.__ptHF[r]||t.color||th.buttonColor||"#ec4899";
    var nameHtml=rp
      ?'<a href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" data-pony-profile="'+H(rp.id)+'" data-friend-label="'+H(r)+'" style="font-weight:bold;color:'+i+';font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none;cursor:pointer;" title="Open '+H(rp.name)+' profile in a new tab">'+H(t.username)+'</a>'+presenceDot+'<span style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';font-size:9px;padding:1px 5px;border-radius:999px;flex-shrink:0;opacity:0.9;" title="Registered on Pony Network">\\u{1F984}</span>'
      :'<div data-friend-label="'+H(r)+'" style="font-weight:bold;color:'+i+';font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+H(t.username)+'</div>';
    n.innerHTML=
      '<div style="display:flex;align-items:center;gap:8px;flex:1;overflow:hidden;">'+
        '<input type="color" data-saved-color="'+H(r)+'" value="'+i+'" style="width:24px;height:24px;border:none;background:transparent;cursor:pointer;padding:0;flex-shrink:0;" title="Change highlight color" />'+
        nameHtml+
      '</div>'+
      '<div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">'+
        giftBtnHtml+
        '<button data-remove-friend="'+H(r)+'" data-remove-name="'+H(t.username)+'" style="background:#ef4444;color:#ffffff;border:none;padding:3px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;flex-shrink:0;">Remove</button>'+
      '</div>';
    var linkEl=n.querySelector("a[data-pony-profile]");
    if(linkEl){
      linkEl.onmouseenter=function(){linkEl.style.textDecoration="underline";};
      linkEl.onmouseleave=function(){linkEl.style.textDecoration="none";};
      linkEl.onclick=function(ev){ev.stopPropagation();};
    }
  }else{
    var o=t.channel&&t.channel.toLowerCase()!=="say"?'<span style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';font-size:10px;padding:2px 6px;border-radius:4px;text-transform:uppercase;opacity:0.85;flex-shrink:0;">'+H(t.channel)+"</span>":"";
    var friendedCheck=isSavedFriend(t.username)
      ?'<span title="Friended" style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:#10b981;color:#ffffff;font-size:10px;font-weight:bold;flex-shrink:0;line-height:1;">&#10003;</span>'
      :"";
    var allNameHtml=rp
      ?'<div style="display:flex;align-items:center;gap:6px;flex:1;overflow:hidden;"><a href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" data-pony-profile="'+H(rp.id)+'" style="font-weight:bold;color:'+th.textColor+';font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none;cursor:pointer;" title="Click to open '+H(rp.name)+' profile in a new tab">'+H(t.username)+'</a>'+presenceDot+'<span style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';font-size:9px;padding:1px 5px;border-radius:999px;flex-shrink:0;opacity:0.9;" title="Registered on Pony Network">\\u{1F984}</span></div>'
      :'<div style="font-weight:bold;color:'+th.textColor+';font-size:13px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="Click to add friend">'+H(t.username)+"</div>";
    n.innerHTML=allNameHtml+friendedCheck+o+giftBtnHtml+'<div style="color:'+th.textColor+';opacity:0.6;font-size:11px;flex-shrink:0;">'+new Date(t.timestamp).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+"</div>";
    var allLinkEl=n.querySelector("a[data-pony-profile]");
    if(allLinkEl){
      allLinkEl.onmouseenter=function(){allLinkEl.style.textDecoration="underline";};
      allLinkEl.onmouseleave=function(){allLinkEl.style.textDecoration="none";};
      allLinkEl.onclick=function(ev){ev.stopPropagation();};
    }
    n.onclick=function(l){
      if(l.target.tagName==="INPUT"||l.target.tagName==="BUTTON"||l.target.tagName==="A"||(l.target.closest&&l.target.closest("a")))return;
      ut(t,l);
    };
  }
  var giftBtn=n.querySelector("button[data-gift-pony]");
  if(giftBtn&&rp){
    giftBtn.onclick=function(ev){
      ev.stopPropagation();
      if(hasGiftedToday(rp)||a.__ptGFInFlight[rp.id])return;
      giftBtn.disabled=!0;
      giftBtn.textContent="...";
      sendFreeGift(rp,function(){});
    };
  }
  return n;
}
function at(t){
  if(!t)return;
  for(var e=t.querySelectorAll("input[data-saved-color]"),n=0;n<e.length;n++){
    e[n].oninput=function(o){
      var l=o.target.getAttribute("data-saved-color"),s=o.target.value;
      a.__ptHF[l]=s;
      var row=o.target.closest&&o.target.closest(".pt-fo-row");
      var lbl=row&&row.querySelector("[data-friend-label]");
      if(lbl){lbl.style.color=s;}
      nt();
    };
    e[n].onchange=function(o){
      var l=o.target.getAttribute("data-saved-color"),s=o.target.value;
      a.__ptHF[l]=s;
      for(var g=0;g<a.__ptAF.length;g++){if(a.__ptAF[g].username.toLowerCase()===l){a.__ptAF[g].color=s;break;}}
      A(!0);F(!0);nt();w();
    };
  }
  for(var r=t.querySelectorAll("button[data-remove-friend]"),i=0;i<r.length;i++){
    r[i].onclick=function(o){
      o.stopPropagation();
      var l=o.target.getAttribute("data-remove-friend");
      var nm=o.target.getAttribute("data-remove-name")||l;
      confirmRemoveFriendPopup(nm,l,o);
    };
  }
}
function w(){
  var t=c("pt-fo-list-items");
  if(!t)return;
  var th=T();
  var e=++pt;
  B=null;k=!0;P.length=0;
  var n=h==="all"?a.__ptCF:a.__ptAF;
  if(n.length===0){
    t.innerHTML='<div data-pt-empty="1" style="padding:20px;text-align:center;color:'+th.textColor+';opacity:0.65;font-size:12px;">'+(h==="all"?"No ponies captured yet.<br>Wait for players to chat!":"No added friends yet.<br>Click a name in All Ponies to add.")+"</div>";
    return;
  }
  var r=n.filter(D);
  if(r.length===0){
    t.innerHTML='<div data-pt-empty="1" style="padding:20px;text-align:center;color:'+th.textColor+';opacity:0.65;font-size:12px;">No matching names found.</div>';
    return;
  }
  t.innerHTML="";
  for(var i=Math.min(ct,r.length),o=u.createDocumentFragment(),l=i-1;l>=0;l--)o.appendChild(G(r[l],h==="friends"));
  t.appendChild(o);
  t.scrollTop=t.scrollHeight;z=!0;C=t.scrollTop;
  at(t);
  if(i<r.length){
    var s=i,g=function(){
      if(e!==pt)return;
      var p=c("pt-fo-list-items");
      if(!p)return;
      if(p.clientHeight===0){B=g;return;}
      for(var f=Math.min(s+ct,r.length),b=p.scrollHeight,d=p.scrollTop,m=q(p),v=u.createDocumentFragment(),y=f-1;y>=s;y--)v.appendChild(G(r[y],h==="friends"));
      p.insertBefore(v,p.firstChild);
      at(p);
      m?p.scrollTop=p.scrollHeight:p.scrollTop=d+(p.scrollHeight-b);
      C=p.scrollTop;s=f;
      s<r.length&&setTimeout(g,16);
    };
    setTimeout(g,16);
  }
}
function ft(t){
  if(h==="all"){
    var e=c("pt-friends-only-modal"),n=e&&e.style.display!=="none";
    if(!k||!n){k&&(P.push(t),P.length>300&&(k=!1,P.length=0));return;}
    if(D(t)){
      var r=c("pt-fo-list-items");
      if(r){
        var i=r.querySelector("[data-pt-empty]");
        i&&r.removeChild(i);
        var o=q(r);
        r.appendChild(G(t,!1));
        o&&(r.scrollTop=r.scrollHeight,z=!0,C=r.scrollTop);
      }
    }
  }
}
function ht(){
  var t=c("pt-fo-list-items");
  if(!t)return;
  if(!k){w();return;}
  if(z?t.scrollTop=t.scrollHeight:C!==null&&(t.scrollTop=C),P.length>0&&h==="all"){
    for(var e=P.splice(0,P.length),n=u.createDocumentFragment(),r=!1,i=0;i<e.length;i++){
      D(e[i])&&(n.appendChild(G(e[i],!1)),r=!0);
    }
    if(r){
      var o=t.querySelector("[data-pt-empty]");
      o&&t.removeChild(o);
      t.appendChild(n);
      z&&(t.scrollTop=t.scrollHeight,C=t.scrollTop);
    }
  }
  if(B){var l=B;B=null;setTimeout(l,16);}
}
function gt(){
  applyTheme();
  if(c("pt-friends-only-modal"))return;
  var th=T(),ns=getNotifSettings(),volPct=Math.round(ns.soundVolume*100);
  var t=J("div");
  t.id="pt-friends-only-modal";
  t.style.cssText="display:none;position:fixed;top:60px;right:16px;width:390px;height:460px;min-width:300px;min-height:240px;background:"+th.bgColor+";color:"+th.textColor+";border-radius:14px;border:2px solid "+th.borderColor+";box-shadow:0 12px 40px rgba(0,0,0,0.85);z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;flex-direction:column;overflow:hidden;resize:both;";
  t.innerHTML=
    '<div id="pt-fo-header" style="padding:10px 12px;background:'+th.bgColor+';border-bottom:1px solid '+th.borderColor+';display:flex;align-items:center;justify-content:space-between;flex-shrink:0;cursor:move;gap:6px;">'+
      '<span style="font-size:12px;font-weight:bold;color:'+th.textColor+';white-space:nowrap;">Pony Friends</span>'+
      '<input id="pt-fo-search" type="text" placeholder="Search..." class="pt-fo-theme-border" style="background:'+th.bgColor+';border:1px solid '+th.borderColor+';color:'+th.textColor+';padding:4px 8px;border-radius:6px;font-size:11px;outline:none;flex:1;min-width:70px;" />'+
      '<div style="display:flex;align-items:center;gap:4px;">'+
        '<button id="pt-fo-notif-btn" title="Friend Login Notification Settings" style="background:'+(a.__ptNPVisible?th.buttonColor:th.bgColor)+';color:'+(a.__ptNPVisible?th.buttonTextColor:th.textColor)+';border:1px solid '+th.borderColor+';padding:3px 6px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">&#128276;</button>'+
        '<button id="pt-fo-backup-btn" style="background:#d97706;color:white;border:none;padding:4px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;white-space:nowrap;">Set PT Log</button>'+
        '<button id="pt-fo-log-cfg-btn" title="Move location or rename PT Log" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:3px 6px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;align-items:center;justify-content:center;">&#128193;</button>'+
        '<button id="pt-fo-close-btn" style="background:transparent;border:none;color:'+th.textColor+';font-size:16px;font-weight:bold;cursor:pointer;padding:2px 6px;border-radius:4px;" title="Close">\\u2715</button>'+
      '</div>'+
    '</div>'+
    '<div style="display:flex;background:'+th.bgColor+';border-bottom:1px solid '+th.borderColor+';padding:4px 8px;gap:6px;flex-shrink:0;">'+
      '<button id="pt-fo-tab-all" style="flex:1;background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:5px 8px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">All Ponies</button>'+
      '<button id="pt-fo-tab-friends" style="flex:1;background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:5px 8px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Friends</button>'+
    '</div>'+
    '<div id="pt-fo-notif-panel" style="display:'+(a.__ptNPVisible?"flex":"none")+';flex-direction:column;gap:7px;padding:10px 12px;background:'+th.bgColor+';color:'+th.textColor+';border-bottom:1px solid '+th.borderColor+';font-size:11px;flex-shrink:0;">'+
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">'+
        '<span style="font-weight:bold;">Login Alerts (Friends Only)</span>'+
        '<button type="button" id="pt-fo-notif-test" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:2px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;">Test</button>'+
      '</div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:8px 12px;">'+
        '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="pt-fo-ns-enabled" '+(ns.enabled?"checked":"")+' /><span>Enabled</span></label>'+
        '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="pt-fo-ns-chat" '+(ns.notifyChat?"checked":"")+' /><span>1st chat today</span></label>'+
        '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="pt-fo-ns-network" '+(ns.notifyNetwork?"checked":"")+' /><span>Pony Network</span></label>'+
      '</div>'+
      '<div style="display:flex;align-items:center;gap:8px;">'+
        '<span style="min-width:92px;opacity:0.88;">Duration: <strong id="pt-fo-ns-dur-val">'+ns.duration.toFixed(1)+'s</strong></span>'+
        '<input type="range" id="pt-fo-ns-dur" min="0.5" max="5" step="0.1" value="'+ns.duration+'" style="flex:1;cursor:pointer;" />'+
      '</div>'+
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">'+
        '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="pt-fo-ns-sound" '+(ns.soundEnabled?"checked":"")+' /><span>Soft sound</span></label>'+
        '<select id="pt-fo-ns-type" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';border-radius:6px;padding:2px 6px;font-size:10px;cursor:pointer;">'+
          '<option value="chime"'+(ns.soundType==="chime"?" selected":"")+'>Gentle Chime</option>'+
          '<option value="bell"'+(ns.soundType==="bell"?" selected":"")+'>Soft Bell</option>'+
          '<option value="soft"'+(ns.soundType==="soft"?" selected":"")+'>Warm Drop</option>'+
          '<option value="dew"'+(ns.soundType==="dew"?" selected":"")+'>Wind Chime</option>'+
        '</select>'+
      '</div>'+
      '<div style="display:flex;align-items:center;gap:8px;">'+
        '<span style="min-width:92px;opacity:0.88;">Volume: <strong id="pt-fo-ns-vol-val">'+volPct+'%</strong></span>'+
        '<input type="range" id="pt-fo-ns-vol" min="0" max="100" step="5" value="'+volPct+'" style="flex:1;cursor:pointer;" />'+
      '</div>'+
    '</div>'+
    '<div id="pt-fo-list-items" style="padding:12px;overflow-y:auto;flex:1;background:'+th.bgColor+';"></div>'+
    '<div style="padding:8px 10px;background:'+th.bgColor+';border-top:1px solid '+th.borderColor+';display:flex;gap:6px;flex-shrink:0;align-items:center;">'+
      '<button id="pt-fo-copy-all" class="pt-fo-btn-primary" style="flex:1;background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:6px 8px;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">Copy Names</button>'+
      '<button id="pt-fo-save-txt" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:6px 10px;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">.TXT</button>'+
      '<button id="pt-fo-save-json" class="pt-fo-btn-secondary" style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:6px 10px;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">.JSON</button>'+
      '<button id="pt-fo-reset-btn" style="background:#ef4444;color:white;border:none;padding:6px 10px;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">Reset</button>'+
    '</div>';
  (u.body||u.documentElement).appendChild(t);
  it(t,c("pt-fo-header"));
  function e(d,m,v){
    var y=new Blob([m],{type:v||"text/plain"}),R=URL.createObjectURL(y),_=J("a");
    _.href=R;_.download=d;u.body.appendChild(_);_.click();u.body.removeChild(_);
    setTimeout(function(){URL.revokeObjectURL(R);},1000);
  }
  var n=c("pt-fo-list-items");
  n&&(n.onscroll=function(){n.clientHeight!==0&&(z=q(n),C=n.scrollTop);});
  var r=c("pt-fo-search");
  r&&(r.oninput=w);
  var i=c("pt-fo-tab-all"),o=c("pt-fo-tab-friends");
  i.onclick=function(){h="all";applyTheme();updateExportTooltips();w();};
  o.onclick=function(){h="friends";applyTheme();updateExportTooltips();w();};
  var nBtn=c("pt-fo-notif-btn"),nPanel=c("pt-fo-notif-panel");
  if(nBtn&&nPanel){
    nBtn.onclick=function(){
      a.__ptNPVisible=!a.__ptNPVisible;
      nPanel.style.display=a.__ptNPVisible?"flex":"none";
      applyTheme();
      syncNotifPanelInputs();
    };
  }
  var nsEn=c("pt-fo-ns-enabled"),nsCh=c("pt-fo-ns-chat"),nsNw=c("pt-fo-ns-network"),nsDur=c("pt-fo-ns-dur"),nsDurV=c("pt-fo-ns-dur-val"),nsSnd=c("pt-fo-ns-sound"),nsVol=c("pt-fo-ns-vol"),nsVolV=c("pt-fo-ns-vol-val"),nsTyp=c("pt-fo-ns-type"),nsTest=c("pt-fo-notif-test");
  nsEn&&(nsEn.onchange=function(){updateNotifSettings({enabled:nsEn.checked});});
  nsCh&&(nsCh.onchange=function(){updateNotifSettings({notifyChat:nsCh.checked});});
  nsNw&&(nsNw.onchange=function(){updateNotifSettings({notifyNetwork:nsNw.checked});});
  nsDur&&(nsDur.oninput=function(){
    var v=Number(nsDur.value)||1.5;
    nsDurV&&(nsDurV.textContent=v.toFixed(1)+"s");
    updateNotifSettings({duration:v});
  });
  nsSnd&&(nsSnd.onchange=function(){
    updateNotifSettings({soundEnabled:nsSnd.checked});
    nsSnd.checked&&playSoftNotifSound(!0);
  });
  nsTyp&&(nsTyp.onchange=function(){
    updateNotifSettings({soundType:nsTyp.value});
    playSoftNotifSound(!0);
  });
  nsVol&&(nsVol.oninput=function(){
    var vp2=Number(nsVol.value);
    nsVolV&&(nsVolV.textContent=vp2+"%");
    updateNotifSettings({soundVolume:vp2/100});
  });
  nsVol&&(nsVol.onchange=function(){playSoftNotifSound(!0);});
  nsTest&&(nsTest.onclick=function(){
    var curNs=getNotifSettings();
    showFriendToast("Test Friend","Preview ("+curNs.duration.toFixed(1)+"s)",T().buttonColor);
    playSoftNotifSound(!0);
  });
  var l=c("pt-fo-close-btn");
  l&&(l.onclick=function(){n&&k&&(z=q(n),C=n.scrollTop);t.style.display="none";});
  var s=c("pt-fo-backup-btn"),sCfg=c("pt-fo-log-cfg-btn");
  s&&(s.onclick=function(){
    if(typeof a.showDirectoryPicker!="function"){
      var d=M();
      e("saved-friends.json",d.savedJson,"application/json");
      N("Saved!","#059669");setTimeout(L,1500);
      return;
    }
    if(!x){
      openPtLogModal("Choose a location and folder name for your PT Log.","PT Log",null);
      return;
    }
    F(!0);
  });
  sCfg&&(sCfg.onclick=function(){
    if(typeof a.showDirectoryPicker!="function")return;
    openPtLogModal(null,a.__ptLogName||(x&&x.name)||"PT Log",null);
  });
  c("pt-fo-copy-all").onclick=function(){
    var d=M(),m=h==="all"?d.friendsTxt:d.savedTxt,v=h==="all"?a.__ptCF.length:a.__ptAF.length;
    navigator.clipboard.writeText(m);
    var y=c("pt-fo-copy-all");
    y.textContent="Copied "+v+"!";
    setTimeout(function(){y.textContent="Copy Names";},2000);
  };
  var g=c("pt-fo-save-txt");
  g.onclick=function(){
    var d=M(),m=h==="all"?d.friendsTxt:d.savedTxt,v=h==="all"?"captured-friends.txt":"saved-friends.txt";
    saveManualFile(v,m,"text/plain",g,".TXT",e);
  };
  var p=c("pt-fo-save-json");
  p.onclick=function(){
    var d=M(),m=h==="all"?d.friendsJson:d.savedJson,v=h==="all"?"captured-friends.json":"saved-friends.json";
    saveManualFile(v,m,"application/json",p,".JSON",e);
  };
  var f=c("pt-fo-reset-btn"),b=null;
  f.onclick=function(){
    f.textContent==="Confirm?"
      ?(clearTimeout(b),b=null,f.textContent="Reset",f.style.background="#ef4444",h==="all"?(U.clear(),a.__ptCF.length=0):(a.__ptAF.length=0,a.__ptHF={},nt()),w(),A(!0),F(!0))
      :(f.textContent="Confirm?",f.style.background="#dc2626",b=setTimeout(function(){f.textContent="Reset";f.style.background="#ef4444";},3000));
  };
  L();
}
function lt(){
  gt();
  if(!c("pt-friends-only-hud")){
    var th=T();
    var t=J("button");
    t.id="pt-friends-only-hud";
    t.className="pt-fo-theme-border";
    t.style.cssText="position:fixed;top:14px;right:16px;background:"+th.bgColor+";color:"+th.textColor+";width:42px;height:42px;border-radius:12px;font-size:20px;font-weight:bold;z-index:2147483647;box-shadow:0 8px 32px rgba(0,0,0,0.85);border:2px solid "+th.borderColor+";font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;user-select:none;";
    t.innerHTML="<span>\\u{1F984}</span>";
    t.title="Open Pony Friends";
    (u.body||u.documentElement).appendChild(t);
    it(t,t);
    t.onclick=function(){
      var e=c("pt-friends-only-modal");
      if(e){
        if(e.style.display==="none"||!e.style.display){
          e.style.display="flex";ht();L();syncRegisteredPonies();
        }else{
          var n=c("pt-fo-list-items");
          n&&k&&(z=q(n),C=n.scrollTop);
          e.style.display="none";
        }
      }
    };
  }
}
var existingHud=c("pt-friends-only-hud");
if(existingHud){
  var existingModal=c("pt-friends-only-modal");
  existingHud.style.display=existingHud.style.display==="none"?"flex":"none";
  existingModal&&(existingModal.style.display="none");
  applyTheme();
  syncRegisteredPonies();
  return;
}
setInterval(nt,2000);
var yt=new MutationObserver(function(t){
  for(var e=0;e<t.length;e++){
    for(var n=t[e].addedNodes,r=0;r<n.length;r++){
      var i=n[r];
      if(i.nodeType===1){
        var o=i;
        o.matches&&o.matches(".chat-line-name-content, [class*='chat-line-name']")&&o.closest&&(o=o.closest(".chat-line, .chat-message")||o);
        if(o.matches&&o.matches(".chat-line, [class*='chat-line'], .chat-message"))Z(o);
        else if(i.querySelectorAll){
          for(var l=i.querySelectorAll(".chat-line, [class*='chat-line'], .chat-message"),s=0;s<l.length;s++)Z(l[s]);
        }
      }
    }
  }
});
yt.observe(u.body||u.documentElement,{childList:!0,subtree:!0});
u.addEventListener("pointerdown",unlockAudio,{once:!0,passive:!0});
u.addEventListener("keydown",unlockAudio,{once:!0,passive:!0});
setInterval(ot,3000);
dt();lt();setInterval(lt,10000);setInterval(function(){F(!1);},30000);setInterval(syncRegisteredPonies,15000);
}catch(err){console.error("[Pony Friends] Script error:",err);}
})(window,document);`.replace(/\n\s*/g, '');

  return `javascript:${encodeURIComponent(scriptBody)}`;
}
