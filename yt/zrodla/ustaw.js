/* Wlasny ekran ustawien: opcje Better YouTube i ustawienia YouTube obok siebie. Dziala jako strona w KP (kind "opts"). */
var KO={el:null};
function koYt(e){ // jedno ustawienie YouTube na nasz wiersz
  var t=Object.keys(e).filter(function(e){return/Renderer$/.test(e)})[0],n=t&&e[t];if(!n)return null;
  var r=klText(n.title),o={t:r,d:(klText(n.summary)+(n.secondarySummary?" "+klText(n.secondarySummary):"")).trim(),v:"",id:n.itemId||""};if(!r)return null;
  if("settingBooleanRenderer"===t&&"boolean"===typeof n.enabled&&n.enableServiceEndpoint&&n.disableServiceEndpoint)return o.sw=!0,o.on=n.enabled,o.yes=n.enableServiceEndpoint,o.no=n.disableServiceEndpoint,o;
  if("settingSingleOptionMenuRenderer"===t){var a=((n.button||{}).buttonRenderer||{});return o.v=klText(a.text).replace(/^[^:]*:\s*/,""),o.cmd=a.command||a.serviceEndpoint||a.navigationEndpoint,o.list=koList(o.cmd),o}
  if("settingActionRenderer"===t)return o.v=klText(n.actionLabel),o.cmd=n.serviceEndpoint,o;
  if("settingReadOnlyItemRenderer"===t)return o.v=klText(n.settingStatusText),o.cmd=n.navigationEndpoint,o.info=!n.navigationEndpoint,o;
  return o; // reszte (np. parowanie z telefonem) pokazuja ustawienia YouTube
}
function koList(e){ // lista do wyboru (jezyk, kraj) wyjeta z okna YouTube
  try{var t=e.openPopupAction.popup.overlaySectionRenderer.overlay,n=(t.overlayTwoPanelRenderer?t.overlayTwoPanelRenderer.actionPanel:t).overlayPanelRenderer.content.overlayPanelItemListRenderer,r=n.items.map(function(e){var t=e.compactLinkRenderer;return t&&t.serviceEndpoint?{t:klText(t.title),cmd:t.serviceEndpoint,srv:!0}:null});
    return r.length>1&&r.every(Boolean)?{i:n.selectedIndex||0,l:r}:null}catch(e){return null}
}
function koOpen(e){
  if(!klOn()||KL.full||!KL.req)return!1;klBuild();if(!KL.el)return!1;kpBuild(),koBuild();
  var t=kpIs(),n={id:"USTAW",cmd:{applicationSettingsEndpoint:{hack:!0}},kind:"opts",title:"Ustawienia",rows:[],items:[],lines:[[{t:""}]],zone:"head",hl:0,hi:0,row:0,col:0,from:0,sel:0,top:0,c:0,r:0,nat:!1,sect:!0,navI:KL.nav.map(function(e){return!!(e.cmd||{}).applicationSettingsEndpoint}).indexOf(!0),sig:klSig()};
  t&&(KP.st=[]),n.back={cur:"FEtopics",at:[0,0,0]};
  n.cats=KADR_CATS.map(function(e,t){return{t:e[1],d:e[3],g:0===t?"Better YouTube":"",k:t}});
  KP.st=[n],kpShow(n);
  klPost("account/get_setting",{},function(e){
    if(-1===KP.st.indexOf(n))return;var t=0;
    ((e||{}).items||[]).forEach(function(e){var r=e.settingCategoryCollectionRenderer;if(!r||"KADR"===r.categoryId)return;var o=(r.items||[]).map(koYt).filter(Boolean);t||o.unshift({t:"Zmień konto",d:"Przełącza na inne konto albo dodaje nowe. Logowanie odbywa się na ekranie YouTube.",v:"Wybierz",acc:!0,cmd:{}});o.length&&n.cats.push({t:klText(r.title)||"Ogólne",d:"",g:t++?"":"YouTube",o:o})});
    n.cats.push({t:"Zwykłe ustawienia",d:"Otwiera ustawienia w układzie YouTube",g:t?"":"YouTube",all:!0}),kpIs()===n&&klDraw()});
  return!0;
}
function koRows(e){var t=e.cats[e.c];return t.all?[]:t.o||KADR_CATS[t.k][4]}
function koBuild(){
  if(KO.el||!KP.el)return;var e=KO.el=kadrEl("ko",null,KP.el);KO.cats=kadrEl("ko-c",null,e),KO.box=kadrEl("ko-b",null,e),KO.d=kadrEl("ko-d","",e);
  KO.els=[0,1,2,3,4,5,6,7,8].map(function(e){var t=kadrEl("ko-r",null,KO.box);t.n=kadrEl("ko-n","",t),t.s=kadrEl("ko-s",null,t),t.v=kadrEl("ko-v","",t);
    t.addEventListener("click",function(n){var r=kpIs();if(!r||"opts"!==r.kind)return;KL.zone="cards",r.r=r.top+e,klDraw(),koPress()});return t});
}
function koDraw(e){
  if(KO.l!==e.cats||KO.ln!==e.cats.length){
    KO.l=e.cats,KO.ln=e.cats.length,KO.cats.textContent="";
    KO.ce=e.cats.map(function(t,n){t.g&&kadrEl("ko-g",t.g,KO.cats);var r=kadrEl("ko-k",t.t,KO.cats);return r.addEventListener("click",function(){KL.zone="head",e.c=n,e.r=e.top=0,klDraw(),t.all&&koPress()}),r});
  }
  KO.ce.forEach(function(t,n){t.className="ko-k"+(n===e.c?"head"===KL.zone?" kl-f":" ko-on":"")});
  var t=koRows(e),n=!!e.cats[e.c].o;e.r=Math.max(0,Math.min(e.r,t.length-1)),e.r<e.top?e.top=e.r:e.r>e.top+8&&(e.top=e.r-8);
  KO.els.forEach(function(r,o){
    var a=t[e.top+o],i="cards"===KL.zone&&e.top+o===e.r;r.style.display=a?"block":"none";if(!a)return;r.className="ko-r"+(i?" kl-f":"");
    var u=n?a.t:a[1],c=n?a.sw:!a[3],l=n?a.v||(a.info?"":a.sw?"":"Otwórz"):a[3]?kadrShow(a):"";
    r.n.textContent!==u&&(r.n.textContent=u),r.s.style.display=c?"block":"none",c&&(r.s.className="ko-s"+((n?a.on:kadrVal(a[0]))?" ko-yes":"")),r.v.textContent=c?"":l});
  var r=t[e.r];KO.d.textContent="cards"===KL.zone&&r?(n?r.d:r[2])||"":e.cats[e.c].d||"";
}
function koMove(e,t){
  var n=koRows(e),r;
  if("head"===KL.zone)38===t?e.c>0?(e.c--,e.r=e.top=0):kpToNav():40===t?e.c<e.cats.length-1&&(e.c++,e.r=e.top=0):39===t&&n.length&&(KL.zone="cards");
  else 38===t?e.r>0&&e.r--:40===t?e.r<n.length-1&&e.r++:37===t&&(KL.zone="head");
}
function koPick(e){ // lista wartosci jednej opcji
  var t=kadrKeys(e);kmShow({title:e[1],lines:[e[2]||""],sel:Math.max(0,t.indexOf(String(kadrVal(e[0]))))},t.map(function(t){return{t:e[3][t],f:function(){kadrPut(e[0],t),klDraw()}}}));
}
function koPress(e){ // OK: kategoria, przelacznik albo polecenie YouTube
  var t=kpIs(),n=t.cats[t.c],r=koRows(t)[t.r];
  if("head"===KL.zone)return n.all?koNative(""):(KL.zone="cards",klDraw());
  if(!r)return;if(!n.o)return r[3]?koPick(r):(kadrChange(r,1),klDraw());
  if(r.acc)return klAccount();
  if(r.sw)return r.on=!r.on,klRun(r.on?r.yes:r.no),klDraw();
  if(r.list)return kmShow({title:r.t,lines:[r.v?"Teraz: "+r.v:""],sel:r.list.i,done:function(e){/openPopupAction/.test(Object.keys(e.cmd).join())||(r.v=e.t,r.list.i=r.list.l.indexOf(e),klDraw(),klToast(r.t+": "+e.t))}},r.list.l);
  if(r.info)return;if(!r.cmd)return koNative(r.id);
  if(r.cmd.applicationHelpEndpoint||r.cmd.privacyAndTermsEndpoint)return koNative(r.id);
  klRun(r.cmd),klSoon(); // okna wyboru i potwierdzenia pokazuje YouTube
}
function koNative(e){KP.skip=Date.now();klLeave({applicationSettingsEndpoint:e?{itemId:e}:{hack:!0}},!0)}
