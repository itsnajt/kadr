/* Strony w nowym wygladzie: kanal, zakladki kanalu, playlista, Subskrypcje, Biblioteka i podobne.
   Dane pobieramy tym samym zapytaniem co YouTube i rysujemy nad jego strona; czego nie rozpoznamy, to otwiera prawdziwy YouTube. */
var KP={st:[],el:null,seq:0,pend:null,skip:0,busy:!1};
function klOwn(){return"SEARCH"===KL.cur||"PAGE"===KL.cur} // ekrany lezace nad dowolna strona YouTube
function kpIs(){return"PAGE"===KL.cur&&KP.st.length?KP.st[KP.st.length-1]:null}
function kpCan(e){var t=((e||{}).browseEndpoint||{}).browseId||"";return klOn()&&!KL.full&&!!KL.req&&/^(UC|VL|FE)/.test(t)&&!/^FE(topics|what_to_watch)/.test(t)}
function kpCount(e){return"grid"===e.kind||"list"===e.kind?e.items.length:e.rows.length}
/* ---- odczyt odpowiedzi ---- */
function kpButton(e){ // przycisk YouTube na nasz: nazwa, polecenie, stan
  var t=e.buttonRenderer,n=e.toggleButtonRenderer,r=e.subscribeButtonRenderer;
  if(t){var o=klText(t.text),a=t.navigationEndpoint||t.serviceEndpoint||t.command;return o&&a&&!t.isDisabled?{t:o,cmd:a}:null}
  if(n&&!n.isDisabled&&klText(n.defaultText))return{on:!!n.isToggled,t:klText(n.defaultText),t2:klText(n.toggledText)||klText(n.defaultText),cmd:n.defaultServiceEndpoint||n.defaultNavigationEndpoint,cmd2:n.toggledServiceEndpoint||n.defaultServiceEndpoint};
  if(r){var i=r.serviceEndpoints||r.onSubscribeEndpoints||[],u=r.onUnsubscribeEndpoints||[];return{sub:r.subscribedEntityKey||"",on:!!r.subscribed,t:klText(r.unsubscribedButtonText)||klText(r.buttonText)||"Subskrybuj",t2:klText(r.subscribedButtonText)||"Subskrybujesz",cmd:i[0],cmd2:u[0]||i[1]||i[0]}}
  return null;
}
function kpWorm(e){ // rzad skrotow kanalu: Wideo, Shorts, Na zywo, Playlisty...
  var t=(((e.shelfRenderer||{}).content||{}).horizontalListRenderer||{}).items||[];
  return t.map(function(e){var t=e.tileRenderer||{},n=(((t.header||{}).tileHeaderRenderer||{}).thumbnailOverlays||[]).map(function(e){return e.tileMetadataRenderer}).filter(Boolean)[0];return n&&!t.metadata&&t.onSelectCommand&&klText(n.title)?{t:klText(n.title),cmd:t.onSelectCommand}:null}).filter(Boolean);
}
function kpBody(e,t){ // tresc strony albo zakladki -> t.kind i dane
  t.rows=[],t.items=[],t.next="",t.msg="",t.kind="";if(!e)return!1;
  var n=e.gridRenderer||e.gridContinuation,r=e.sectionListRenderer||e.sectionListContinuation,o=e.twoColumnRenderer,a=e.genericPromoRenderer||e.messageRenderer;
  if(n)return t.kind="grid",t.items=(n.items||n.contents||[]).map(klTile).filter(Boolean),t.next=klNext(n),t.tall=/SHORTS/.test((n.style||{}).type||""),t.items.length||(t.msg="Nic tu jeszcze nie ma"),!0;
  if(r){
    var i=r.contents||[],u=[],p=t.id==="FEsubscriptions"||t.id==="FEhistory";i.forEach(function(e){var t=kpWorm(e);t.length&&(u=t)}),t.worm=u;
    t.rows=klShelves(i),t.next=klNext(r);
    if(!t.rows.length)for(var c=0;c<i.length;c++){var l=(i[c].itemSectionRenderer||{}).contents||[i[c]];for(var s=0;s<l.length;s++){if((l[s].gridRenderer||l[s].messageRenderer||l[s].genericPromoRenderer)&&kpBody(l[s],t))return!0}}
    if(1===t.rows.length&&!t.next&&t.rows[0].plain)return t.kind="grid",t.items=t.rows[0].items,t.next=t.rows[0].next,t.rowNext=!0,t.rows=[],!0;
    if(p&&t.rows.length)return t.kind="grid",t.items=t.rows.reduce(function(e,t){return e.concat(t.items)},[]),t.rows=[],!0; // dni ida jednym ciagiem
    return t.kind="rows",!!t.rows.length;
  }
  if(o){
    var d=(o.rightColumn||{}).playlistVideoListRenderer,f=(o.leftColumn||{}).entityMetadataRenderer||{};if(!d)return!1;
    t.kind="list",t.items=(d.contents||[]).map(klTile).filter(Boolean),t.next=klNext(d),t.title=klText(f.title)||t.title,t.desc=klText(f.description);
    t.meta=(f.bylines||[]).map(function(e){return kpLine(e.lineRenderer)}).filter(Boolean).join(" · ");
    var p=(f.buttons||[]).map(kpButton).filter(Boolean);t.items[0]&&p.unshift({t:"Odtwórz wszystko",cmd:t.items[0].cmd,play:!0});
    t.lines=p.map(function(e){return[e]}),t.items.length||(t.msg="Ta playlista jest pusta");return!0;
  }
  if(a){var v=a.actionButton&&kpButton(a.actionButton);return t.kind="promo",t.msg=klText(a.title)||klText(a.text),t.desc=klText(a.bodyText)||klText(a.subtext&&a.subtext.messageSubtextRenderer?a.subtext.messageSubtextRenderer.text:null),t.lines=v?[[v]]:[],!!t.msg}
  return!1;
}
function kpLine(e){return((e||{}).items||[]).map(function(e){return klText((e.lineItemRenderer||{}).text)}).join("").trim().replace(/\s*•\s*|[\s\u00a0\u2000-\u200a]{2,}/g," · ")}
function kpParse(e,t){ // cala odpowiedz na opis strony
  var n=((e||{}).contents||{}).tvBrowseRenderer;n=n&&n.content;if(!n)return!1;
  var r=n.tvSecondaryNavRenderer,o=n.tvSurfaceContentRenderer;t.lines=[];
  if(r){
    var a=[],i=0;(r.sections||[]).forEach(function(e){((e.tvSecondaryNavSectionRenderer||{}).tabs||[]).forEach(function(e){
      var t=e.tabRenderer;if(!t)return;var n=(t.content||{}).tvSurfaceContentRenderer||t.content||{},r=((n.continuation||{}).reloadContinuationData||{}).continuation||"",o=klText(t.title);
      if(!o)return;t.selected&&(i=a.length),a.push({t:o,cont:r,cmd:t.endpoint,body:n.content||(n.gridRenderer||n.sectionListRenderer?n:null)})})});
    if(!a.length)return!1;t.title=klText(r.title)||t.title||"",t.tabs=a,t.tab=i;
    if(!a[i].body)return t.kind="grid",t.items=[],t.rows=[],kpTab(t,i),!0;
    var u=kpBody(a[i].body,t);return!!u;
  }
  if(!o)return!1;
  var c=o.header||{},l=c.channelHeaderRenderer||c.c4TabbedHeaderRenderer,s=c.tvSurfaceHeaderRenderer;
  if(s)t.title=klText(s.title);
  if(!kpBody(o.content,t))return!1;
  if(l){
    t.title=klText(l.title),t.meta=kpLine((l.subtitle||{}).lineRenderer)||klText(l.subtitle),t.desc=klText(((l.selectableDescription||{}).selectableTextRenderer||{}).compactDescription).replace(/\s*…\S+$/,"").replace(/\s+/g," ");
    var d=((l.avatar||{}).thumbnails||[]).slice(-1)[0],f=((l.backgroundImage||l.tvBanner||l.banner||{}).thumbnails||[]).slice(-1)[0];
    t.ava=d?d.url.replace(/^\/\//,"https://").replace(/=s\d+-/,"=s176-"):"",t.bg=f?f.url.replace(/^\/\//,"https://"):"";
    var p=(l.buttons||[]).map(kpButton).filter(Boolean),v={};
    (((e.frameworkUpdates||{}).entityBatchUpdate||{}).mutations||[]).forEach(function(e){var t=(e.payload||{}).subscriptionStateEntity;t&&(v[t.key||e.entityKey]=!!t.subscribed)});
    p.forEach(function(e){e.sub&&e.sub in v&&(e.on=v[e.sub])});
    t.head=!0,p.length&&t.lines.push(p);
  }
  t.worm&&t.worm.length&&t.lines.push(t.worm);
  return!0;
}
/* ---- otwieranie i powrot ---- */
function kpOpen(e,t){ // e = polecenie browseEndpoint, t = {nat: pod spodem YouTube tez przeszedl na te strone, nav: pozycja gornego menu}
  if(!kpCan(e))return!1;klBuild();if(!KL.el)return!1;kpBuild();t=t||{};
  var n=e.browseEndpoint,r=kpIs(),o={id:n.browseId,cmd:e,kind:"wait",rows:[],items:[],lines:[],sel:0,top:0,zone:"cards",hl:0,hi:0,row:0,col:0,from:0,nat:!!t.nat,sect:"number"===typeof t.nav,sig:klSig()};
  if(o.sect)KP.st=[],r=null;
  if(r)kpSave(r);else o.back="PAGE"===KL.cur?null:{cur:KL.cur,at:[KL.row,KL.col,KL.from],open:KF.open,nav:KL.navHome};
  o.navI=o.sect?t.nav:r?r.navI:KL.navHome,KP.st.push(o),KP.st.length>24&&KP.st.splice(1,1),kpShow(o),kpLoad(o);return!0;
}
function kpLoad(e){
  var t={browseId:e.id},n=e.cmd.browseEndpoint;n.params&&(t.params=n.params);
  clearTimeout(KP.wt),KP.wt=setTimeout(function(){e.slow=!0,kpIs()===e&&"wait"===e.kind&&klDraw()},450);
  klPost("browse",t,function(t){
    if(-1===KP.st.indexOf(e))return;var n=!1;
    if(null===t)return e.kind="promo",e.tabs=null,e.title="",e.msg="Nie udało się wczytać strony",e.desc="Sprawdź internet i spróbuj jeszcze raz.",e.zone="head",e.hl=e.hi=0,e.lines=[[{t:"Spróbuj ponownie",f:function(){e.kind="wait",e.slow=!0,e.lines=[],kpShow(e),kpLoad(e)}}],[{t:"Zwykły YouTube",f:function(){kpNative(e)}}]],void(kpIs()===e&&kpShow(e));try{n=kpParse(t,e)}catch(e){Io.warn("Strona:",e)}
    if(!n)return kpNative(e);
    var r=KP.st[KP.st.indexOf(e)-1];!e.head&&r&&r.head&&r.id===e.id&&(e.title=r.title+(e.title?" · "+e.title:""));
    if(kpIs()===e){"rows"===e.kind&&!e.head||(e.zone=e.head||"promo"===e.kind&&e.lines.length?"head":"cards"),kpShow(e)}
  });
}
function kpNative(e){ // nieznany uklad strony: otwiera ja YouTube
  if(kpIs()!==e)return void KP.st.splice(KP.st.indexOf(e),1);
  KP.st.pop();var t=kpIs();t?kpShow(t):kpReturn(e);KP.skip=Date.now(),klLeave(e.cmd,!0);
}
function kpReturn(e){ // ekran, z ktorego weszlismy na pierwsza strone
  var t=e.back||{cur:"FEtopics",at:[0,0,0]};KP.st=[];
  if(!t.cur||!klUse(t.cur)){KL.cur="",KL.rows=[];return!1}
  KL.row=t.at[0],KL.col=t.at[1],KL.from=t.at[2],"SEARCH"===t.cur&&(KF.open=t.open);
  if(null===KL.sig)e.nat?(KL.learn=!0,KL.seenAt=Date.now()):KL.sig=KL.store[t.cur].sig=e.sig; // weszlismy na strone, zanim ekran zapamietal swoje miejsce
  return!0;
}
function kpBack(){
  var e=KP.st.pop();if(!e)return klOpen(klHome());
  var t=kpIs();
  if(e.sect&&!t)return KP.st=[],klOpen(klHome());
  if(t)kpShow(t);else if(!kpReturn(e))return klNative(),klRun(klHome().cmd);
  if(e.nat)return KL.left=!0,klShow(!1),klSend(27,"Escape"),klSoon(); // pod spodem jest ta sama strona YouTube
  klDraw();
}
function kpSave(e){e.row=KL.row,e.col=KL.col,e.from=KL.from,e.zone="nav"===KL.zone?"cards":KL.zone;var t=KL.store.PAGE;t&&(e.next=t.next)}
function kpShow(e){
  var t=KL.store.PAGE=KL.store.PAGE||{};t.rows=e.rows,t.next="rows"===e.kind?e.next:"",t.busy=!1,t.sig=e.sig;
  var n=KL.bg;klUse("PAGE"),KL.bg=n,KL.navHome=KL.navI=e.navI>=0?e.navI:KL.navHome,KL.row=e.row,KL.col=e.col,KL.from=e.from,KL.zone=e.zone,KL.learn=!1,KL.menu=!1,KF.open=!1,klShow(!0),klDraw();
}
function kpTab(e,t){ // inna zakladka: z pamieci albo z sieci
  var n=e.tabs[t];if(!n)return;var r=++KP.seq;e.tab=t,e.at=0,e.sel=e.top=0,e.row=e.col=e.from=0;
  function o(t){if(t&&!kpBody(t,e))return kpNative(e);if(!t)e.rows=[],e.items=[],e.next="",e.kind="promo",e.msg=KP.err?"Nie udało się wczytać":"Nic tu jeszcze nie ma",e.lines=[];KP.err=!1,e.wait=!1,kpIs()===e&&(KL.row=KL.col=KL.from=0,KL.store.PAGE.rows=KL.rows=e.rows,KL.store.PAGE.next="rows"===e.kind?e.next:"",klDraw())}
  if(n.body)return o(n.body);e.wait=!0,kpIs()===e&&klDraw();
  var a=n.cont?{continuation:n.cont}:n.cmd&&n.cmd.browseEndpoint?{browseId:n.cmd.browseEndpoint.browseId||e.id,params:n.cmd.browseEndpoint.params}:null;if(!a)return o(null);
  klPost("browse",a,function(t){
    if(r!==KP.seq||e.tabs[e.tab]!==n)return;KP.err=null===t;var a=((t||{}).continuationContents||{}).tvSurfaceContentContinuation;a=a&&(a.content||a);
    if(!a&&t&&t.continuationContents)a=t.continuationContents;
    if(!a&&t&&t.contents){var i={};kpParse(t,i)&&i.tabs&&(a=i.tabs[i.tab].body)||(a=(((t.contents.tvBrowseRenderer||{}).content||{}).tvSurfaceContentRenderer||{}).content)}
    a&&(n.body=a),o(a)});
}
function kpMore(e){ // nastepne kafelki siatki albo playlisty
  if(!e.next||e.more)return;var t=e.next,n=e.tab;e.more=!0;
  klPost("browse",{continuation:t},function(r){
    if(null===r)return void setTimeout(function(){e.more=!1},3e3);e.more=!1;if(e.next!==t||e.tab!==n)return;var o=(r||{}).continuationContents||{},a=o.gridContinuation||o.playlistVideoListContinuation||o.horizontalListContinuation;e.next="";
    if(!a&&o.sectionListContinuation){var i=[];klShelves(o.sectionListContinuation.contents).forEach(function(e){i=i.concat(e.items)});return e.items=e.items.concat(i).slice(0,600),e.next=i.length?klNext(o.sectionListContinuation):"",void(kpIs()===e&&klDraw())}
    if(!a)return;e.items=e.items.concat((a.items||a.contents||[]).map(klTile).filter(Boolean)).slice(0,600),e.next=e.items.length<600?klNext(a):"",kpIs()===e&&klDraw()});
}
/* ---- rysowanie: stala liczba elementow ---- */
var KP_G={wide:[4,3],tall:[6,2]};
function kpBuild(){
  if(KP.el||!KL.el)return;var e=KP.el=kadrEl("kp",null,KL.el);
  var t=KP.head=kadrEl("kp-head",null,e);KP.ava=document.createElement("img"),KP.ava.className="kp-ava",t.appendChild(KP.ava);KP.ti=kadrEl("kp-ti","",t),KP.me=kadrEl("kp-me","",t),KP.de=kadrEl("kp-de","",t);
  KP.lin=[0,1].map(function(){var e=kadrEl("kp-lin",null,t);return e.i=kadrEl("kp-lin-in",null,e),e});
  KP.gt=kadrEl("kp-gt","",e),KP.tabs=kadrEl("kp-tabs",null,e),KP.tabsIn=kadrEl("kp-lin-in",null,KP.tabs);
  KP.grid=kadrEl("kp-siatka",null,e);for(var n=KP.cards=[],r=0;r<12;r++)n.push(klCardNew(KP.grid,r,kpPick));
  KP.left=kadrEl("kp-left",null,e),KP.li=document.createElement("img"),KP.li.className="kp-li",KP.left.appendChild(KP.li),KP.lt=kadrEl("kp-lt","",KP.left),KP.lm=kadrEl("kp-me","",KP.left),KP.ld=kadrEl("kp-ld","",KP.left),KP.lb=kadrEl("kp-lb",null,KP.left);
  KP.list=kadrEl("kp-lista",null,e),KP.rows=[0,1,2,3,4,5,6].map(function(e){
    var t=kadrEl("kp-r",null,KP.list);t.n=kadrEl("kp-n","",t);var n=kadrEl("kp-rb",null,t);t.im=document.createElement("img"),t.im.decoding="async",n.appendChild(t.im),t.im.onload=function(){t.im.style.opacity=1},t.tag=kadrEl("kl-tag","",n),t.bar=kadrEl("kl-bar",null,n),t.fill=kadrEl("kl-fill",null,t.bar),t.b=kadrEl("kp-rt","",t),t.s=kadrEl("kp-rs","",t);
    t.addEventListener("click",function(){kpPick(e,!1)}),t.addEventListener("contextmenu",function(t){t.preventDefault(),kpPick(e,!0)});return t});
  KP.msg=kadrEl("kp-msg",null,e),KP.mt=kadrEl("kp-ti","",KP.msg),KP.md=kadrEl("kp-de","",KP.msg),KP.mb=kadrEl("kp-lb",null,KP.msg);
}
function kpPick(e,t){var n=kpIs();if(!n)return;var r=("list"===n.kind?n.top:n.top*kpCols(n)[0])+e;n.items[r]&&(KL.zone="cards",n.sel=r,klDraw(),t?klMore():klPlay())}
function kpCols(e){return e.tall?KP_G.tall:KP_G.wide}
function kpItem(){var e=kpIs();return e&&"rows"!==e.kind?"cards"===KL.zone?e.items[e.sel]||null:null:void 0}
function kpChips(e,t,n,r,o){ // rzad przyciskow; e = pojemnik, t = lista, n = zaznaczony, r = wybrany na stale
  if(e.l!==t){e.l=t,e.textContent="",e.els=t.map(function(t,n){var r=kadrEl("kp-b","",e);return r.addEventListener("click",function(){o(n)}),r})}
  e.els.forEach(function(e,o){var a=t[o],i=a.on&&a.t2||a.t;e.textContent!==i&&(e.textContent=i),e.className="kp-b"+(a.on||o===r?" kp-on":"")+(o===n?" kl-f":"")});
  var a=e.els[n>=0?n:r>=0?r:0],i=e.parentNode;if(a&&!/kp-lb/.test(e.className)){var u=i.clientWidth,c=e.scrollWidth;e.style.transform="translate3d("+-Math.round(Math.max(0,Math.min(c-u,a.offsetLeft+a.offsetWidth/2-u/2)))+"px,0,0)"}
}
function kpDraw(){ // true = strona nie ma rzedow, wiec reszty ekranu startowego nie rysujemy
  if(!KP.el)return!1;var e=kpIs(),t=e&&e.kind,n=e&&"head"===KL.zone;
  KL.el.className="kl"+(e?"rows"===t?" kp-w"+(n?" kp-top":""):" kp-w kp-full kp-"+t:"");if(!e)return!1;
  if("rows"===t){
    if(n){
      KP.ava.style.display=e.ava?"":"none",e.ava&&KP.ava.src!==e.ava&&(KP.ava.src=e.ava),KP.ti.textContent=e.title||"",KP.me.textContent=e.meta||"",KP.de.textContent=e.desc||"";
      var i=kpLines(e);KP.lin.forEach(function(t,n){var r=i[n];t.style.display=r?"":"none",r&&kpChips(t.i,r,n===e.hl?e.hi:-1,r===e.tabs?e.tab:-1,function(t){e.hl=n,e.hi=t,KL.zone="head",klDraw(),kpPress()})});
    }
    return!1;
  }
  clearTimeout(KL.bgT);
  if("opts"===t)return KP.gt.textContent=e.title,koDraw(e),klBack({}),!0;
  if("wait"===t)return KP.mt.textContent=e.slow?"Wczytuję…":"",KP.md.textContent="",kpChips(KP.mb,KP.none=KP.none||[],-1,-1),klBack({}),!0;
  KP.gt.textContent="list"===t?"":e.title||"";
  var r=e.tabs&&e.tabs.length>1;KP.tabs.style.display=r?"block":"none",r&&kpChips(KP.tabsIn,e.tabs,n&&!e.hl0?e.hi:-1,e.tab,function(t){e.hi=t,KL.zone="head",kpTab(e,t),klDraw()});
  "promo"===t&&"cards"===KL.zone&&kpLines(e).length&&(KL.zone="head",n=!0);
  if("promo"===t||!e.items.length)KP.el.parentNode.className+=" kp-promo",KP.mt.textContent=e.wait?"Wczytuję…":e.msg||"",KP.md.textContent=e.wait?"":e.desc||"",kpChips(KP.mb,"promo"===t&&e.lines.length?e.lines.map(function(e){return e[0]}):KP.none=KP.none||[],n&&!r?e.hl:-1,-1,function(t){e.hl=t,KL.zone="head",klDraw(),kpPress()});
  e.sel=Math.max(0,Math.min(e.sel,e.items.length-1));
  if("grid"===t){
    var o=kpCols(e),a=o[0],i=o[1],u=Math.floor(e.sel/a);u<e.top?e.top=u:u>e.top+(e.tall?0:1)&&(e.top=u-(e.tall?0:1));
    KP.grid.className="kp-siatka"+(e.tall?" kp-tall":""),KP.grid.style.opacity=e.wait?.35:1;
    KP.cards.forEach(function(t,n){var r=n<a*i?e.items[e.top*a+n]:null;klCard(t,r,"cards"===KL.zone&&e.top*a+n===e.sel),t.style.display=n<a*i?"":"none"});
    klAhead(e.items.slice((e.top+i)*a,(e.top+i+1)*a)),e.sel>e.items.length-a*4&&kpMore(e),klBack({});
  }
  if("list"===t){
    e.top=Math.max(0,Math.min(e.sel-3,e.items.length-7)),KP.li.style.display=e.items[0]?"":"none";
    var c=e.items[0],l=c&&(c.id?klImg(c,"hqdefault"):c.img);l&&KP.li.src!==l&&(KP.li.src=l),KP.lt.textContent=e.title||"",KP.lm.textContent=e.meta||"",KP.ld.textContent=e.desc||"";
    kpChips(KP.lb,e.flat=e.flat||e.lines.map(function(e){return e[0]}),n?e.hl:-1,-1,function(t){e.hl=t,KL.zone="head",klDraw(),kpPress()});
    KP.rows.forEach(function(t,n){var r=e.top+n,o=e.items[r];t.style.visibility=o?"":"hidden",t.className="kp-r"+("cards"===KL.zone&&r===e.sel?" kl-f":"");if(t.it===o)return;t.it=o;if(!o)return;
      var a=o.id?klImg(o,"mqdefault"):o.img;t.im.style.opacity=0,a?t.im.src=a:t.im.removeAttribute("src"),t.n.textContent=r+1,t.b.textContent=o.title,t.s.textContent=o.lines.join(" · "),t.tag.textContent=o.live?"NA ŻYWO":o.dur,t.tag.style.display=o.live||o.dur?"":"none",t.bar.style.display=o.pct?"":"none",t.fill.style.width=o.pct+"%"});
    e.sel>e.items.length-10&&kpMore(e),clearTimeout(KL.bgT),KL.bgT=setTimeout(function(){kpIs()===e&&klBack(e.items[e.sel]||{})},KL.bg?380:0);
  }
  return!0;
}
/* ---- pilot ---- */
function kpLines(e){return"rows"===e.kind&&!(e.tabs&&e.tabs.length>1)?e.lines:e.tabs&&e.tabs.length>1&&"list"!==e.kind?[e.tabs]:e.lines}
function kpHead(e,t){ // zaznaczenie na przyciski strony; false = nie ma na co
  var n=kpLines(e);if(!n.length)return!1;KL.zone="head";
  if("rows"===e.kind&&n[0]!==e.tabs)e.hl=t?n.length-1:0,e.hi=0;else if(n[0]===e.tabs)e.hl=0,e.hi=e.tab;else e.hl=Math.min(e.hl,n.length-1),e.hi=0;return!0;
}
function kpToNav(){KL.nav.length&&(KL.zone="nav",KL.navI=KL.navHome)}
function kpMove(t){ // strzalki; null = zwykly ruch po rzedach
  var e=kpIs(),n=kpLines(e);
  if("nav"===KL.zone){if(40!==t)return null;if("opts"===e.kind)return KL.zone="head",!0;return kpHead(e)&&"list"!==e.kind||(KL.zone="cards"),!0}
  if("opts"===e.kind)return koMove(e,t),!0;
  if("head"===KL.zone){
    if("rows"===e.kind){
      var r=n[e.hl]||[];37===t?e.hi>0&&e.hi--:39===t?e.hi<r.length-1&&e.hi++:38===t?e.hl>0?(e.hl--,e.hi=0):kpToNav():e.hl<n.length-1?(e.hl++,e.hi=0):(KL.zone="cards",KL.row=KL.col=KL.from=0);
    }else if(n[0]===e.tabs)37===t?e.hi>0&&e.hi--:39===t?e.hi<e.tabs.length-1&&e.hi++:38===t?kpToNav():e.items.length||e.rows.length?KL.zone="cards":0;
    else 38===t?e.hl>0?e.hl--:kpToNav():40===t?e.hl<n.length-1&&e.hl++:39===t&&e.items.length&&(KL.zone="cards");
    return!0;
  }
  if("rows"===e.kind)return 38===t&&0===KL.row?(kpHead(e,!0)||kpToNav(),!0):null;
  if("list"===e.kind)37===t?kpHead(e):38===t?e.sel>0?e.sel--:kpToNav():40===t&&e.sel<e.items.length-1&&e.sel++;
  else{var o=kpCols(e)[0],a=e.items.length;37===t?e.sel%o&&e.sel--:39===t?e.sel%o<o-1&&e.sel<a-1&&e.sel++:38===t?e.sel>=o?e.sel-=o:kpHead(e)||kpToNav():Math.floor(e.sel/o)<Math.floor((a-1)/o)&&(e.sel=Math.min(e.sel+o,a-1))}
  return!0;
}
function kpPress(){ // OK na przycisku strony
  var e=kpIs();if(!e)return;if("opts"===e.kind)return koPress(1);var t=kpLines(e);if(t[0]===e.tabs&&e.tabs)return(e.hi!==e.tab||"promo"===e.kind)&&kpTab(e,e.hi),klDraw();
  var n=(t[e.hl]||[])[e.hi];if(!n)return;if(n.f)return n.f();var r=n.on&&n.cmd2||n.cmd;if(!r)return;
  if(kpCan(r))return kpOpen(r);
  if(n.play||r.watchEndpoint||r.watchPlaylistEndpoint||r.reelWatchEndpoint)return klLeave(r,!1);
  "on"in n&&kpAuth()&&(n.on=!n.on),klRun(r),klDraw(),klSoon();
}
function kpAuth(){return!!KL.req&&KL.req.h.some(function(e){return/^authorization$/i.test(e[0])})}
function kpKey(t,n){ // null = obsluga ekranu startowego
  var e=kpIs();if(!e)return null;
  if(n)return e.repeat||("nav"===KL.zone?(KL.zone="opts"===e.kind||"promo"===e.kind&&kpLines(e).length?"head":"cards",klDraw()):"opts"===e.kind&&"cards"===KL.zone?(KL.zone="head",klDraw()):kpBack()),!0;
  return null;
}
/* ---- menu filmu (przytrzymanie OK): polecenia sa od YouTube, wyglad nasz ---- */
var KM={el:null,list:null,i:0,it:null};
function kmItems(e){
  var t=e&&e.showMenuCommand,n=t&&((t.menu||{}).menuRenderer||{}).items;if(!n)return null;
  n=n.map(function(e){
    var t=e.menuNavigationItemRenderer||e.menuServiceItemRenderer||e.toggleMenuServiceItemRenderer;if(!t)return null;
    var n=t.isToggled,r=klText(t.text)||klText(n?t.toggledText:t.defaultText)||klText(t.title),o=t.navigationEndpoint||t.serviceEndpoint||t.command||(n?t.toggledServiceEndpoint:t.defaultServiceEndpoint);
    return r&&o?{t:r,cmd:o,srv:!t.navigationEndpoint}:null;
  }).filter(Boolean);return n.length?n:null;
}
function kmPanel(e){ // nowszy zapis: menu przychodzi osobno z serwera
  var t=(((e||{}).content||{}).engagementPanelSectionListRenderer||{}).content||{},n=((t.listViewModel||{}).listItems||[]).map(function(e){
    var t=e.listItemViewModel;if(!t)return null;var n=((((t.rendererContext||{}).commandContext||{}).onTap)||{}).innertubeCommand,r=klText(t.title);if(!n||!r)return null;
    var o=(n.commandExecutorCommand||{}).commands;if(o){o=o.filter(function(e){return!/"signal":"CLOSE_POPUP"/.test(JSON.stringify(e))});if(!o.length)return null;n=1===o.length?o[0]:{commandExecutorCommand:{commands:o}}}
    return{t:r,cmd:n,srv:!(n.watchEndpoint||n.browseEndpoint||n.reelWatchEndpoint||n.watchPlaylistEndpoint)};
  }).filter(Boolean);return n.length?n:null;
}
function kmOpen(e){
  var t=kmItems(e.more),r=!t&&(e.more.showEngagementPanelEndpoint||{});
  if(r){
    if(!r.identifier||!r.identifier.tag||!KL.req)return!1;kmShow(e,[{t:"Wczytuję…"}]);
    klPost("get_panel",{panelId:r.identifier.tag,params:(r.globalConfiguration||{}).params},function(t){if(!KM.list||KM.it!==e)return;var n=kmPanel(t);n?kmShow(e,n):(kmClose(),klMoreOld(e))});return!0;
  }
  return kmShow(e,t);
}
function kmShow(e,t){
  if(!KM.el){KM.el=kadrEl("km",null,KL.el);var n=kadrEl("km-in",null,KM.el);KM.ti=kadrEl("km-ti","",n),KM.su=kadrEl("km-su","",n),KM.win=kadrEl("km-l",null,n),KM.box=kadrEl("km-li",null,KM.win),KM.el.addEventListener("click",kmClose)}
  KM.list=t,KM.i=e.sel||0,KM.it=e,KM.ti.textContent=e.title,KM.su.textContent=e.lines[0]||"",KM.box.textContent="";
  KM.els=t.map(function(e,t){var n=kadrEl("km-b",e.t,KM.box);return n.addEventListener("click",function(e){e.stopPropagation(),KM.i=t,kmRun()}),n});KM.el.style.display="block",kmDraw();return!0;
}
function kmDraw(){KM.els.forEach(function(e,t){e.className="km-b"+(t===KM.i?" kl-f":"")});var e=KM.els[KM.i],t=KM.box.offsetHeight-KM.win.clientHeight;KM.box.style.transform=t>2&&e?"translate3d(0,"+-Math.round(Math.max(0,Math.min(t,(KM.i+.5)*e.offsetHeight-KM.win.clientHeight/2)))+"px,0)":""}
function kmClose(){KM.list=null,KM.el&&(KM.el.style.display="none")}
function kmRun(){
  var e=KM.list[KM.i],t=KM.it;if(!e||!e.cmd&&!e.f)return;kmClose();if(e.f)return e.f();
  if(kpOpen(e.cmd))return;
  if(!e.srv)return klLeave(e.cmd,!e.cmd.watchEndpoint);
  klRun(e.cmd),klSoon();
  if(/"feedbackEndpoint"/.test(JSON.stringify(e.cmd))){var n=kpIs(),r=n&&"rows"!==n.kind?n:KL.rows[KL.row],o=r?r.items.indexOf(t):-1;o>=0&&r.items.length>1&&(r.items.splice(o,1),klDraw())} // "nie interesuje mnie": film znika z rzedu
  t.done?t.done(e):klToast("Zrobione: "+e.t);
}
function kmKey(e,t,n){
  if(38===t)KM.i>0&&KM.i--;else if(40===t)KM.i<KM.list.length-1&&KM.i++;else if(n||37===t)return e.repeat||kmClose(),!0;else if(13===t){e.repeat||Date.now()-KM.up<300||kmRun();return!0}else return!0;
  return kmDraw(),!0;
}
function klToast(e){if(!KL.el)return;KM.to=KM.to||kadrEl("km-to","",KL.el),KM.to.textContent=e,KM.to.className="km-to km-on",clearTimeout(KM.tt),KM.tt=setTimeout(function(){KM.to.className="km-to"},2600)}
