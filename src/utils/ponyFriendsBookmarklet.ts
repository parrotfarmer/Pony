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
a.__ptCP=a.__ptCP||{};
a.__ptGF=a.__ptGF||{};
a.__ptGFInFlight=a.__ptGFInFlight||{};
a.__ptServerToday=a.__ptServerToday||"";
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
    "#pt-friends-only-modal,#pt-fo-add-popup,#pt-fo-confirm-popup,#pt-friends-only-hud{background:var(--pt-bg);color:var(--pt-text);border-color:var(--pt-border);}"+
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
}

function normName(v){return String(v||"").trim().toLowerCase();}
function indexRegistered(arr){
  if(!Array.isArray(arr))return;
  for(var i=0;i<arr.length;i++){
    var item=arr[i];
    if(!item)continue;
    var pid=Array.isArray(item)?item[0]:item.id;
    var pname=Array.isArray(item)?item[1]:item.name;
    var key=normName(pname);
    if(pid&&key){a.__ptRP[key]={id:String(pid),name:String(pname).trim()};}
  }
}
function indexConnected(arr){
  if(!Array.isArray(arr))return;
  var next={};
  for(var i=0;i<arr.length;i++){
    if(typeof arr[i]==="string"&&arr[i]){next[arr[i]]=!0;}
  }
  a.__ptCP=next;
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
  return base+"/?pony="+encodeURIComponent(rp.id);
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
}
function A(t){
  if(O=!0,X&&(clearTimeout(X),X=null),t){et();return;}
  X=setTimeout(function(){X=null;et();},1200);
}
function M(){
  var t=a.__ptCF.slice().reverse(),
      e=t.map(function(o){return{username:o.username,channel:o.channel||"say",lastMessage:o.lastMessage||"",timestamp:o.timestamp,dateTime:o.timestamp?new Date(o.timestamp).toLocaleString():"",source:o.source||"pony.town"};}),
      n=t.map(function(o){return o.username;}).join("\\n"),
      r=a.__ptAF.map(function(o){return{username:o.username,color:o.color||"#ec4899",timestamp:o.timestamp,dateTime:o.timestamp?new Date(o.timestamp).toLocaleString():""};}),
      i=a.__ptAF.map(function(o){return o.username;}).join("\\n");
  return{friendsJson:JSON.stringify(e,null,2),friendsTxt:n,savedJson:JSON.stringify(r,null,2),savedTxt:i};
}
function N(t,e){
  var n=c("pt-fo-backup-btn");
  n&&(n.textContent=t,e&&(n.style.background=e));
}
function L(){
  var t=c("pt-fo-backup-btn");
  if(t){
    if(!x){
      t.textContent="Set PT Log";
      t.style.background="#d97706";
      t.title="Click to choose Downloads or PT Log folder for friends auto-backup";
      return;
    }
    typeof x.queryPermission=="function"&&x.queryPermission({mode:"readwrite"}).then(function(e){
      e==="granted"
        ?(t.textContent="PT Log",t.style.background="#059669",t.title="Auto-saving captured-friends & saved-friends to PT Log folder")
        :(t.textContent="Link PT Log",t.style.background="#d97706",t.title="Click to re-enable write access to PT Log folder");
    }).catch(function(){});
  }
}
async function Q(t,e,n){
  var r=await t.getFileHandle(e,{create:!0}),i=await r.createWritable();
  await i.write(n);
  await i.close();
}
async function bt(){
  if(typeof a.showDirectoryPicker!="function")return null;
  var t=await a.showDirectoryPicker({id:"pt-log",startIn:"downloads",mode:"readwrite"}),e=t;
  t.name&&t.name.toLowerCase()!=="pt log"&&(e=await t.getDirectoryHandle("PT Log",{create:!0}));
  x=e;
  await $("dirHandle",e);
  return e;
}
function F(t){
  if(!(I||!x)&&!(!t&&!O)&&!(!t&&a.__ptCF.length===0&&a.__ptAF.length===0)){
    var e=M();
    I=!0;
    (async function(){
      try{
        var n="granted";
        if(typeof x.queryPermission=="function"&&(n=await x.queryPermission({mode:"readwrite"})),n!=="granted"&&t&&typeof x.requestPermission=="function"&&(n=await x.requestPermission({mode:"readwrite"})),n!=="granted"){I=!1;L();return;}
        await Q(x,"captured-friends.json",e.friendsJson);
        await Q(x,"captured-friends.txt",e.friendsTxt);
        await Q(x,"saved-friends.json",e.savedJson);
        await Q(x,"saved-friends.txt",e.savedTxt);
        O=!1;I=!1;
        t?(N("Saved!","#059669"),setTimeout(L,1500)):L();
      }catch(err){
        I=!1;
        t&&(N("Err","#dc2626"),setTimeout(L,2000));
      }
    })();
  }
}
function syncRegisteredPonies(){
  var syncUrl=CFG.registeredPoniesUrl+(CFG.syncToken?"?token="+encodeURIComponent(CFG.syncToken):"");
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
    }
    if(data.dailyFreeGifts&&typeof data.dailyFreeGifts==="object"){
      mergeDailyGifts(data.dailyFreeGifts);
      $("dailyFreeGifts",a.__ptGF);
    }
    if(data.theme&&typeof data.theme==="object"){
      applyTheme(data.theme);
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
  var btns=u.querySelectorAll('button[data-gift-pony]');
  for(var i=0;i<btns.length;i++){
    var btn=btns[i];
    if(btn.getAttribute("data-gift-pony")!==targetId)continue;
    if(gifted){
      btn.disabled=!0;
      btn.innerHTML="&#10003; Gifted";
      btn.style.background=th.bgColor;
      btn.style.color=th.textColor;
      btn.style.opacity="0.55";
      btn.style.cursor="default";
      btn.title="Daily free gift (+100 Love) already sent today";
    }else if(busy){
      btn.disabled=!0;
      btn.textContent="...";
      btn.style.background=th.buttonColor;
      btn.style.color=th.buttonTextColor;
      btn.style.opacity="0.75";
      btn.style.cursor="wait";
    }else{
      btn.disabled=!1;
      btn.textContent="\\u{1F381} Gift";
      btn.style.background=th.buttonColor;
      btn.style.color=th.buttonTextColor;
      btn.style.opacity="1";
      btn.style.cursor="pointer";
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
  if(!CFG.syncToken||!CFG.sourcePonyId||!rp||!rp.id)return;
  var payload={
    token:CFG.syncToken,
    sourcePonyId:CFG.sourcePonyId,
    username:username,
    targetPonyId:rp.id,
    color:color||"#ec4899",
    timestamp:Date.now()
  };
  var scheduleRefresh=function(){
    setTimeout(syncRegisteredPonies,2500);
    setTimeout(syncRegisteredPonies,6000);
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
function dt(){
  Promise.all([Y("friends"),Y("dirHandle"),Y("addedFriends"),Y("highlightedFriends"),Y("registeredPonies"),Y("connectedPonies"),Y("dailyFreeGifts")]).then(function(t){
    var e=Array.isArray(t[0])?t[0]:null;
    if(t[1]&&(x=t[1]),t[2]&&Array.isArray(t[2])&&(a.__ptAF=t[2]),t[3]&&typeof t[3]=="object"&&(a.__ptHF=t[3]),t[4]&&typeof t[4]=="object"){
      var keys=Object.keys(t[4]);
      for(var idx=0;idx<keys.length;idx++){
        var kname=keys[idx];
        if(!a.__ptRP[kname]&&t[4][kname]&&t[4][kname].id){a.__ptRP[kname]=t[4][kname];}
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
    if(a.__ptCF.length>0||a.__ptAF.length>0){
      O=!0;
      var l=c("pt-friends-only-modal");
      l&&l.style.display!=="none"?w():(k=!1,P.length=0);
      setTimeout(function(){F(!1);},4000);
    }
    L();
    nt();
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
  var greenDot=connected?'<span title="Connected on Pony Network" style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#22c55e;box-shadow:0 0 6px rgba(34,197,94,0.85);flex-shrink:0;"></span>':"";
  var regBanner="";
  if(rp){
    var popupGiftRow=canGift
      ?'<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:2px;">'+
          '<button type="button" id="pt-fo-popup-gift" '+(giftedToday||giftBusy?"disabled":"")+' style="background:'+(giftedToday?th.bgColor:th.buttonColor)+';color:'+(giftedToday?th.textColor:th.buttonTextColor)+';border:1px solid '+th.borderColor+';opacity:'+(giftedToday?"0.65":"1")+';padding:3px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:'+(giftedToday?"default":"pointer")+';white-space:nowrap;">'+(giftedToday?"&#10003; Daily Gift Sent Today":giftBusy?"Sending...":"\\u{1F381} Send +100 Free Gift")+'</button>'+
          '<span id="pt-fo-popup-gift-msg" style="font-size:10px;color:'+th.textColor+';opacity:0.8;"></span>'+
        '</div>'
      :"";
    regBanner=
      '<div style="font-size:11px;color:'+th.textColor+';margin-bottom:8px;display:flex;flex-direction:column;gap:6px;background:rgba(16,185,129,0.12);border:1px solid '+(connected?"rgba(34,197,94,0.5)":"rgba(16,185,129,0.35)")+';padding:6px 8px;border-radius:8px;">'+
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">'+
          '<span style="display:flex;align-items:center;gap:6px;color:'+(connected?"#4ade80":"#34d399")+';font-weight:bold;">'+greenDot+'<span>'+(connected?"Connected on Pony Network":"Registered Pony: "+H(rp.name))+'</span></span>'+
          '<a id="pt-fo-popup-profile" href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" style="color:'+th.textColor+';font-weight:bold;text-decoration:underline;white-space:nowrap;">Profile</a>'+
        '</div>'+
        (canAutoConnect
          ?'<label style="display:flex;align-items:center;gap:6px;font-size:10px;color:'+th.textColor+';opacity:0.9;cursor:pointer;"><input type="checkbox" id="pt-fo-popup-autoconnect" checked style="cursor:pointer;" /><span>Connect with '+H(rp.name)+' on Pony Network</span></label>'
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
        if(res&&res.ok){
          liveBtn.disabled=!0;
          liveBtn.textContent="\\u2713 Daily Gift Sent";
          liveBtn.style.background=th.bgColor;
          liveBtn.style.color=th.textColor;
          liveBtn.style.opacity="0.65";
          liveBtn.style.cursor="default";
          liveMsg&&(liveMsg.textContent="+100 Love!");
        }else if(res&&res.alreadySent){
          liveBtn.disabled=!0;
          liveBtn.textContent="\\u2713 Daily Gift Sent Today";
          liveBtn.style.background=th.bgColor;
          liveBtn.style.color=th.textColor;
          liveBtn.style.opacity="0.65";
          liveBtn.style.cursor="default";
          liveMsg&&(liveMsg.textContent="Cooldown active");
        }else{
          liveBtn.disabled=!1;
          liveBtn.textContent="\\u{1F381} Retry Free Gift";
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
    var chk=c("pt-fo-popup-autoconnect");
    var shouldConnect=Boolean(rp&&rp.id&&canAutoConnect&&(!chk||chk.checked));
    A(!0);
    F(!0);
    if(shouldConnect){sendFriendSync(t.username,rp,st);}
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
    if(!(i.includes("rejoined")||mt.has(i)||U.has(i))){
      U.add(i);
      var o={username:r,timestamp:Date.now(),channel:n||"say",lastMessage:e||"",source:"pony.town"};
      a.__ptCF.unshift(o);
      A(!1);
      ft(o);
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
  if(!(!t||t.nodeType!==1)&&!(t.id&&t.id.startsWith("pt-"))&&!(t.closest&&t.closest("#pt-friends-only-hud, #pt-friends-only-modal, #pt-fo-add-popup, #pt-fo-confirm-popup"))){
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
  return n?t.username.toLowerCase().includes(n)||(t.channel&&t.channel.toLowerCase().includes(n))||(t.lastMessage&&t.lastMessage.toLowerCase().includes(n)):!0;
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
  var giftBtnHtml=showGift
    ?(gifted
        ?'<button type="button" data-gift-pony="'+H(rp.id)+'" disabled style="background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';opacity:0.55;padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;cursor:default;flex-shrink:0;white-space:nowrap;" title="Daily free gift (+100 Love) already sent today">&#10003; Gifted</button>'
        :gifting
          ?'<button type="button" data-gift-pony="'+H(rp.id)+'" disabled style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';opacity:0.75;padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;cursor:wait;flex-shrink:0;white-space:nowrap;">...</button>'
          :'<button type="button" data-gift-pony="'+H(rp.id)+'" class="pt-fo-btn-primary" style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:3px 7px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;flex-shrink:0;white-space:nowrap;" title="Send +100 Free Daily Gift to '+H(rp.name)+'">\\u{1F381} Gift</button>')
    :"";
  var greenDot=connected?'<span title="Connected on Pony Network" style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#22c55e;box-shadow:0 0 6px rgba(34,197,94,0.85);flex-shrink:0;"></span>':"";
  n.style.cssText="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:"+th.bgColor+";color:"+th.textColor+";border:1px solid "+th.borderColor+";border-radius:8px;margin-bottom:6px;gap:6px;cursor:pointer;";
  if(e){
    var r=t.username.toLowerCase(),i=a.__ptHF[r]||t.color||th.buttonColor||"#ec4899";
    var nameHtml=rp
      ?'<a href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" data-pony-profile="'+H(rp.id)+'" data-friend-label="'+H(r)+'" style="font-weight:bold;color:'+i+';font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none;cursor:pointer;" title="Open '+H(rp.name)+' profile in a new tab">'+H(t.username)+'</a>'+greenDot+'<span style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';font-size:9px;padding:1px 5px;border-radius:999px;flex-shrink:0;opacity:0.9;" title="Registered on Pony Network">\\u{1F984}</span>'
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
      ?'<div style="display:flex;align-items:center;gap:6px;flex:1;overflow:hidden;"><a href="'+H(getProfileUrl(rp))+'" target="_blank" rel="noopener noreferrer" data-pony-profile="'+H(rp.id)+'" style="font-weight:bold;color:'+th.textColor+';font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none;cursor:pointer;" title="Click to open '+H(rp.name)+' profile in a new tab">'+H(t.username)+'</a>'+greenDot+'<span style="background:'+th.buttonColor+';color:'+th.buttonTextColor+';font-size:9px;padding:1px 5px;border-radius:999px;flex-shrink:0;opacity:0.9;" title="Registered on Pony Network">\\u{1F984}</span></div>'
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
  var th=T();
  var t=J("div");
  t.id="pt-friends-only-modal";
  t.style.cssText="display:none;position:fixed;top:60px;right:16px;width:390px;height:460px;min-width:300px;min-height:240px;background:"+th.bgColor+";color:"+th.textColor+";border-radius:14px;border:2px solid "+th.borderColor+";box-shadow:0 12px 40px rgba(0,0,0,0.85);z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;flex-direction:column;overflow:hidden;resize:both;";
  t.innerHTML=
    '<div id="pt-fo-header" style="padding:10px 12px;background:'+th.bgColor+';border-bottom:1px solid '+th.borderColor+';display:flex;align-items:center;justify-content:space-between;flex-shrink:0;cursor:move;gap:6px;">'+
      '<span style="font-size:12px;font-weight:bold;color:'+th.textColor+';white-space:nowrap;">Pony Friends</span>'+
      '<input id="pt-fo-search" type="text" placeholder="Search..." class="pt-fo-theme-border" style="background:'+th.bgColor+';border:1px solid '+th.borderColor+';color:'+th.textColor+';padding:4px 8px;border-radius:6px;font-size:11px;outline:none;flex:1;min-width:80px;" />'+
      '<div style="display:flex;align-items:center;gap:4px;">'+
        '<button id="pt-fo-backup-btn" style="background:#d97706;color:white;border:none;padding:4px 8px;border-radius:6px;font-size:10px;font-weight:bold;cursor:pointer;white-space:nowrap;">Set PT Log</button>'+
        '<button id="pt-fo-close-btn" style="background:transparent;border:none;color:'+th.textColor+';font-size:16px;font-weight:bold;cursor:pointer;padding:2px 6px;border-radius:4px;" title="Close">\\u2715</button>'+
      '</div>'+
    '</div>'+
    '<div style="display:flex;background:'+th.bgColor+';border-bottom:1px solid '+th.borderColor+';padding:4px 8px;gap:6px;flex-shrink:0;">'+
      '<button id="pt-fo-tab-all" style="flex:1;background:'+th.buttonColor+';color:'+th.buttonTextColor+';border:1px solid '+th.borderColor+';padding:5px 8px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">All Ponies</button>'+
      '<button id="pt-fo-tab-friends" style="flex:1;background:'+th.bgColor+';color:'+th.textColor+';border:1px solid '+th.borderColor+';padding:5px 8px;border-radius:6px;font-size:11px;font-weight:bold;cursor:pointer;">Friends</button>'+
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
  i.onclick=function(){h="all";applyTheme();w();};
  o.onclick=function(){h="friends";applyTheme();w();};
  var l=c("pt-fo-close-btn");
  l&&(l.onclick=function(){n&&k&&(z=q(n),C=n.scrollTop);t.style.display="none";});
  var s=c("pt-fo-backup-btn");
  s&&(s.onclick=function(){
    if(!x){
      if(typeof a.showDirectoryPicker=="function"){bt().then(function(m){m&&(O=!0,F(!0));}).catch(function(){});}
      else{
        var d=M();
        e("captured-friends.json",d.friendsJson,"application/json");
        setTimeout(function(){e("captured-friends.txt",d.friendsTxt,"text/plain");},140);
        setTimeout(function(){e("saved-friends.json",d.savedJson,"application/json");},280);
        setTimeout(function(){e("saved-friends.txt",d.savedTxt,"text/plain");},420);
        N("Saved!","#059669");setTimeout(L,1500);
      }
      return;
    }
    F(!0);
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
    e(v,m,"text/plain");g.textContent="Saved!";setTimeout(function(){g.textContent=".TXT";},1500);
  };
  var p=c("pt-fo-save-json");
  p.onclick=function(){
    var d=M(),m=h==="all"?d.friendsJson:d.savedJson,v=h==="all"?"captured-friends.json":"saved-friends.json";
    e(v,m,"application/json");p.textContent="Saved!";setTimeout(function(){p.textContent=".JSON";},1500);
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
ot();setInterval(ot,3000);
dt();lt();setInterval(lt,10000);setInterval(function(){F(!1);},30000);setInterval(syncRegisteredPonies,30000);
}catch(err){console.error("[Pony Friends] Script error:",err);}
})(window,document);`.replace(/\n\s*/g, '');

  return `javascript:${encodeURIComponent(scriptBody)}`;
}
