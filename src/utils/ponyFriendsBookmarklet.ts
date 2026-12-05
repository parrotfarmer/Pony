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
  bookmarkletBgOpacity?: number;
  bookmarkletTransparentBorders?: boolean;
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
      bookmarkletBgOpacity: typeof theme.bookmarkletBgOpacity === 'number' ? theme.bookmarkletBgOpacity : 1,
      bookmarkletTransparentBorders: Boolean(theme.bookmarkletTransparentBorders),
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
a.__ptHFD=a.__ptHFD||{};
a.__ptRP=a.__ptRP||{};
a.__ptRPById=a.__ptRPById||{};
a.__ptCP=a.__ptCP||{};
a.__ptGF=a.__ptGF||{};
a.__ptGFInFlight=a.__ptGFInFlight||{};
a.__ptServerToday=a.__ptServerToday||"";
a.__ptNS=a.__ptNS||{enabled:!0,duration:3.5,muted:!1,soundVolume:0.35,soundType:"chime",notifyEveryMessage:!1};
a.__ptNT=a.__ptNT||{};
a.__ptAC=a.__ptAC||null;
a.__ptLastSoundAt=a.__ptLastSoundAt||0;
a.__ptIDBReady=Boolean(a.__ptIDBReady);
a.__ptNPVisible=!1;
a.__ptSettingsVisible=Boolean(a.__ptSettingsVisible);
function loadBookmarkletSettings(){
  try{
    var saved=typeof localStorage!=="undefined"&&localStorage.getItem("pt_bookmarklet_settings");
    if(saved){
      var parsed=JSON.parse(saved);
      if(a.__ptTH){
        if(typeof parsed.bookmarkletBgOpacity==="number") a.__ptTH.bookmarkletBgOpacity=parsed.bookmarkletBgOpacity;
        if(typeof parsed.bookmarkletTransparentBorders==="boolean") a.__ptTH.bookmarkletTransparentBorders=parsed.bookmarkletTransparentBorders;
      }
    }
  }catch(e){}
}
function saveBookmarkletSettings(){
  try{
    if(typeof localStorage!=="undefined"){
      var th=T();
      localStorage.setItem("pt_bookmarklet_settings",JSON.stringify({
        bookmarkletBgOpacity:th.bookmarkletBgOpacity,
        bookmarkletTransparentBorders:th.bookmarkletTransparentBorders
      }));
    }
  }catch(e){}
}
loadBookmarkletSettings();
a.__ptSyncedAdd=a.__ptSyncedAdd||new Set();
a.__ptRemovedPonies=a.__ptRemovedPonies||new Set();
a.__ptSeenLineSigs=a.__ptSeenLineSigs||new WeakMap();
a.__ptPendingEmptyLines=a.__ptPendingEmptyLines||new WeakSet();
a.__ptInitialScanDone=Boolean(a.__ptInitialScanDone);
a.__ptLoaded=Boolean(a.__ptLoaded);
a.__ptLogName=a.__ptLogName||"PT Log";
a.__ptLogParent=a.__ptLogParent||null;
a.__ptTH=CFG.theme;
loadBookmarkletSettings();
U=a.__ptSF;

function T(){
  return a.__ptTH||CFG.theme;
}
function hexToRgba(hex,opacity){
  if(!hex)return "rgba(12,10,29,"+opacity+")";
  var str=String(hex).trim();
  if(str.indexOf("rgba(")===0){
    var m=str.match(/^rgba\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)/i);
    if(m)return "rgba("+m[1]+","+m[2]+","+m[3]+","+opacity+")";
  }
  if(str.indexOf("rgb(")===0){
    var m2=str.match(/^rgb\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)/i);
    if(m2)return "rgba("+m2[1]+","+m2[2]+","+m2[3]+","+opacity+")";
  }
  var cHex=str.replace('#','');
  if(cHex.length===3){
    cHex=cHex.split('').map(function(x){return x+x;}).join('');
  }
  if(!/^[0-9a-fA-F]{6}$/.test(cHex))return str;
  var num=parseInt(cHex,16);
  var r=(num>>16)&255;
  var g=(num>>8)&255;
  var b=num&255;
  return "rgba("+r+","+g+","+b+","+opacity+")";
}
function applyTheme(next){
  if(next&&typeof next==="object"){
    a.__ptTH={
      bgColor:next.bgColor||T().bgColor,
      textColor:next.textColor||T().textColor,
      borderColor:next.borderColor!==undefined?next.borderColor:T().borderColor,
      borderHoverColor:next.borderHoverColor!==undefined?next.borderHoverColor:T().borderHoverColor,
      buttonColor:next.buttonColor||T().buttonColor,
      buttonTextColor:next.buttonTextColor||T().buttonTextColor,
      bookmarkletBgOpacity:next.bookmarkletBgOpacity!==undefined?next.bookmarkletBgOpacity:T().bookmarkletBgOpacity,
      bookmarkletTransparentBorders:next.bookmarkletTransparentBorders!==undefined?next.bookmarkletTransparentBorders:T().bookmarkletTransparentBorders
    };
  }
  var th=T();
  var bgOpacity=typeof th.bookmarkletBgOpacity==="number"?Math.max(0.1,Math.min(1,th.bookmarkletBgOpacity)):1;
  var bgRgba=hexToRgba(th.bgColor,bgOpacity);
  var rowRgba=bgOpacity<0.99?"rgba(255,255,255,0.04)":bgRgba;
  var transBorders=Boolean(th.bookmarkletTransparentBorders);
  var effBorder=transBorders?"transparent":th.borderColor;
  var effBorderHover=transBorders?"transparent":th.borderHoverColor;
  var boxBorderVal=transBorders?"1px solid transparent":("1px solid "+th.borderColor);

  var st=c("pt-fo-theme-style");
  if(!st){
    st=J("style");
    st.id="pt-fo-theme-style";
    (u.head||u.documentElement).appendChild(st);
  }
  st.textContent=
    ":root{--pt-bg:"+bgRgba+";--pt-row-bg:"+rowRgba+";--pt-text:"+th.textColor+";--pt-border:"+effBorder+";--pt-border-hover:"+effBorderHover+";--pt-btn:"+th.buttonColor+";--pt-btn-text:"+th.buttonTextColor+";}"+
    "#pt-friends-only-modal,#pt-fo-add-popup,#pt-fo-confirm-popup,#pt-fo-log-popup,#pt-friends-only-hud,.pt-fo-toast{background:var(--pt-bg)!important;color:var(--pt-text);border-color:var(--pt-border)!important;"+(bgOpacity<1?"backdrop-filter:blur(6px);":"")+"}"+
    "#pt-fo-header,#pt-fo-tabs,#pt-fo-notif-panel,#pt-fo-list-items,#pt-fo-footer{background:transparent!important;}"+
    "#pt-friends-only-modal:hover,#pt-friends-only-hud:hover,.pt-fo-theme-border:hover{border-color:var(--pt-border-hover)!important;}"+
    ".pt-fo-row{background:var(--pt-row-bg)!important;color:var(--pt-text);border:"+boxBorderVal+"!important;transition:border-color .15s,opacity .15s;}"+
    ".pt-fo-row:hover{border-color:var(--pt-border-hover)!important;}"+
    ".pt-fo-btn-primary{background:var(--pt-btn);color:var(--pt-btn-text);border:"+boxBorderVal+";}"+
    ".pt-fo-btn-secondary{background:transparent;color:var(--pt-text);border:"+boxBorderVal+";}"+
    ".pt-fo-btn-primary:hover,.pt-fo-btn-secondary:hover{border-color:var(--pt-border-hover);opacity:0.92;}"+
    (transBorders?"#pt-friends-only-modal,#pt-friends-only-modal *,#pt-friends-only-hud,#pt-fo-add-popup,#pt-fo-add-popup *,#pt-fo-confirm-popup,#pt-fo-confirm-popup *,#pt-fo-log-popup,#pt-fo-log-popup *,.pt-fo-toast{border-color:transparent!important;}":"")+
    ".chat-line-name,.chat-line-author,.chat-line-name-content,[class*='chat-line-name'],[class*='chat-line-author'],.chat-author{cursor:pointer;}";
  var tabAll=c("pt-fo-tab-all"),tabFriends=c("pt-fo-tab-friends");
  if(tabAll&&tabFriends){
    tabAll.style.background=h==="all"?th.buttonColor:"transparent";
    tabAll.style.color=h==="all"?th.buttonTextColor:th.textColor;
    tabAll.style.border=boxBorderVal;
    tabFriends.style.background=h==="friends"?th.buttonColor:"transparent";
    tabFriends.style.color=h==="friends"?th.buttonTextColor:th.textColor;
    tabFriends.style.border=boxBorderVal;
  }
  var nBtn=c("pt-fo-notif-btn");
  if(nBtn){
    nBtn.style.background=a.__ptNPVisible?th.buttonColor:"transparent";
    nBtn.style.color=a.__ptNPVisible?th.buttonTextColor:th.textColor;
    nBtn.style.border=boxBorderVal;
  }
  var nPanel=c("pt-fo-notif-panel");
  if(nPanel){
    nPanel.style.background="transparent";
    nPanel.style.color=th.textColor;
    nPanel.style.borderBottom=boxBorderVal;
  }
}

function normName(v){return String(v||"").replace(/\\s+/g," ").trim().toLowerCase();}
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

function rgbToHex(rgbStr){
  if(!rgbStr)return "";
  var m=rgbStr.match(/^rgba?\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)(?:\\s*,\\s*[\\d.]+)?\\s*\\)$/i);
  if(!m)return "";
  var r=parseInt(m[1],10).toString(16),
      g=parseInt(m[2],10).toString(16),
      b=parseInt(m[3],10).toString(16);
  return "#"+(r.length===1?"0"+r:r)+(g.length===1?"0"+g:g)+(b.length===1?"0"+b:b);
}
function isDefaultColor(hexOrRgb){
  if(!hexOrRgb)return !0;
  var s=String(hexOrRgb).toLowerCase().trim();
  if(s==="transparent"||s==="inherit"||s==="#fff"||s==="#ffffff"||s==="#000000"||s==="#000")return !0;
  if(/^#[0-9a-f]{6}$/.test(s)){
    var r=parseInt(s.slice(1,3),16),g=parseInt(s.slice(3,5),16),b=parseInt(s.slice(5,7),16);
    var maxC=Math.max(r,g,b),minC=Math.min(r,g,b);
    if(maxC-minC<18&&(maxC>=180||maxC<=40))return !0;
  }
  if(s.includes("rgb(255")||s.includes("rgb(24")||s.includes("rgb(23")||s.includes("rgb(22")||s.includes("rgb(21")||s.includes("rgb(20")||s.includes("rgba(0,0,0")||s.includes("rgba(0, 0, 0"))return !0;
  return !1;
}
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
  return Boolean(rp&&rp.id&&CFG.sendFreeGiftUrl&&(!CFG.sourcePonyId||rp.id!==CFG.sourcePonyId));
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
  if(!(dur>=0.4&&dur<=60))dur=3.5;
  var vol=Number(s.soundVolume);
  if(!(vol>=0&&vol<=1))vol=0.35;
  var st=typeof s.soundType==="string"&&s.soundType?s.soundType:"chime";
  var isMuted=s.muted!==undefined?Boolean(s.muted):(s.soundEnabled===!1);
  return{
    enabled:s.enabled!==!1,
    duration:dur,
    muted:isMuted,
    soundVolume:vol,
    soundType:st,
    notifyEveryMessage:Boolean(s.notifyEveryMessage)
  };
}
function updateNotifSettings(patch){
  var cur=getNotifSettings();
  var next={
    enabled:patch.enabled!==undefined?Boolean(patch.enabled):cur.enabled,
    duration:patch.duration!==undefined?Math.min(60,Math.max(0.4,Number(patch.duration)||3.5)):cur.duration,
    muted:patch.muted!==undefined?Boolean(patch.muted):cur.muted,
    soundVolume:patch.soundVolume!==undefined?Math.min(1,Math.max(0,Number(patch.soundVolume))):cur.soundVolume,
    soundType:typeof patch.soundType==="string"&&patch.soundType?patch.soundType:cur.soundType,
    notifyEveryMessage:patch.notifyEveryMessage!==undefined?Boolean(patch.notifyEveryMessage):cur.notifyEveryMessage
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
function buildWavUrl(notes,vol){
  try{
    var sr=22050,maxT=0;
    for(var i=0;i<notes.length;i++){
      var end=notes[i].d+notes[i].l;
      if(end>maxT)maxT=end;
    }
    var len=Math.max(1,Math.ceil((maxT+0.04)*sr));
    var buf=new ArrayBuffer(44+len*2),dv=new DataView(buf);
    var ws=function(off,str){for(var k=0;k<str.length;k++)dv.setUint8(off+k,str.charCodeAt(k));};
    ws(0,"RIFF");dv.setUint32(4,36+len*2,!0);ws(8,"WAVE");
    ws(12,"fmt ");dv.setUint32(16,16,!0);dv.setUint16(20,1,!0);dv.setUint16(22,1,!0);
    dv.setUint32(24,sr,!0);dv.setUint32(28,sr*2,!0);dv.setUint16(32,2,!0);dv.setUint16(34,16,!0);
    ws(36,"data");dv.setUint32(40,len*2,!0);
    var amp=Math.min(0.45,Math.max(0.02,vol*0.38));
    for(var s=0;s<len;s++){
      var t=s/sr,val=0;
      for(var ni=0;ni<notes.length;ni++){
        var ntItem=notes[ni],dt=t-ntItem.d;
        if(dt>=0&&dt<=ntItem.l){
          var env=dt<0.025?(dt/0.025):Math.pow(1-(dt-0.025)/Math.max(0.01,ntItem.l-0.025),2);
          var ph=2*Math.PI*ntItem.f*dt;
          var wave=ntItem.w==="triangle"?(2/Math.PI)*Math.asin(Math.sin(ph)):Math.sin(ph);
          val+=wave*env*amp;
        }
      }
      var clamped=Math.max(-1,Math.min(1,val));
      dv.setInt16(44+s*2,clamped<0?clamped*32768:clamped*32767,!0);
    }
    return URL.createObjectURL(new Blob([buf],{type:"audio/wav"}));
  }catch(e){return"";}
}
async function playSoftNotifSound(forceTest,everyMode){
  var ns=getNotifSettings();
  if(ns.muted)return;
  if(!forceTest&&!ns.enabled)return;
  if(ns.soundVolume<=0.005)return;
  var nowMs=Date.now();
  var minGap=everyMode?350:1800;
  if(!forceTest&&nowMs-(a.__ptLastSoundAt||0)<minGap)return;
  a.__ptLastSoundAt=nowMs;
  var presets={
    chime:[{f:523.25,d:0,l:0.28,w:"sine"},{f:659.25,d:0.09,l:0.32,w:"sine"},{f:783.99,d:0.18,l:0.38,w:"sine"}],
    bell:[{f:659.25,d:0,l:0.34,w:"sine"},{f:987.77,d:0.08,l:0.42,w:"sine"}],
    soft:[{f:440,d:0,l:0.26,w:"sine"},{f:554.37,d:0.11,l:0.36,w:"triangle"}],
    dew:[{f:587.33,d:0,l:0.22,w:"sine"},{f:739.99,d:0.08,l:0.26,w:"sine"},{f:880,d:0.16,l:0.38,w:"sine"}]
  };
  var notes=presets[ns.soundType]||presets.chime;
  var played=!1;
  try{
    var ctx=unlockAudio();
    if(ctx){
      if(ctx.state==="suspended"){
        try{await ctx.resume();}catch(re){}
      }
      if(ctx.state==="running"){
        var baseGain=Math.min(0.28,Math.max(0.015,ns.soundVolume*0.28));
        var t0=ctx.currentTime+0.015;
        for(var i=0;i<notes.length;i++){
          var ntItem=notes[i];
          var osc=ctx.createOscillator();
          var g=ctx.createGain();
          osc.type=ntItem.w||"sine";
          osc.frequency.setValueAtTime(ntItem.f,t0+ntItem.d);
          g.gain.setValueAtTime(0.0001,t0+ntItem.d);
          g.gain.linearRampToValueAtTime(baseGain,t0+ntItem.d+0.025);
          g.gain.exponentialRampToValueAtTime(0.0001,t0+ntItem.d+ntItem.l);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t0+ntItem.d);
          osc.stop(t0+ntItem.d+ntItem.l+0.02);
        }
        played=!0;
      }
    }
  }catch(e){}
  if(!played){
    try{
      var wUrl=buildWavUrl(notes,ns.soundVolume);
      if(wUrl){
        var aud=new Audio(wUrl);
        aud.muted=!1;
        aud.volume=1;
        aud.play().catch(function(){});
        setTimeout(function(){URL.revokeObjectURL(wUrl);},3000);
      }
    }catch(ae){}
  }
}
function showFriendToast(username,subtitle,accentColor){
  var ns=getNotifSettings();
  var th=T();
  var wrap=c("pt-fo-toast-wrap");
  if(!wrap){
    wrap=J("div");
    wrap.id="pt-fo-toast-wrap";
    wrap.style.cssText="position:fixed;top:16px;right:68px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;pointer-events:none;max-width:300px;font-family:system-ui,-apple-system,sans-serif;";
    (u.body||u.documentElement).appendChild(wrap);
  }
  while(wrap.children.length>=3){
    wrap.removeChild(wrap.firstChild);
  }
  var toast=J("div");
  toast.className="pt-fo-toast";
  var accent=accentColor||th.buttonColor||"#ec4899";
  toast.style.cssText="background:var(--pt-bg);color:"+th.textColor+";border:1px solid var(--pt-border);border-left:4px solid "+(th.bookmarkletTransparentBorders?"transparent":accent)+";border-radius:10px;padding:8px 12px;box-shadow:0 10px 28px rgba(0,0,0,0.75);display:flex;align-items:flex-start;gap:9px;pointer-events:auto;cursor:pointer;opacity:0;transform:translateX(14px);transition:opacity 0.2s ease,transform 0.2s ease;min-width:210px;max-width:300px;";
  toast.innerHTML=
    '<span style="font-size:16px;line-height:1.2;flex-shrink:0;">\\u{1F984}</span>'+
    '<div style="display:flex;flex-direction:column;min-width:0;flex:1;">'+
      '<div style="font-size:12px;font-weight:bold;color:'+th.textColor+';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+H(username)+'</div>'+
      '<div style="font-size:11px;color:'+th.textColor+';opacity:0.86;margin-top:2px;line-height:1.3;white-space:normal;word-break:break-word;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">'+H(subtitle||"Logged in")+'</div>'+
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
function notifyFriendLogin(username,subtitle,sourceType,isNewLine){
  if(!a.__ptIDBReady)return;
  var ns=getNotifSettings();
  if(!ns.enabled)return;
  if(sourceType==="chat"&&!isNewLine)return;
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
  var everyMsgMode=sourceType==="chat"&&ns.notifyEveryMessage;
  if(!everyMsgMode&&ntMap[key]===td)return;
  if(ntMap[key]!==td){
    ntMap[key]=td;
    a.__ptNT=ntMap;
    $("notifiedToday",ntMap);
  }
  var accent=(a.__ptHF&&a.__ptHF[key])||T().buttonColor||"#ec4899";
  showFriendToast(username,subtitle,accent);
  playSoftNotifSound(!1,everyMsgMode);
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
  $("highlightDisabledFriends",a.__ptHFD);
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
  var t=c("pt-fo-backup-btn");
  var logLabel=a.__ptLogName||(x&&x.name)||"PT Log";
  var shortLbl=logLabel.length>11?logLabel.slice(0,10)+"...":logLabel;
  if(t){
    if(!x){
      t.textContent="PT Log";
      t.style.background="#d97706";
      t.title="Open PT Log menu to set folder and save";
    }else{
      typeof x.queryPermission=="function"&&x.queryPermission({mode:"readwrite"}).then(function(e){
        e==="granted"
          ?(t.textContent=shortLbl,t.style.background="#059669",t.title="Open PT Log menu (saving saved-friends.json to "+logLabel+")")
          :(t.textContent="Link "+shortLbl,t.style.background="#d97706",t.title="Open PT Log menu to re-link "+logLabel);
      }).catch(function(){
        t.textContent=shortLbl;
        t.style.background="#059669";
      });
    }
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
  var o=Math.min(396,Math.max(300,a.innerWidth-24)),s=Math.max(12,a.innerWidth-o-22),g=68,p=J("div");
  p.id="pt-fo-log-popup";
  p.style.cssText="position:fixed;left:"+s+"px;top:"+g+"px;width:"+o+"px;background:var(--pt-bg);border:2px solid var(--pt-border);border-radius:12px;padding:12px 14px;box-shadow:0 12px 36px rgba(0,0,0,0.85);color:"+th.textColor+";z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;box-sizing:border-box;";
  var closePopup=function(){p.remove();u.removeEventListener("mousedown",outsideHandler,!0);};
  var outsideHandler=function(ev){p.contains(ev.target)||closePopup();};
  setTimeout(function(){u.addEventListener("mousedown",outsideHandler,!0);},50);
  var canRenameInPlace=Boolean(x&&a.__ptLogParent);
  var statusLine=noticeMsg
    ?'<div id="pt-fo-log-status" style="font-size:11px;color:#fbbf24;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);border-radius:7px;padding:6px 8px;margin-bottom:8px;line-height:1.35;">'+H(noticeMsg)+'</div>'
    :'<div id="pt-fo-log-status" style="display:none;font-size:11px;color:#f87171;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.35);border-radius:7px;padding:6px 8px;margin-bottom:8px;line-height:1.35;"></div>';
  var manualRow=x
    ?'<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--pt-border);display:flex;flex-direction:column;gap:5px;">'+
        '<div style="font-size:10px;color:'+th.textColor+';opacity:0.75;font-weight:bold;">Manual Saves to Folder:</div>'+
        '<div style="display:flex;flex-wrap:nowrap;gap:4px;">'+
          '<button type="button" data-pt-manual-save="captured-friends.json" class="pt-fo-btn-secondary" style="flex:1 1 auto;min-width:0;white-space:nowrap;background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:4px 5px;border-radius:5px;font-size:10px;cursor:pointer;text-align:center;">captured-friends.json</button>'+
          '<button type="button" data-pt-manual-save="captured-friends.txt" class="pt-fo-btn-secondary" style="flex:1 1 auto;min-width:0;white-space:nowrap;background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:4px 5px;border-radius:5px;font-size:10px;cursor:pointer;text-align:center;">captured-friends.txt</button>'+
          '<button type="button" data-pt-manual-save="saved-friends.txt" class="pt-fo-btn-secondary" style="flex:1 1 auto;min-width:0;white-space:nowrap;background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:4px 5px;border-radius:5px;font-size:10px;cursor:pointer;text-align:center;">saved-friends.txt</button>'+
        '</div>'+
      '</div>'
    :"";
  p.innerHTML=
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
      '<span style="font-size:13px;font-weight:bold;color:'+th.textColor+';display:flex;align-items:center;gap:6px;"><span>&#128193;</span> PT Log</span>'+
      '<button id="pt-fo-log-close" style="background:transparent;border:none;color:'+th.textColor+';opacity:0.75;font-size:14px;cursor:pointer;padding:0;line-height:1;" title="Close">\\u2715</button>'+
    '</div>'+
    statusLine+
    '<div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;">'+
      '<label style="font-size:10px;color:'+th.textColor+';opacity:0.85;font-weight:bold;">Folder Name:</label>'+
      '<input id="pt-fo-log-name" type="text" value="'+H(curName)+'" placeholder="PT Log" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:5px 8px;border-radius:6px;font-size:12px;outline:none;" />'+
    '</div>'+
    '<div style="display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap;">'+
      '<button type="button" id="pt-fo-log-cancel" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:5px 10px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Cancel</button>'+
      (canRenameInPlace?'<button type="button" id="pt-fo-log-rename" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:5px 10px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Rename</button>':"")+
      '<button type="button" id="pt-fo-log-pick" class="'+(x?"pt-fo-btn-secondary":"pt-fo-btn-primary")+'" style="background:'+(x?"transparent":th.buttonColor)+';color:'+(x?th.textColor:th.buttonTextColor)+';border:1px solid var(--pt-border);padding:5px 10px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">'+(x?"Move Location":"Choose Location & Save")+'</button>'+
      (x?'<button type="button" id="pt-fo-log-save" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid var(--pt-border);padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;" title="Save saved-friends.json to PT Log folder">Save</button>':"")+
    '</div>'+
    manualRow;
  (u.body||u.documentElement).appendChild(p);
  var cl=c("pt-fo-log-close"),ca=c("pt-fo-log-cancel"),nmIn=c("pt-fo-log-name"),renBtn=c("pt-fo-log-rename"),pickBtn=c("pt-fo-log-pick"),saveBtn=c("pt-fo-log-save"),stEl=c("pt-fo-log-status");
  var showSt=function(msg,isWarn){
    if(!stEl)return;
    stEl.style.display="block";
    stEl.style.color=isWarn?"#fbbf24":"#f87171";
    stEl.style.background=isWarn?"rgba(245,158,11,0.12)":"rgba(239,68,68,0.12)";
    stEl.style.borderColor=isWarn?"rgba(245,158,11,0.35)":"rgba(239,68,68,0.35)";
    stEl.textContent=msg;
  };
  if(x&&!noticeMsg){
    verifyDirAlive(x).then(function(alive){
      if(!alive&&p.isConnected){
        clearMissingPtLog();
        openPtLogModal("No PT Log folder found to write to. Choose a new location and folder name.","PT Log",pendingFile||null);
      }
    }).catch(function(){});
  }
  cl&&(cl.onclick=closePopup);
  ca&&(ca.onclick=closePopup);
  saveBtn&&(saveBtn.onclick=function(){
    if(!x)return;
    saveBtn.disabled=!0;
    saveBtn.textContent="Saving...";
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
          saveBtn.disabled=!1;
          saveBtn.textContent="Save";
          showSt("Permission denied. Re-select folder below.",!0);
          return;
        }
        if(!(await verifyDirAlive(x))){
          clearMissingPtLog();
          openPtLogModal("No PT Log folder found to write to. Choose a new location and folder name.","PT Log",pendingFile||null);
          return;
        }
        var d=M();
        await Q(x,"saved-friends.json",d.savedJson);
        O=!1;
        L();
        saveBtn.disabled=!1;
        saveBtn.textContent="Saved!";
        saveBtn.style.background="#059669";
        setTimeout(function(){
          if(saveBtn.isConnected){
            saveBtn.textContent="Save";
            saveBtn.style.background=th.buttonColor;
          }
        },1500);
      }catch(err){
        saveBtn.disabled=!1;
        saveBtn.textContent="Save";
        if(isMissingDirErr(err)){
          clearMissingPtLog();
          openPtLogModal("No PT Log folder found to write to. Choose a new location and folder name.","PT Log",pendingFile||null);
        }else{
          showSt("Could not save to folder.",!1);
        }
      }
    })();
  });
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
        openPtLogModal("Previous folder was deleted. Choose a new location and folder name.","PT Log",pendingFile||null);
      }else{
        showSt("Could not rename in place. Try Move Location.",!1);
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
      showSt("Could not open selected location. Please try again.",!1);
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
  if(!a.__ptLoaded)return;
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
  var syncUrl=CFG.registeredPoniesUrl;
  var reqHeaders={};
  if(CFG.syncToken){
    reqHeaders["X-Sync-Token"]=CFG.syncToken;
  }
  fetch(syncUrl,{method:"GET",mode:"cors",headers:reqHeaders}).then(function(res){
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
  var th=T();
  var cdInfo=getDailyGiftCooldownInfo();
  var btns=u.querySelectorAll('button[data-gift-pony]');
  for(var i=0;i<btns.length;i++){
    var btn=btns[i];
    var pid=btn.getAttribute("data-gift-pony");
    if(!pid||(targetId&&pid!==targetId))continue;
    var rp=a.__ptRPById&&a.__ptRPById[pid]?a.__ptRPById[pid]:{id:pid,name:""};
    var gifted=hasGiftedToday(rp),busy=Boolean(a.__ptGFInFlight[pid]);
    var wrap=btn.closest?btn.closest("[data-gift-wrap]"):btn.parentNode;
    if(gifted){
      btn.disabled=!0;
      btn.textContent="\\u{1F381} Gift";
      btn.style.background="#4b5563";
      btn.style.color="#d1d5db";
      btn.style.border="1px solid #6b7280";
      btn.style.opacity="0.65";
      btn.style.cursor="not-allowed";
      btn.style.pointerEvents="none";
      btn.title=cdInfo.title;
      if(wrap&&wrap.hasAttribute&&wrap.hasAttribute("data-gift-wrap")){
        wrap.title=cdInfo.title;
        wrap.style.cursor="not-allowed";
      }
    }else if(busy){
      btn.disabled=!0;
      btn.textContent="...";
      btn.style.background=th.buttonColor;
      btn.style.color=th.buttonTextColor;
      btn.style.border="1px solid "+th.borderColor;
      btn.style.opacity="0.75";
      btn.style.cursor="wait";
      btn.style.pointerEvents="none";
      btn.title="Sending free gift...";
      if(wrap&&wrap.hasAttribute&&wrap.hasAttribute("data-gift-wrap")){
        wrap.title="Sending free gift...";
        wrap.style.cursor="wait";
      }
    }else{
      btn.disabled=!1;
      btn.textContent="\\u{1F381} Gift";
      btn.style.background=th.buttonColor;
      btn.style.color=th.buttonTextColor;
      btn.style.border="1px solid "+th.borderColor;
      btn.style.opacity="1";
      btn.style.cursor="pointer";
      btn.style.pointerEvents="auto";
      btn.title="Send +100 Free Daily Gift";
      if(wrap&&wrap.hasAttribute&&wrap.hasAttribute("data-gift-wrap")){
        wrap.title="Send +100 Free Daily Gift";
        wrap.style.cursor="pointer";
      }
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
    var token=CFG.syncToken||(typeof localStorage!=="undefined"&&localStorage.getItem("pt_sync_token"))||"";
    if(!token){
      var guestGiftUrl=CFG.sendFreeGiftUrl+"?targetPonyId="+encodeURIComponent(rp.id)+"&username="+encodeURIComponent(rp.name||"")+"&dateStr="+encodeURIComponent(todayStr())+"&timestamp="+Date.now();
      var doneGuest=function(){
        a.__ptGF[giftKey(rp.id)]=todayStr();
        $("dailyFreeGifts",a.__ptGF);
        finishUi({ok:!0,dateStr:todayStr()});
      };
      fetch(guestGiftUrl,{method:"GET",mode:"cors",keepalive:!0}).then(doneGuest).catch(function(){
        try{
          var gimg=new Image();
          gimg.src=guestGiftUrl;
        }catch(e){}
        doneGuest();
      });
      return;
    }
    var giftHeaders={"Content-Type":"application/json","X-Sync-Token":token};
    fetch(CFG.sendFreeGiftUrl,{
      method:"POST",
      mode:"cors",
      headers:giftHeaders,
      body:JSON.stringify({
        token:token,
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
  if(!rp||!rp.id)return;
  var payload={
    sourcePonyId:CFG.sourcePonyId||"",
    username:username,
    targetPonyId:rp.id,
    color:color||"#ec4899",
    timestamp:Date.now()
  };
  if(CFG.syncToken){payload.token=CFG.syncToken;}
  if(rp.id){
    a.__ptCP[rp.id]=!0;
    $("connectedPonies",a.__ptCP);
  }
  var scheduleRefresh=function(){
    setTimeout(syncRegisteredPonies,2000);
    setTimeout(syncRegisteredPonies,5000);
  };
  var beaconUrl=K+"?"+(CFG.syncToken?"token="+encodeURIComponent(CFG.syncToken)+"&":"")+"username="+encodeURIComponent(username)+"&targetPonyId="+encodeURIComponent(rp.id)+"&color="+encodeURIComponent(color||"#ec4899")+"&timestamp="+Date.now();
  try{
    var syncHeaders={"Content-Type":"application/json"};
    if(CFG.syncToken){syncHeaders["X-Sync-Token"]=CFG.syncToken;}
    fetch(K,{
      method:"POST",
      mode:"cors",
      headers:syncHeaders,
      body:JSON.stringify(payload),
      keepalive:!0
    }).then(function(res){
      if(!res.ok)throw new Error("sync");
      scheduleRefresh();
    }).catch(function(){
      try{
        var img=new Image();
        img.src=beaconUrl;
        scheduleRefresh();
      }catch(e){}
    });
  }catch(err){
    try{
      var img2=new Image();
      img2.src=beaconUrl;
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
    var rmHeaders={"Content-Type":"application/json"};
    if(CFG.syncToken){rmHeaders["X-Sync-Token"]=CFG.syncToken;}
    fetch(CFG.removeFriendUrl,{
      method:"POST",
      mode:"cors",
      headers:rmHeaders,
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
  var th=T();
  var en=c("pt-fo-ns-enabled"),ev=c("pt-fo-ns-every"),dur=c("pt-fo-ns-dur"),muteBtn=c("pt-fo-ns-mute"),vol=c("pt-fo-ns-vol"),volVal=c("pt-fo-ns-vol-val"),typ=c("pt-fo-ns-type");
  if(en)en.checked=ns.enabled;
  if(ev)ev.checked=ns.notifyEveryMessage;
  if(dur)dur.value=String(ns.duration);
  if(muteBtn){
    muteBtn.textContent=ns.muted?"\\u{1F507} Muted":"\\u{1F50A} Sound";
    muteBtn.style.background=ns.muted?"#4b5563":th.bgColor;
    muteBtn.style.color=ns.muted?"#e5e7eb":th.textColor;
    muteBtn.style.border="1px solid "+(ns.muted?"#6b7280":th.borderColor);
    muteBtn.title=ns.muted?"Notification sound is muted (click to unmute)":"Click to mute notification sound";
  }
  var vp=Math.round(ns.soundVolume*100);
  if(vol)vol.value=String(vp);
  if(volVal)volVal.textContent=vp+"%";
  if(typ)typ.value=ns.soundType;
}
async function loadSavedFriendsFromFile(dir){
  if(!dir)return;
  try{
    var perm="granted";
    if(typeof dir.queryPermission==="function"){
      perm=await dir.queryPermission({mode:"readwrite"});
    }
    if(perm==="granted"&&typeof dir.getFileHandle==="function"){
      var fh=await dir.getFileHandle("saved-friends.json",{create:!1});
      var f=await fh.getFile();
      var txt=await f.text();
      var arr=JSON.parse(txt);
      if(Array.isArray(arr)&&arr.length>0){
        var merged=a.__ptAF.slice();
        var changed=!1;
        for(var ai=0;ai<arr.length;ai++){
          var item=arr[ai];
          if(item&&item.username){
            var kname=normName(item.username);
            var found=!1;
            for(var fi=0;fi<merged.length;fi++){
              if(normName(merged[fi].username)===kname){found=!0;break;}
            }
            if(!found){
              merged.push(item);
              changed=!0;
            }
            if(item.color){a.__ptHF[kname]=item.color;}
          }
        }
        if(changed){
          a.__ptAF=merged;
          et();
          nt();
          var modal=c("pt-friends-only-modal");
          if(modal&&modal.style.display!=="none"){w();}
        }
      }
    }
  }catch(e){}
}
function dt(){
  Promise.all([Y("friends"),Y("dirHandle"),Y("addedFriends"),Y("highlightedFriends"),Y("registeredPonies"),Y("connectedPonies"),Y("dailyFreeGifts"),Y("notifSettings"),Y("notifiedToday"),Y("removedPonies"),Y("dirParentHandle"),Y("logFolderName"),Y("highlightDisabledFriends")]).then(async function(t){
    var e=Array.isArray(t[0])?t[0]:null;
    if(t[1]&&(x=t[1],loadSavedFriendsFromFile(x)),t[10]&&(a.__ptLogParent=t[10]),typeof t[11]==="string"&&t[11].trim()&&(a.__ptLogName=t[11].trim()),x&&!a.__ptLogName&&x.name&&(a.__ptLogName=x.name),t[2]&&Array.isArray(t[2])&&(a.__ptAF=t[2]),t[3]&&typeof t[3]=="object"&&(a.__ptHF=t[3]),t[12]&&typeof t[12]=="object"&&(a.__ptHFD=t[12]),t[4]&&typeof t[4]=="object"){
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
    if(x){
      await loadSavedFriendsFromFile(x);
    }
    a.__ptLoaded=!0;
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
    a.__ptInitialScanDone=!0;
    syncRegisteredPonies();
  }).catch(function(){
    a.__ptIDBReady=!0;
    ot();
    a.__ptInitialScanDone=!0;
    syncRegisteredPonies();
  });
  setTimeout(function(){
    if(!a.__ptIDBReady){
      a.__ptIDBReady=!0;
      ot();
      a.__ptInitialScanDone=!0;
    }
  },1500);
}
function H(t){
  return String(t||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function E(t,fromAuthorEl){
  if(!t)return"";
  var e=String(t).trim();
  e=e.replace(/^\\[(party|whisper|guild|say|system|pm|to\\s+[^\\]]+|from\\s+[^\\]]+)\\]\\s*/i,"");
  e=e.replace(/^\\((party|whisper|guild|say|system|pm)\\)\\s*/i,"");
  e=e.replace(/^\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:AM|PM|am|pm)?\\s*/i,"");
  if(fromAuthorEl){
    if(e.startsWith("[")&&e.endsWith("]:"))e=e.slice(1,-2);
    else if(e.startsWith("[")&&e.endsWith("]"))e=e.slice(1,-1);
    else if(e.endsWith("]:"))e=e.slice(0,-2);
  }else{
    e.startsWith("[")&&(e=e.slice(1));
    var n=e.indexOf("]:");
    if(n>0)e=e.slice(0,n);
    else if(e.endsWith("]"))e=e.slice(0,-1);
    else{
      var r=e.match(/^([^\\]]+?\\])\\s+[\\s\\S]+/);
      r&&r[1]&&(e=r[1].slice(0,-1));
    }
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
  p.style.cssText="position:fixed;left:"+s+"px;top:"+g+"px;width:"+o+"px;background:var(--pt-bg);border:2px solid var(--pt-border);border-radius:12px;padding:14px;box-shadow:0 12px 36px rgba(0,0,0,0.85);color:"+th.textColor+";z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;";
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
        '<button id="pt-fo-confirm-cancel" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Cancel</button>'+
        '<button id="pt-fo-confirm-next" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid var(--pt-border);padding:5px 14px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Continue</button>'+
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
        '<button id="pt-fo-confirm-cancel" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Cancel</button>'+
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
  p.style.cssText="position:fixed;left:"+s+"px;top:"+g+"px;width:"+o+"px;background:var(--pt-bg);border:2px solid var(--pt-border);border-radius:12px;padding:12px 14px;box-shadow:0 12px 36px rgba(0,0,0,0.85);color:"+th.textColor+";z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;pointer-events:auto;";
  var f=(t.username||"").toLowerCase();
  var existingCol=a.__ptHF&&a.__ptHF[f];
  var inGameCol=t.color;
  var b=existingCol||(!isDefaultColor(inGameCol)?inGameCol:"")||th.buttonColor||"#ec4899";
  var isDisabled=Boolean(a.__ptHFD&&a.__ptHFD[f]);
  var rp=findRegisteredPony(t.username);
  var connected=isConnectedPony(rp);
  var canAutoConnect=Boolean(rp&&rp.id&&CFG.syncToken&&CFG.sourcePonyId&&rp.id!==CFG.sourcePonyId&&!connected);
  var canGift=canGiftPony(rp);
  var giftedToday=hasGiftedToday(rp);
  var giftBusy=Boolean(rp&&a.__ptGFInFlight[rp.id]);
  var regBanner="";
  var isFriended=isSavedFriend(t.username);
  if(rp){
    var cdInfo=getDailyGiftCooldownInfo();
    var popupGiftRow=canGift
      ?'<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:2px;">'+
          '<span id="pt-fo-popup-gift-wrap" title="'+(giftedToday?H(cdInfo.title):"Send +100 Free Daily Gift")+'" style="display:inline-flex;cursor:'+(giftedToday?"not-allowed":giftBusy?"wait":"pointer")+';">'+
            '<button type="button" id="pt-fo-popup-gift" '+(giftedToday||giftBusy?"disabled":"")+' style="background:'+(giftedToday?"#4b5563":th.buttonColor)+';color:'+(giftedToday?"#d1d5db":th.buttonTextColor)+';border:1px solid '+(giftedToday?"#6b7280":"var(--pt-border)")+';opacity:'+(giftedToday?"0.65":giftBusy?"0.75":"1")+';padding:3px 8px;border-radius:6px;font-size:10px;font-weight:bold;pointer-events:'+(giftedToday||giftBusy?"none":"auto")+';white-space:nowrap;">'+(giftBusy?"Sending...":"\\u{1F381} Gift")+'</button>'+
          '</span>'+
          '<span id="pt-fo-popup-gift-msg" style="font-size:10px;color:'+th.textColor+';opacity:0.8;">'+(giftedToday?"Resets in "+cdInfo.timeStr:"Send +100 Free Gift")+'</span>'+
        '</div>'
      :"";
    regBanner=
      '<div style="font-size:11px;color:'+th.textColor+';margin-bottom:8px;display:flex;flex-direction:column;gap:6px;background:rgba(16,185,129,0.12);border:1px solid '+(connected?"rgba(34,197,94,0.5)":"rgba(16,185,129,0.35)")+';padding:6px 8px;border-radius:8px;">'+
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">'+
          '<span style="display:flex;align-items:center;gap:6px;color:#34d399;font-weight:bold;"><span>'+(connected?"Connected on Pony Network":"Registered Pony: "+H(rp.name))+'</span></span>'+
          '<a id="pt-fo-popup-profile" href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';padding:2px 8px;border-radius:5px;font-size:10px;font-weight:bold;text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;gap:3px;" title="Open '+H(rp.name)+' profile in a new tab">Profile &#8599;</a>'+
        '</div>'+
        (!connected
          ?'<div style="font-size:10px;color:#34d399;opacity:0.95;display:flex;align-items:center;gap:4px;"><span>&#10003;</span><span>Will also be added on Pony Network</span></div>'
          :"")+
        popupGiftRow+
      '</div>';
  }
  p.innerHTML=
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
      '<span style="font-size:13px;font-weight:bold;color:'+th.textColor+';display:flex;align-items:center;gap:6px;"><span>\\u{1F984}</span> '+(rp?"Pony Network Friend":"Add Friend")+'</span>'+
      '<button id="pt-fo-popup-close-x" style="background:transparent;border:none;color:'+th.textColor+';opacity:0.75;font-size:14px;cursor:pointer;padding:0;line-height:1;" title="Close">\\u2715</button>'+
    '</div>'+
    '<div style="font-size:12px;color:'+th.textColor+';opacity:0.9;margin-bottom:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+(isFriended?'<strong>'+H(t.username)+'</strong> is in Friends':'Add <strong>'+H(t.username)+'</strong> to Friends?')+'</div>'+
    regBanner+
    '<div style="display:flex;align-items:center;justify-content:space-between;background:var(--pt-row-bg);border:1px solid var(--pt-border);padding:6px 10px;border-radius:8px;margin-bottom:8px;">'+
      '<label style="font-size:11px;color:'+th.textColor+';opacity:0.85;font-weight:bold;">Highlight Color:</label>'+
      '<input type="color" id="pt-fo-popup-color" value="'+b+'" style="width:36px;height:24px;border:none;background:transparent;cursor:pointer;padding:0;" />'+
    '</div>'+
    '<div style="display:flex;align-items:center;justify-content:space-between;background:var(--pt-row-bg);border:1px solid var(--pt-border);padding:6px 10px;border-radius:8px;margin-bottom:12px;">'+
      '<label style="font-size:11px;color:'+th.textColor+';opacity:0.85;font-weight:bold;cursor:pointer;display:flex;align-items:center;gap:6px;"><input type="checkbox" id="pt-fo-popup-highlight-toggle" '+(isDisabled?"":"checked")+' style="cursor:pointer;" /> Enable Chat Highlight</label>'+
    '</div>'+
    '<div style="display:flex;justify-content:flex-end;gap:8px;">'+
      '<button id="pt-fo-popup-cancel" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:5px 12px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Cancel</button>'+
      '<button id="pt-fo-popup-confirm" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid var(--pt-border);padding:5px 14px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">'+(isFriended?"Update Color":"Add Friend")+'</button>'+
    '</div>';
  if(a.__ptActivePopupClose){
    a.__ptActivePopupClose();
    a.__ptActivePopupClose=null;
  }
  (u.body||u.documentElement).appendChild(p);
  var d=function(){
    p.remove();
    u.removeEventListener("mousedown",m,!0);
    if(a.__ptActivePopupClose===d){a.__ptActivePopupClose=null;}
  };
  a.__ptActivePopupClose=d;
  var m=function(ev){p.contains(ev.target)||d();};
  setTimeout(function(){u.addEventListener("mousedown",m,!0);},100);
  var v=c("pt-fo-popup-close-x");v&&(v.onclick=d);
  var y=c("pt-fo-popup-cancel");y&&(y.onclick=d);
  var prof=c("pt-fo-popup-profile");
  prof&&(prof.onclick=function(ev){ev.stopPropagation();});
  var pgift=c("pt-fo-popup-gift"),pgwrap=c("pt-fo-popup-gift-wrap"),pgmsg=c("pt-fo-popup-gift-msg");
  if(pgift&&rp){
    pgift.onclick=function(ev){
      ev.stopPropagation();
      if(hasGiftedToday(rp)||a.__ptGFInFlight[rp.id])return;
      pgift.disabled=!0;
      pgift.textContent="Sending...";
      pgift.style.pointerEvents="none";
      if(pgwrap){pgwrap.style.cursor="wait";}
      if(pgmsg){pgmsg.textContent="";}
      sendFreeGift(rp,function(res){
        var liveBtn=c("pt-fo-popup-gift"),liveWrap=c("pt-fo-popup-gift-wrap"),liveMsg=c("pt-fo-popup-gift-msg");
        if(!liveBtn)return;
        var liveCd=getDailyGiftCooldownInfo();
        if(res&&res.ok){
          liveBtn.disabled=!0;
          liveBtn.textContent="\\u{1F381} Gift";
          liveBtn.style.background="#4b5563";
          liveBtn.style.color="#d1d5db";
          liveBtn.style.border="1px solid #6b7280";
          liveBtn.style.opacity="0.65";
          liveBtn.style.pointerEvents="none";
          if(liveWrap){liveWrap.title=liveCd.title;liveWrap.style.cursor="not-allowed";}
          liveMsg&&(liveMsg.textContent="+100 Love sent!");
        }else if(res&&res.alreadySent){
          liveBtn.disabled=!0;
          liveBtn.textContent="\\u{1F381} Gift";
          liveBtn.style.background="#4b5563";
          liveBtn.style.color="#d1d5db";
          liveBtn.style.border="1px solid #6b7280";
          liveBtn.style.opacity="0.65";
          liveBtn.style.pointerEvents="none";
          if(liveWrap){liveWrap.title=liveCd.title;liveWrap.style.cursor="not-allowed";}
          liveMsg&&(liveMsg.textContent="Cooldown: "+liveCd.timeStr);
        }else{
          liveBtn.disabled=!1;
          liveBtn.textContent="\\u{1F381} Gift";
          liveBtn.style.pointerEvents="auto";
          if(liveWrap){liveWrap.title="Retry +100 Free Daily Gift";liveWrap.style.cursor="pointer";}
          liveMsg&&(liveMsg.textContent="Retry");
        }
      });
    };
  }
  var R=c("pt-fo-popup-confirm");
  R&&(R.onclick=function(){
    var col=c("pt-fo-popup-color"),st=col?col.value:(th.buttonColor||"#ec4899"),vt=!1;
    var hToggle=c("pt-fo-popup-highlight-toggle");
    var enableHighlight=hToggle?hToggle.checked:!0;
    for(var W=0;W<a.__ptAF.length;W++){
      if(a.__ptAF[W].username.toLowerCase()===f){a.__ptAF[W].color=st;vt=!0;break;}
    }
    vt||a.__ptAF.unshift({username:t.username,color:st,timestamp:Date.now()});
    a.__ptHF[f]=st;
    if(enableHighlight){
      if(a.__ptHFD){delete a.__ptHFD[f];}
    }else{
      a.__ptHFD=a.__ptHFD||{};
      a.__ptHFD[f]=!0;
    }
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
function findChatNameEl(root){
  if(!root||!root.querySelector)return null;
  return root.querySelector(".chat-line-name-content")||root.querySelector(".chat-line-name")||root.querySelector(".chat-line-author")||root.querySelector("[class*='chat-line-name']");
}
function resolveChatLine(el){
  if(!el||el.nodeType!==1)return null;
  if(el.id&&el.id.startsWith("pt-"))return null;
  if(el.closest&&el.closest("#pt-friends-only-hud, #pt-friends-only-modal, #pt-fo-add-popup, #pt-fo-confirm-popup, #pt-fo-log-popup, #pt-fo-toast-wrap"))return null;
  if(el.matches&&el.matches(".chat-line, .chat-message"))return el;
  var up=el.closest&&el.closest(".chat-line, .chat-message");
  if(up)return up;
  if(el.matches&&el.matches("[class*='chat-line']")){
    var p=el.parentElement;
    while(p&&p!==u.body){
      if(p.matches&&p.matches(".chat-line, .chat-message"))return p;
      if(findChatNameEl(p))return p;
      p=p.parentElement;
    }
    return el;
  }
  return null;
}
function handleChatNameClick(ev){
  if(!ev)return;
  if(ev.button!==0&&ev.button!==undefined)return;
  var target=ev.target;
  if(!target||target.nodeType!==1)return;
  if(target.closest&&target.closest("#pt-friends-only-hud, #pt-friends-only-modal, #pt-fo-add-popup, #pt-fo-confirm-popup, #pt-fo-log-popup, #pt-fo-toast-wrap")){
    return;
  }
  var sel=a.getSelection?a.getSelection().toString():"";
  if(sel&&sel.trim().length>0)return;

  var authorEl=target.closest?target.closest(".chat-line-name-content, .chat-line-name, .chat-line-author, [class*='chat-line-name'], [class*='chat-line-author'], .chat-author, [class*='chat-author']"):null;
  var line=resolveChatLine(target);

  if(!authorEl&&line){
    var authorInLine=findChatNameEl(line);
    if(authorInLine&&(authorInLine===target||authorInLine.contains(target))){
      authorEl=authorInLine;
    }else{
      var msgEl=line.querySelector?line.querySelector(".chat-line-message, .chat-message-text, .chat-line-text, [class*='chat-line-message'], [class*='chat-line-text']"):null;
      if(msgEl&&(msgEl===target||msgEl.contains(target))){
        return;
      }
      if(authorInLine){
        authorEl=authorInLine;
      }
    }
  }

  if(!authorEl&&!line)return;

  var nameEl=authorEl||(line?findChatNameEl(line):null);
  var rawText=nameEl?V(nameEl).trim():"";
  var cleanName=E(rawText,!0);

  if(!cleanName||cleanName.length<1||cleanName.length>120){
    if(line){
      var fullLine=V(line).trim();
      var bIdx=fullLine.indexOf("[");
      if(bIdx>=0){
        var eIdx=fullLine.indexOf("]",bIdx);
        if(eIdx>bIdx){
          cleanName=E(fullLine.slice(bIdx+1,eIdx),!1);
        }
      }
    }
  }

  if(!cleanName||cleanName.length<1||cleanName.length>120)return;
  var kname=normName(cleanName);
  if(mt.has(kname))return;

  var inGameColor="";
  if(nameEl){
    try{
      var compColor=a.getComputedStyle?a.getComputedStyle(nameEl).color:nameEl.style.color;
      var hex=rgbToHex(compColor);
      if(hex&&!isDefaultColor(hex)){
        inGameColor=hex;
      }
    }catch(e){}
  }
  if(!inGameColor&&authorEl){
    try{
      var compColor2=a.getComputedStyle?a.getComputedStyle(authorEl).color:authorEl.style.color;
      var hex2=rgbToHex(compColor2);
      if(hex2&&!isDefaultColor(hex2)){
        inGameColor=hex2;
      }
    }catch(e){}
  }

  if((ev.ctrlKey||ev.metaKey)){
    var rp=findRegisteredPony(cleanName);
    if(rp&&rp.id){
      a.open(getProfileUrl(rp),"_blank");
      return;
    }
  }

  ut({username:cleanName,color:inGameColor},ev);
}
function nt(){
  for(var t=u.querySelectorAll(".chat-line, [class*='chat-line'], .chat-message"),e=0;e<t.length;e++){
    var n=t[e];
    var r=findChatNameEl(n);
    if(!r)continue;
    r.style.cursor="pointer";
    r.title="Click to add friend / open profile";
    var i=V(r).trim(),o=normName(E(i,!0));
    var isFriend=isSavedFriend(o);
    var isDisabled=a.__ptHFD&&a.__ptHFD[o];
    var l=(isFriend&&!isDisabled&&o&&a.__ptHF&&a.__ptHF[o])?a.__ptHF[o]:"";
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
function rt(t,e,n,isNewLine){
  var r=E(t,!0);
  if(!(!r||r.length<1||r.length>120)){
    var i=normName(r);
    if(!mt.has(i)){
      var msgTxt=String(e||"").trim();
      notifyFriendLogin(r,msgTxt||("Spoke in chat ("+(n||"say")+")"),"chat",isNewLine);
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
    if(e==="img"){
      var alt=t.getAttribute("alt")||"";
      if(alt&&alt.trim())return alt;
      if(t.getAttribute("aria-hidden")==="true")return"";
      var n=t.getAttribute("aria-label")||t.getAttribute("title")||"";
      return n&&n.trim()?n.trim():"";
    }
    if(e==="svg"){
      if(t.getAttribute("aria-hidden")==="true")return"";
      var salt=t.getAttribute("alt")||"";
      return salt&&salt.trim()?salt.trim():"";
    }
    var r="",i=t.childNodes;
    if(i&&i.length>0)for(var o=0;o<i.length;o++)r+=V(i[o]);
    else r=t.textContent||t.innerText||"";
    return r;
  }
  return"";
}
function Z(t,fromDeferred){
  var line=resolveChatLine(t)||t;
  if(!(!line||line.nodeType!==1)&&!(line.id&&line.id.startsWith("pt-"))&&!(line.closest&&line.closest("#pt-friends-only-hud, #pt-friends-only-modal, #pt-fo-add-popup, #pt-fo-confirm-popup, #pt-fo-log-popup, #pt-fo-toast-wrap"))){
    var e=V(line).trim();
    if(!(!e||e.length>2500)&&!e.startsWith("---")){
      var n="say",r=e.toLowerCase();
      r.includes("[party]")||r.includes("(party)")?n="party":r.includes("[whisper")||r.includes("(whisper)")?n="whisper":(r.includes("[guild]")||r.includes("(guild)"))&&(n="guild");
      var i=line.matches&&line.matches(".chat-line-name-content, .chat-line-name, .chat-line-author, [class*='chat-line-name']")?line:findChatNameEl(line);
      if(i){
        var o=V(i).trim(),l=E(o,!0);
        if(l.length>0&&l.length<=120){
          var msgEl=line.querySelector?(line.querySelector(".chat-line-message, .chat-message-text, .chat-line-text, [class*='chat-line-message'], [class*='chat-line-text']")):null;
          var s="";
          if(msgEl){
            s=V(msgEl).trim();
          }else{
            var oIdx=o?e.indexOf(o):-1;
            s=oIdx>=0?e.slice(oIdx+o.length):e.replace(o,"");
            s=s.replace(/^[:\\]\\s]+/,"").trim();
            var g=e.match(/(\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:AM|PM|am|pm)?)/i),p=g?g[1].trim():"";
            p&&s.startsWith(p)&&(s=s.slice(p.length).trim());
          }
          if(!fromDeferred&&a.__ptInitialScanDone&&!s&&a.__ptPendingEmptyLines&&!a.__ptPendingEmptyLines.has(line)){
            a.__ptPendingEmptyLines.add(line);
            setTimeout(function(){Z(line,!0);},45);
            return;
          }
          var sig=normName(l)+"\\x00"+s+"\\x00"+n+"\\x00"+e.replace(/\\s+/g," ");
          var prevSig=a.__ptSeenLineSigs?a.__ptSeenLineSigs.get(line):void 0;
          var isNewLine=Boolean(a.__ptInitialScanDone&&prevSig!==sig);
          if(a.__ptInitialScanDone||prevSig===void 0){
            a.__ptSeenLineSigs&&a.__ptSeenLineSigs.set(line,sig);
          }
          rt(l,s,n,isNewLine);
          return;
        }
      }
      if(e.includes("rejoined")&&!e.includes("["))return;
      var f=e.match(/(?:\\[(?:party|whisper|guild|say|system|pm)\\]\\s*)?(\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:AM|PM|am|pm)?)\\s*\\[(.*)/i);
      if(f){
        var b="["+f[2],d=b.indexOf("]");
        if(d>0){
          var m=b.slice(0,d),v=E(m,!1),y=b.slice(d+1).replace(/^[:\\s]+/,"").trim();
          if(v.length>0&&v.length<=120){
            var fSig=normName(v)+"\\x00"+y+"\\x00"+n+"\\x00"+e.replace(/\\s+/g," ");
            var fPrev=a.__ptSeenLineSigs?a.__ptSeenLineSigs.get(line):void 0;
            var isNewFallback=Boolean(a.__ptInitialScanDone&&fPrev!==fSig);
            if(a.__ptInitialScanDone||fPrev===void 0){
              a.__ptSeenLineSigs&&a.__ptSeenLineSigs.set(line,fSig);
            }
            rt(v,y,n,isNewFallback);
          }
        }
      }
    }
  }
}
function ot(){
  var primary=u.querySelectorAll(".chat-line, .chat-message");
  if(primary.length>0){
    for(var e=0;e<primary.length;e++)Z(primary[e]);
    return;
  }
  for(var fallback=u.querySelectorAll("[class*='chat-line']"),fi=0;fi<fallback.length;fi++){
    var line=resolveChatLine(fallback[fi]);
    if(line)Z(line);
  }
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
        ?'<span data-gift-wrap="'+H(rp.id)+'" title="'+H(cdInfo.title)+'" style="display:inline-flex;flex-shrink:0;cursor:not-allowed;"><button type="button" data-gift-pony="'+H(rp.id)+'" disabled style="background:#4b5563;color:#d1d5db;border:1px solid #6b7280;opacity:0.65;padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;pointer-events:none;white-space:nowrap;">\\u{1F381} Gift</button></span>'
        :gifting
          ?'<span data-gift-wrap="'+H(rp.id)+'" title="Sending free gift..." style="display:inline-flex;flex-shrink:0;cursor:wait;"><button type="button" data-gift-pony="'+H(rp.id)+'" disabled style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid var(--pt-border);opacity:0.75;padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;pointer-events:none;white-space:nowrap;">...</button></span>'
          :'<span data-gift-wrap="'+H(rp.id)+'" title="Send +100 Free Daily Gift to '+H(rp.name)+'" style="display:inline-flex;flex-shrink:0;cursor:pointer;"><button type="button" data-gift-pony="'+H(rp.id)+'" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid var(--pt-border);padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;white-space:nowrap;">\\u{1F381} Gift</button></span>')
    :"";
  n.style.cssText="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:var(--pt-row-bg);color:"+th.textColor+";border:1px solid var(--pt-border);border-radius:8px;margin-bottom:6px;gap:6px;cursor:pointer;";
  if(e){
    var r=t.username.toLowerCase(),i=a.__ptHF[r]||t.color||th.buttonColor||"#ec4899";
    var isDisabled=Boolean(a.__ptHFD&&a.__ptHFD[r]);
    var nameHtml=rp
      ?'<a href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" data-pony-profile="'+H(rp.id)+'" data-friend-label="'+H(r)+'" style="font-weight:bold;color:'+i+';font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none;cursor:pointer;" title="Open '+H(rp.name)+' profile in a new tab">'+H(t.username)+'</a><span style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';font-size:9px;padding:1px 5px;border-radius:999px;flex-shrink:0;opacity:0.9;" title="Registered on Pony Network">\\u{1F984}</span>'
      :'<div data-friend-label="'+H(r)+'" style="font-weight:bold;color:'+i+';font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+H(t.username)+'</div>';
    n.innerHTML=
      '<div style="display:flex;align-items:center;gap:8px;flex:1;overflow:hidden;">'+
        '<input type="color" data-saved-color="'+H(r)+'" value="'+i+'" style="width:24px;height:24px;border:none;background:transparent;cursor:pointer;padding:0;flex-shrink:0;" title="Change highlight color" />'+
        '<label title="Enable/disable highlight" style="display:inline-flex;align-items:center;cursor:pointer;flex-shrink:0;"><input type="checkbox" data-highlight-toggle="'+H(r)+'" '+(isDisabled?"":"checked")+' style="cursor:pointer;"/></label>'+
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
      ?'<div style="display:flex;align-items:center;gap:6px;flex:1;overflow:hidden;"><a href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" data-pony-profile="'+H(rp.id)+'" style="font-weight:bold;color:'+th.textColor+';font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none;cursor:pointer;" title="Click to open '+H(rp.name)+' profile in a new tab">'+H(t.username)+'</a><span style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';font-size:9px;padding:1px 5px;border-radius:999px;flex-shrink:0;opacity:0.9;" title="Registered on Pony Network">\\u{1F984}</span></div>'
      :'<div style="font-weight:bold;color:'+th.textColor+';font-size:13px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="Click to add friend">'+H(t.username)+"</div>";
    n.innerHTML=allNameHtml+friendedCheck+o+giftBtnHtml+'<div style="color:'+th.textColor+';opacity:0.6;font-size:11px;flex-shrink:0;">'+new Date(t.timestamp).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+"</div>";
    var allLinkEl=n.querySelector("a[data-pony-profile]");
    if(allLinkEl){
      allLinkEl.onmouseenter=function(){allLinkEl.style.textDecoration="underline";};
      allLinkEl.onmouseleave=function(){allLinkEl.style.textDecoration="none";};
      allLinkEl.onclick=function(ev){ev.stopPropagation();};
    }
    n.onclick=function(l){
      if(l.target.tagName==="INPUT"||l.target.tagName==="BUTTON"||l.target.tagName==="A"||(l.target.closest&&l.target.closest("a, [data-gift-wrap]")))return;
      ut(t,l);
    };
  }
  var giftWrap=n.querySelector("[data-gift-wrap]");
  if(giftWrap){
    giftWrap.onclick=function(ev){ev.stopPropagation();};
  }
  var giftBtn=n.querySelector("button[data-gift-pony]");
  if(giftBtn&&rp){
    giftBtn.onclick=function(ev){
      ev.stopPropagation();
      if(hasGiftedToday(rp)||a.__ptGFInFlight[rp.id])return;
      giftBtn.disabled=!0;
      giftBtn.textContent="...";
      giftBtn.style.pointerEvents="none";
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
  for(var h=t.querySelectorAll("input[data-highlight-toggle]"),hi=0;hi<h.length;hi++){
    h[hi].onchange=function(o){
      var l=o.target.getAttribute("data-highlight-toggle"),checked=o.target.checked;
      if(checked){
        if(a.__ptHFD){delete a.__ptHFD[l];}
      }else{
        a.__ptHFD=a.__ptHFD||{};
        a.__ptHFD[l]=!0;
      }
      A(!0);F(!0);nt();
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
  var bgOp=typeof th.bookmarkletBgOpacity==="number"?th.bookmarkletBgOpacity:1;
  var transVal=Math.max(0,Math.min(0.85,1-bgOp));
  var transPct=Math.round(transVal*100);
  var transBorders=Boolean(th.bookmarkletTransparentBorders);
  var t=J("div");
  t.id="pt-friends-only-modal";
  t.style.cssText="display:none;position:fixed;top:60px;right:16px;width:390px;height:460px;min-width:300px;min-height:240px;background:var(--pt-bg);color:"+th.textColor+";border-radius:14px;border:2px solid var(--pt-border);box-shadow:0 12px 40px rgba(0,0,0,0.85);z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;flex-direction:column;overflow:hidden;resize:both;";
  t.innerHTML=
    '<div id="pt-fo-header" style="padding:10px 12px;background:transparent;border-bottom:1px solid var(--pt-border);display:flex;align-items:center;justify-content:space-between;flex-shrink:0;cursor:move;gap:6px;">'+
      '<span style="font-size:12px;font-weight:bold;color:'+th.textColor+';white-space:nowrap;">Pony Friends</span>'+
      '<input id="pt-fo-search" type="text" placeholder="Search..." class="pt-fo-theme-border" style="background:transparent;border:1px solid var(--pt-border);color:'+th.textColor+';padding:4px 8px;border-radius:6px;font-size:11px;outline:none;flex:1;min-width:70px;" />'+
      '<div style="display:flex;align-items:center;gap:4px;">'+
        '<button id="pt-fo-notif-btn" title="Friend Login Notification Settings" style="background:'+(a.__ptNPVisible?th.buttonColor:"transparent")+';color:'+(a.__ptNPVisible?th.buttonTextColor:th.textColor)+';border:1px solid var(--pt-border);padding:3px 6px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">&#128276;</button>'+
        '<button id="pt-fo-settings-btn" title="Bookmarklet Appearance Settings" style="background:'+(a.__ptSettingsVisible?th.buttonColor:"transparent")+';color:'+(a.__ptSettingsVisible?th.buttonTextColor:th.textColor)+';border:1px solid var(--pt-border);padding:3px 6px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;white-space:nowrap;">&#9881;&#65039;</button>'+
        '<button id="pt-fo-backup-btn" style="background:#d97706;color:white;border:none;padding:4px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;white-space:nowrap;">PT Log</button>'+
        '<button id="pt-fo-close-btn" style="background:transparent;border:none;color:'+th.textColor+';font-size:16px;font-weight:bold;cursor:pointer;padding:2px 6px;border-radius:4px;" title="Close">&#10005;</button>'+
      '</div>'+
    '</div>'+
    '<div id="pt-fo-tabs" style="display:flex;background:transparent;border-bottom:1px solid var(--pt-border);padding:4px 8px;gap:6px;flex-shrink:0;">'+
      '<button id="pt-fo-tab-all" style="flex:1;background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid var(--pt-border);padding:5px 8px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">All Ponies</button>'+
      '<button id="pt-fo-tab-friends" style="flex:1;background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:5px 8px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Friends</button>'+
    '</div>'+
    '<div id="pt-fo-notif-panel" style="display:'+(a.__ptNPVisible?"flex":"none")+';flex-direction:column;gap:7px;padding:10px 12px;background:transparent;color:'+th.textColor+';border-bottom:1px solid var(--pt-border);font-size:11px;flex-shrink:0;">'+
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">'+
        '<span style="font-weight:bold;">Notifications</span>'+
        '<button type="button" id="pt-fo-notif-close" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:2px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;">Close</button>'+
      '</div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:6px 10px;">'+
        '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="pt-fo-ns-enabled" '+(ns.enabled?"checked":"")+' /><span>Enabled</span></label>'+
        '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" id="pt-fo-ns-every" '+(ns.notifyEveryMessage?"checked":"")+' /><span>Every message</span></label>'+
      '</div>'+
      '<div style="display:flex;align-items:center;gap:8px;">'+
        '<span style="min-width:74px;opacity:0.88;">Duration (s):</span>'+
        '<input type="number" id="pt-fo-ns-dur" min="0.5" max="30" step="0.5" value="'+ns.duration+'" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:3px 6px;border-radius:6px;font-size:11px;width:70px;outline:none;" />'+
      '</div>'+
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">'+
        '<button type="button" id="pt-fo-ns-mute" class="pt-fo-btn-secondary" style="background:'+(ns.muted?"#4b5563":"transparent")+';color:'+(ns.muted?"#e5e7eb":th.textColor)+';border:1px solid '+(ns.muted?"#6b7280":"var(--pt-border)")+';border-radius:6px;padding:3px 9px;font-size:10px;font-weight:bold;cursor:pointer;white-space:nowrap;">'+(ns.muted?"\\u{1F507} Muted":"\\u{1F50A} Sound")+'</button>'+
        '<select id="pt-fo-ns-type" style="background:var(--pt-bg);color:'+th.textColor+';border:1px solid var(--pt-border);border-radius:6px;padding:2px 6px;font-size:10px;cursor:pointer;">'+
          '<option value="chime"'+(ns.soundType==="chime"?" selected":"")+'>Gentle Chime</option>'+
          '<option value="bell"'+(ns.soundType==="bell"?" selected":"")+'>Soft Bell</option>'+
          '<option value="soft"'+(ns.soundType==="soft"?" selected":"")+'>Warm Drop</option>'+
          '<option value="dew"'+(ns.soundType==="dew"?" selected":"")+'>Wind Chime</option>'+
        '</select>'+
      '</div>'+
      '<div style="display:flex;align-items:center;gap:8px;">'+
        '<span style="min-width:74px;opacity:0.88;">Volume: <strong id="pt-fo-ns-vol-val">'+volPct+'%</strong></span>'+
        '<input type="range" id="pt-fo-ns-vol" min="0" max="100" step="5" value="'+volPct+'" style="flex:1;cursor:pointer;" />'+
      '</div>'+
    '</div>'+
    '<div id="pt-fo-settings-panel" style="display:'+(a.__ptSettingsVisible?"flex":"none")+';flex-direction:column;gap:8px;padding:10px 12px;background:transparent;color:'+th.textColor+';border-bottom:1px solid var(--pt-border);font-size:11px;flex-shrink:0;">'+
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">'+
        '<span style="font-weight:bold;">Bookmarklet Settings</span>'+
        '<button type="button" id="pt-fo-settings-close" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:2px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;">Close</button>'+
      '</div>'+
      '<div style="display:flex;flex-direction:column;gap:4px;">'+
        '<div style="display:flex;align-items:center;justify-content:space-between;">'+
          '<span style="opacity:0.88;">Background Transparency: <strong id="pt-fo-trans-val">'+transPct+'%</strong></span>'+
        '</div>'+
        '<input type="range" id="pt-fo-trans-range" min="0" max="0.85" step="0.05" value="'+transVal+'" style="width:100%;cursor:pointer;" />'+
      '</div>'+
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:2px;">'+
        '<span style="opacity:0.88;">Transparent Borders</span>'+
        '<input type="checkbox" id="pt-fo-border-chk" '+(transBorders?"checked":"")+' style="cursor:pointer;" />'+
      '</div>'+
    '</div>'+
    '<div id="pt-fo-list-items" style="padding:12px;overflow-y:auto;flex:1;background:transparent;"></div>'+
    '<div id="pt-fo-footer" style="padding:8px 10px;background:transparent;border-top:1px solid var(--pt-border);display:flex;gap:6px;flex-shrink:0;align-items:center;">'+
      '<button id="pt-fo-copy-all" class="pt-fo-btn-primary" style="flex:1;background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid var(--pt-border);padding:6px 8px;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">Copy Names</button>'+
      '<button id="pt-fo-save-txt" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:6px 10px;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">.TXT</button>'+
      '<button id="pt-fo-save-json" class="pt-fo-btn-secondary" style="background:transparent;color:'+th.textColor+';border:1px solid var(--pt-border);padding:6px 10px;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;white-space:nowrap;">.JSON</button>'+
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
      unlockAudio();
      a.__ptNPVisible=!a.__ptNPVisible;
      nPanel.style.display=a.__ptNPVisible?"flex":"none";
      if(a.__ptNPVisible){a.__ptSettingsVisible=!1;var sp=c("pt-fo-settings-panel");sp&&(sp.style.display="none");}
      applyTheme();
      syncNotifPanelInputs();
    };
  }
  var stBtn=c("pt-fo-settings-btn"),stPanel=c("pt-fo-settings-panel");
  var transRange=c("pt-fo-trans-range"),transValEl=c("pt-fo-trans-val"),borderChk=c("pt-fo-border-chk"),stClose=c("pt-fo-settings-close");
  if(stBtn&&stPanel){
    stBtn.onclick=function(){
      a.__ptSettingsVisible=!a.__ptSettingsVisible;
      stPanel.style.display=a.__ptSettingsVisible?"flex":"none";
      if(a.__ptSettingsVisible){a.__ptNPVisible=!1;var np=c("pt-fo-notif-panel");np&&(np.style.display="none");}
      applyTheme();
      syncSettingsPanelInputs();
    };
  }
  stClose&&(stClose.onclick=function(){
    a.__ptSettingsVisible=!1;
    stPanel.style.display="none";
    applyTheme();
    syncSettingsPanelInputs();
  });
  transRange&&(transRange.oninput=function(){
    var v=Number(transRange.value);
    var newOpacity=Math.max(0.15,Math.min(1,1-v));
    transValEl&&(transValEl.textContent=Math.round((1-newOpacity)*100)+"%");
    applyTheme({bookmarkletBgOpacity:newOpacity});
    saveBookmarkletSettings();
  });
  borderChk&&(borderChk.onchange=function(){
    applyTheme({bookmarkletTransparentBorders:borderChk.checked});
    saveBookmarkletSettings();
  });
  function syncSettingsPanelInputs(){
    var th=T();
    var bgOp=typeof th.bookmarkletBgOpacity==="number"?th.bookmarkletBgOpacity:1;
    var tv=Math.max(0,Math.min(0.85,1-bgOp));
    if(transRange) transRange.value=tv;
    if(transValEl) transValEl.textContent=Math.round(tv*100)+"%";
    if(borderChk) borderChk.checked=Boolean(th.bookmarkletTransparentBorders);
    if(stBtn){
      stBtn.style.background=a.__ptSettingsVisible?th.buttonColor:"transparent";
      stBtn.style.color=a.__ptSettingsVisible?th.buttonTextColor:th.textColor;
      stBtn.style.border=boxBorderVal;
    }
  }
  var nsEn=c("pt-fo-ns-enabled"),nsEv=c("pt-fo-ns-every"),nsDur=c("pt-fo-ns-dur"),nsMute=c("pt-fo-ns-mute"),nsVol=c("pt-fo-ns-vol"),nsVolV=c("pt-fo-ns-vol-val"),nsTyp=c("pt-fo-ns-type"),nsClose=c("pt-fo-notif-close");
  nsEn&&(nsEn.onchange=function(){updateNotifSettings({enabled:nsEn.checked});});
  nsEv&&(nsEv.onchange=function(){updateNotifSettings({notifyEveryMessage:nsEv.checked});});
  nsDur&&(nsDur.oninput=function(){
    var v=Number(nsDur.value)||3.5;
    updateNotifSettings({duration:v});
  });
  nsDur&&(nsDur.onchange=function(){
    var v=Number(nsDur.value)||3.5;
    updateNotifSettings({duration:v});
  });
  nsClose&&(nsClose.onclick=function(){
    a.__ptNPVisible=!1;
    nPanel.style.display="none";
    applyTheme();
    syncNotifPanelInputs();
  });
  nsMute&&(nsMute.onclick=function(){
    unlockAudio();
    var curNs=getNotifSettings();
    var nextNs=updateNotifSettings({muted:!curNs.muted});
    syncNotifPanelInputs();
    if(!nextNs.muted){playSoftNotifSound(!0);}
  });
  nsTyp&&(nsTyp.onchange=function(){
    unlockAudio();
    updateNotifSettings({soundType:nsTyp.value});
    playSoftNotifSound(!0);
  });
  nsVol&&(nsVol.oninput=function(){
    var vp2=Number(nsVol.value);
    nsVolV&&(nsVolV.textContent=vp2+"%");
    updateNotifSettings({soundVolume:vp2/100});
  });
  nsVol&&(nsVol.onchange=function(){unlockAudio();playSoftNotifSound(!0);});
  var l=c("pt-fo-close-btn");
  l&&(l.onclick=function(){n&&k&&(z=q(n),C=n.scrollTop);t.style.display="none";});
  var s=c("pt-fo-backup-btn");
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
    (async function(){
      await loadSavedFriendsFromFile(x);
      openPtLogModal(null,a.__ptLogName||(x&&x.name)||"PT Log",null);
    })();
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
    t.style.cssText="position:fixed;top:14px;right:16px;background:var(--pt-bg);color:"+th.textColor+";width:42px;height:42px;border-radius:12px;font-size:20px;font-weight:bold;z-index:2147483647;box-shadow:0 8px 32px rgba(0,0,0,0.85);border:2px solid var(--pt-border);font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;user-select:none;";
    t.innerHTML="<span>\\u{1F984}</span>";
    t.title="Open Pony Friends";
    (u.body||u.documentElement).appendChild(t);
    it(t,t);
    t.onclick=function(){
      var e=c("pt-friends-only-modal");
      if(e){
        if(e.style.display==="none"||!e.style.display){
          e.style.display="flex";ht();L();refreshGiftButtonsInDom();syncRegisteredPonies();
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
  unlockAudio();
  syncRegisteredPonies();
  return;
}
unlockAudio();
setInterval(nt,2000);
var yt=new MutationObserver(function(t){
  for(var e=0;e<t.length;e++){
    var mut=t[e];
    if(mut.type==="characterData"){
      var pEl=mut.target&&mut.target.parentElement;
      var lineC=resolveChatLine(pEl);
      if(lineC)Z(lineC);
      continue;
    }
    for(var n=mut.addedNodes,r=0;r<n.length;r++){
      var i=n[r];
      var el=i.nodeType===1?i:i.parentElement;
      if(!el)continue;
      var line=resolveChatLine(el);
      if(line){
        Z(line);
      }else if(el.querySelectorAll){
        var rows=el.querySelectorAll(".chat-line, .chat-message");
        if(rows.length>0){
          for(var s=0;s<rows.length;s++)Z(rows[s]);
        }else{
          for(var fb=el.querySelectorAll("[class*='chat-line']"),fi=0;fi<fb.length;fi++){
            var fbLine=resolveChatLine(fb[fi]);
            if(fbLine)Z(fbLine);
          }
        }
      }
    }
  }
});
yt.observe(u.body||u.documentElement,{childList:!0,subtree:!0,characterData:!0});
if(!a.__ptAudioUnlockBound){
  a.__ptAudioUnlockBound=!0;
  u.addEventListener("pointerdown",function(){a.__ptAC&&a.__ptAC.state==="suspended"&&a.__ptAC.resume().catch(function(){});},{passive:!0});
  u.addEventListener("keydown",function(){a.__ptAC&&a.__ptAC.state==="suspended"&&a.__ptAC.resume().catch(function(){});},{passive:!0});
}
if(a.__ptChatClickHandler){
  u.removeEventListener("click",a.__ptChatClickHandler,!0);
}
a.__ptChatClickHandler=handleChatNameClick;
u.addEventListener("click",handleChatNameClick,!0);
setInterval(ot,3000);
dt();lt();setInterval(lt,10000);setInterval(function(){F(!1);},30000);setInterval(syncRegisteredPonies,15000);setInterval(function(){refreshGiftButtonsInDom();},60000);
}catch(err){console.error("[Pony Friends] Script error:",err);}
})(window,document);`.replace(/\n\s*/g, '');

  return `javascript:${encodeURIComponent(scriptBody)}`;
}
