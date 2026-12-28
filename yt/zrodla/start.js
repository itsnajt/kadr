/* Lekki ekran startowy: wlasna lista na danych YouTube. Stala liczba elementow (jedno duze zdjecie i szesc kart),
   a wszystko poza strona glowna robi prawdziwy YouTube przez swoje wlasne polecenia. */
var KL={el:null,rows:[],nav:[],row:0,col:0,zone:"cards",shown:!1,sig:null,left:!1,away:0,home:!0,full:!1,menu:!1,bgT:null,bg:"",hold:null,seenAt:0,learn:!0,want:"FEtopics",cur:"",wait:0,store:{},base:-1,reqs:{}};
function klLite(){return!!(window.__N1TR0_CFG__||window.__KADR_LITE__||screen.width*(window.devicePixelRatio||1)<1500)} // telewizor, lekkie okno albo maly ekran: mniejsze zdjecia
/* Komputer, format "Automatycznie": gdy karta graficzna nie umie AV1 (albo VP9), bierzemy format, ktory umie. Inaczej film liczy procesor. */
/* YouTube pyta o rozmiar, klatki itp. (takze o zmyslone, np. width=99999). Przegladarka na komputerze mowi na wszystko "tak",
   wiec YouTube jej nie wierzy i ucina wysokie jakosci. Odpowiadamy tak jak telewizor: do 8K i 120 klatek. */
function klPyt(){
  var e=window.MediaSource;if(klPyt.b||!e||!e.isTypeSupported)return;klPyt.b=1;var t=e.isTypeSupported,n={width:7680,height:4320,framerate:120,bitrate:3e8,channels:8},r={eotf:/^(bt709|smpte2084|arib-std-b67)$/i,cryptoblockformat:/^subsample$/i,"decode-to-texture":/^(true|false)$/i,experimental:/^allowed$/i,tunnelmode:/^false$/i};
  e.isTypeSupported=function(o){var a=/;\s*([\w-]+)\s*=\s*"?([^;"]*)"?/g,i;for(o=String(o);i=a.exec(o);){var u=i[1].toLowerCase();if(n[u]&&!(+i[2]<=n[u])||r[u]&&!r[u].test(i[2]))return!1}return t.call(e,o)};
}
function klKod(e){if(window.__N1TR0_CFG__)return e;klPyt();if("auto"!==e)return e;klKod.avc=!1;try{klKodTest();var t=localStorage.getItem("kadr-kodek");return klKod.avc="avc"===t,t||e}catch(t){return e}}
klKod.duze={};
function klDuze(e){ // karta umie tylko H.264 (do 1080p): wyzsze jakosci odkladamy na bok, wlaczy je dopiero reczny wybor
  if(!klKod.avc)return!0;var t=e.streamingData?e:e.playerResponse||{},n=(t.videoDetails||{}).videoId,r=((t.streamingData||{}).adaptiveFormats||[]).filter(function(e){return parseInt(e.qualityLabel,10)>1080}),o=r.filter(function(e){return/vp0?9/.test(e.mimeType)});
  if(n&&r.length&&!klKod.duze[n]){var a=Object.keys(klKod.duze);a.length>7&&delete klKod.duze[a[0]],klKod.duze[n]=o.length?o:r}return!0;
}
function klKodTest(){
  var e=navigator.mediaCapabilities;if(klKodTest.b||!e||!e.decodingInfo)return;klKodTest.b=1;
  Promise.all(["av01.0.08M.08","vp09.00.41.08","avc1.640028"].map(function(t,n){return e.decodingInfo({type:"media-source",video:{contentType:"video/"+(2===n?"mp4":n?"webm":"mp4")+'; codecs="'+t+'"',width:1920,height:1080,bitrate:4e6,framerate:30}}).then(function(e){return!!(e.supported&&e.powerEfficient)},function(){return!1})})).then(function(e){
    var t=e[0]?"":e[1]?"no_av1":e[2]?"avc":"",n=localStorage.getItem("kadr-kodek")||"";if(t===n)return;
    t?localStorage.setItem("kadr-kodek",t):localStorage.removeItem("kadr-kodek"),"auto"===nt("forceVideoCodec")&&fu(!1)})["catch"](function(){});
}
function klOn(){return!!nt("kadrLook")}
function klText(e){return e?"string"===typeof e?e:e.simpleText||e.content||(e.runs||[]).map(function(e){return e.text||""}).join(""):""}
function klRun(e){return Fv.getInstance().then(function(t){return t.resolveCommand(e)})}
function klLockup(e){ // nowszy zapis kafelka
  var t=(e.rendererContext||{}).commandContext||{},n=(t.onTap||{}).innertubeCommand,r=(e.metadata||{}).lockupMetadataViewModel||{},o=klText(r.title),a=(e.contentImage||{}).thumbnailViewModel||(((e.contentImage||{}).collectionThumbnailViewModel||{}).primaryThumbnail||{}).thumbnailViewModel||{};
  if(!n||!o)return null;
  var i=t.onLongPress,u=((a.image||{}).sources||[]).slice(-1)[0],d={cmd:n,more:i&&(i.innertubeCommand||i),title:o,lines:[],img:u&&u.url||"",dur:"",live:!1,pct:0,id:"",ch:/_CHANNEL$/.test(e.contentType||"")};
  (((r.metadata||{}).contentMetadataViewModel||{}).metadataRows||[]).forEach(function(e){var t=(e.metadataParts||[]).map(function(e){return klText(e.text).trim()}).filter(Boolean).join(" · ");t&&d.lines.push(t)});
  (a.overlays||[]).forEach(function(e){
    var t=e.thumbnailBottomOverlayViewModel||{},n=(t.progressBar||{}).thumbnailOverlayProgressBarViewModel||e.thumbnailOverlayProgressBarViewModel;n&&(d.pct=n.startPercent||0);
    (t.badges||[]).concat((e.thumbnailOverlayBadgeViewModel||{}).thumbnailBadges||[]).forEach(function(e){var t=e.thumbnailBadgeViewModel;t&&(/LIVE/.test(t.badgeStyle||"")?d.live=!0:d.dur=d.dur||klText(t.text))});
  });
  var c=n.watchEndpoint&&n.watchEndpoint.videoId||(/_VIDEO$/.test(e.contentType||"")?e.contentId:"")||"";return/^[\w-]{11}$/.test(c)&&(d.id=c),0===d.img.indexOf("//")&&(d.img="https:"+d.img),d;
}
function klTile(e){
  if(e&&e.lockupViewModel)return klLockup(e.lockupViewModel);
  var t=e&&e.tileRenderer;if(!t||!t.onSelectCommand||!t.metadata)return null;
  var n=t.metadata.tileMetadataRenderer||{},r=klText(n.title);if(!r)return null;
  var o=t.header&&t.header.tileHeaderRenderer||{},a=(o.thumbnail&&o.thumbnail.thumbnails||[]).slice(-1)[0],i={cmd:t.onSelectCommand,more:t.onLongPressCommand,title:r,lines:[],img:a&&a.url||"",dur:"",live:!1,pct:0,id:"",wide:!0,ch:/_CHANNEL$/.test(t.contentType||"")};
  (n.lines||[]).forEach(function(e){var t=((e.lineRenderer||{}).items||[]).map(function(e){return klText((e.lineItemRenderer||{}).text)}).join("").trim().replace(/[\s\u00a0\u2000-\u200a]{2,}/g," · ");t&&i.lines.push(t)});
  (o.thumbnailOverlays||[]).forEach(function(e){var t=e.thumbnailOverlayTimeStatusRenderer,n=e.thumbnailOverlayResumePlaybackRenderer;t&&(/LIVE$/.test(t.style||"")?i.live=!0:i.dur=klText(t.text)),n&&(i.pct=n.percentDurationWatched||0)});
  var u=t.onSelectCommand.watchEndpoint&&t.onSelectCommand.watchEndpoint.videoId||("TILE_CONTENT_TYPE_VIDEO"===t.contentType?t.contentId:"");
  return u&&/^[\w-]{11}$/.test(u)?i.id=u:i.wide=!1,0===i.img.indexOf("//")&&(i.img="https:"+i.img),i;
}
function klNext(e){var t=e&&e.continuations&&e.continuations[0];return t&&t.nextContinuationData&&t.nextContinuationData.continuation||""}
/* Dalsze filmy wczytujemy sami, tym samym zapytaniem, ktore przed chwila wyslal YouTube (to samo konto, ta sama strona). */
function klWatch(){
  var e=XMLHttpRequest.prototype,t=e.open,n=e.setRequestHeader,r=e.send;
  e.open=function(e,n){var r=KL.own?null:/\/youtubei\/v1\/(browse|search|guide|next)(\?|$)/.exec(n);this.__kl=r?{k:r[1],u:String(n),h:[]}:null;return t.apply(this,arguments)};
  e.setRequestHeader=function(e,t){this.__kl&&this.__kl.h.push([e,t]);return n.apply(this,arguments)};
  e.send=function(e){this.__kl&&"string"===typeof e&&e.length>200&&(this.__kl.b=e,KL.reqs[this.__kl.k]=KL.req=this.__kl);return r.apply(this,arguments)};
}
function klPost(e,t,n){ // zapytanie takie samo, jakie wysyla YouTube (to samo konto i jezyk)
  var r=KL.reqs[e]||KL.req;if(!r)return n(null);
  try{
    var o=JSON.parse(r.b),a=new XMLHttpRequest,i={context:o.context};for(var u in t)i[u]=t[u];
    KL.own=!0;try{a.open("POST",r.u.replace(/v1\/.*/,"v1/"+e+"?t="+Math.random().toString(36).slice(2)),!0)}finally{KL.own=!1}
    r.h.forEach(function(e){try{a.setRequestHeader(e[0],/request-time/i.test(e[0])?String(Date.now()):e[1])}catch(e){}});
    a.onload=function(){var e=null;KL.own=!0;try{200===a.status&&(e=JSON.parse(a.responseText))}catch(e){}KL.own=!1,n(e)};
    a.onerror=a.ontimeout=function(){n(null)},a.timeout=15e3,a.send(JSON.stringify(i));
  }catch(e){n(null)}
}
function klFetch(e,t){klPost("SEARCH"===KL.cur?"search":"browse",{continuation:e},function(e){t(e&&e.continuationContents||null,!e)})}
function klRetry(e,t){e.next=t,e.busy=!0,setTimeout(function(){e.busy=!1},3e3)} // chwilowy brak sieci: sprobujemy jeszcze raz, zamiast konczyc liste // e = znacznik dalszej czesci listy
function klMoreRow(e){ // kolejne filmy w rzedzie
  var t=e.next;if(!t||e.busy||!KL.req)return;e.busy=!0;
  klFetch(t,function(r,o){var i=t;t=r;if(o)return klRetry(e,i);e.busy=!1,e.next="";var n=t&&(t.horizontalListContinuation||t.gridContinuation);
    if(!n&&t&&t.sectionListContinuation){var r=((t.sectionListContinuation.contents||[])[0]||{}).shelfRenderer;n=r&&(r.content||{}).horizontalListRenderer} // tak odpowiada szukanie
    if(!n)return;
    e.items=e.items.concat((n.items||[]).map(klTile).filter(Boolean)).slice(0,120),e.next=e.items.length<120?klNext(n):"",klDraw()});
}
function klMoreRows(){ // kolejne rzedy
  var e=KL.store[KL.cur];if(!e||!e.next||e.busy||!KL.req)return;var t=e.next;e.busy=!0;
  klFetch(t,function(r,o){var i=t;t=r;if(o)return klRetry(e,i);e.busy=!1,e.next="";var n=t&&(t.sectionListContinuation||((t.tvSurfaceContentContinuation||{}).content||{}).sectionListRenderer);if(!n)return;
    Array.prototype.push.apply(e.rows,klShelves(n.contents)),e.next=e.rows.length<60?klNext(n):"",klDraw()});
}
function klShelves(e){ // [tytul rzedu, karty]
  return(e||[]).map(function(e){
    var t=e.shelfRenderer;if(!t)return null;
    var n=t.content||{},r=(n.horizontalListRenderer||n.gridRenderer||n.expandedShelfContentsRenderer||{}).items||[],o=((t.headerRenderer||{}).shelfHeaderRenderer||{}),a=(o.avatarLockup||{}).avatarLockupRenderer||{},i=klText(a.title)||klText(o.title)||klText(t.title);
    r=r.map(klTile).filter(Boolean);return r.length?{title:i||"Więcej propozycji",plain:!i,items:r,next:klNext(n.horizontalListRenderer||n.gridRenderer)}:null;
  }).filter(Boolean);
}
function klTrim(e,o){ // schowana strona YouTube dostaje tylko kilka kafelkow, zeby nie rysowala setek
  var t=0;return e.filter(function(e){
    if(!e.shelfRenderer)return!0;if(t++)return!1;
    var n=e.shelfRenderer.content||{};["horizontalListRenderer","gridRenderer"].forEach(function(e){n[e]&&Array.isArray(n[e].items)&&(n[e].items=n[e].items.slice(0,o||3),delete n[e].continuations,n[e].items.forEach(function(e){e.tileRenderer&&delete e.tileRenderer.onFocusCommand}))});return!0;
  });
}
function klData(e){ // wywolywane dla kazdej odpowiedzi YouTube, po usunieciu reklam
  if(!e||"object"!=typeof e)return e;
  try{
    if(Array.isArray(e.items)&&e.items.some(function(e){return e&&e.guideSectionRenderer})){var t=[];e.items.concat(e.footer||[]).forEach(function n(e){e&&"object"==typeof e&&(e.guideEntryRenderer?t.push(e.guideEntryRenderer):Object.keys(e).forEach(function(t){/^(guideSectionRenderer|items|\d+)$/.test(t)&&n(e[t])}))}),klNav(t),klMenuBez(e.items)}
    if(e.currentVideoEndpoint&&e.contents&&e.contents.singleColumnWatchNextResults&&!KL.own)try{kgNext(e)}catch(e){Io.warn("Film:",e)}
    if(KL.own)return e;
    var r=((e.contents||{}).tvBrowseRenderer||{}).content;if(!r)return e;
    var o=r.tvSurfaceContentRenderer,a=o&&(o.content||{}).sectionListRenderer,l=klPage(e)||o&&klId(o.targetId)||(KL.wait?KL.want:"");if(!/^FEtopics/.test(l))return e; // reszte stron rysuje strony.js
    var i=a&&Array.isArray(a.contents)?klShelves(a.contents):[];
    if(!i.length)return l===KL.want&&(delete KL.store[l],klNative()),e; // inny uklad (np. zakladki kanalow): rysuje YouTube
    KL.store[l]={rows:i,next:klNext(a),sig:null};
    klOn()&&!KL.full&&(a.contents=klTrim(a.contents),delete a.continuations);
    l===KL.want&&(KL.learn=!0,KL.seenAt=Date.now(),klUse(l),klSoon());
  }catch(e){Io.warn("Start:",e)}
  return e;
}
function klPage(e){ // ktorej strony dotyczy odpowiedz (YouTube wczytuje dzialy z wyprzedzeniem)
  var t="";(((e.responseContext||{}).serviceTrackingParams)||[]).forEach(function(e){(e.params||[]).forEach(function(e){"browse_id"===e.key&&(t=t||klId(e.value))})});return t;
}
function klId(e){var t=/FE\w+$/.exec(e||"");t=t&&t[0];return"FEwhat_to_watch"===t||"default"===e?"FEtopics":t||""}
function klNavHas(e){return"FEtopics"===e||KL.nav.some(function(t){return t.id===e})}
function klCmdId(e){return klId(((e||{}).browseEndpoint||{}).browseId)}
function klUse(e){ // pokaz podany dzial z tego, co juz znamy
  var t=KL.store[e];if(!t)return!1;
  KL.cur!==e&&KL.cur&&KL.store[KL.cur]&&(KL.store[KL.cur].at=[KL.row,KL.col,KL.from]);
  KL.cur=KL.want=e,KL.rows=t.rows,KL.sig=t.sig,KL.wait=0,KL.away=0,KL.left=!1,KL.home=!0,KL.zone="cards",KL.row=KL.col=KL.from=0;
  "PAGE"!==e&&"PAGE"===KL.was&&KP.st.length&&(KP.st=[]),KL.was=e,KL.navHome=KL.navI=Math.max(0,KL.nav.map(function(e){return e.search?"SEARCH":e.id}).indexOf(e)),klDraw();return!0;
}
function klSkip(e){ // te kafelki rysujemy sami, wiec nie sprawdzamy drugi raz rozmiarow miniatur
  if(!klOn()||KL.full||!e)return!1;if(KL.own)return!0;if(e.continuationContents)return!1;
  var t=(((e.contents||{}).tvBrowseRenderer||{}).content||{}).tvSurfaceContentRenderer;return!!t&&!!((t.content||{}).sectionListRenderer);
}
function klNative(){KL.wait=0,KL.home=!1,klShow(!1)}
function klHome(){return KL.nav.filter(function(e){return"FEtopics"===e.id})[0]||{id:"FEtopics",cmd:{browseEndpoint:{browseId:"FEtopics"}}}}
function klOpen(e){ // dzial z gornego menu: z pamieci od razu, inaczej czekamy chwile na dane
  var t=klId(e.id);KL.want=t,KL.learn=!0,KL.seenAt=Date.now();if(!klUse(t))KL.wait=Date.now(),KL.navHome=KL.navI,klDraw();else KL.store[t].sig=KL.sig=null;
  klRun(e.cmd),klSoon(),setTimeout(klSync,2600);
}
/* Dzialy, ktorych nie chcemy w menu (opcje "Ukryj ..."). */
function klZbedny(e){
  var t=e.navigationEndpoint||{},n=(t.browseEndpoint||{}).browseId||"";if(t.reelWatchEndpoint||/SHORTS/.test((e.icon||{}).iconType||""))return!!nt("removeGlobalShorts");
  if(!/^FEtopics_/.test(n))return!1;var r={music:"kadrBezMuzyki",live:"removeLiveVideos",movies:"kadrBezFilmow",gaming:"kadrBezGier",podcasts:"kadrBezPodcastow"}[n.slice(9)]||"kadrBezReszty";return!!nt(r);
}
function klMenuBez(e){(e||[]).forEach(function(e){var t=(e||{}).guideSectionRenderer;t&&Array.isArray(t.items)&&(t.items=t.items.filter(function(e){return!e||!e.guideEntryRenderer||!klZbedny(e.guideEntryRenderer)}))})}
function klNav(e){
  KL.allNav=e,e=e.filter(function(e){return!klZbedny(e)});
  var t=e.map(function(e){var t=e.navigationEndpoint||{},n=(t.browseEndpoint||{}).browseId||"";return{t:klText(e.formattedTitle)||klText(e.title),cmd:t,icon:(e.icon||{}).iconType||"",id:klId(n),search:!!t.searchEndpoint}}).filter(function(e){return e.t&&"undefined"!==typeof e.cmd&&Object.keys(e.cmd).length});
  t.length&&(t.push({t:"Konto",id:"",acc:!0}),KL.nav=t,KL.navI=KL.navHome=Math.max(0,t.map(function(e){return e.id}).indexOf(KL.cur||"FEtopics")),KL.el&&klNavBuild(),klDraw());
}
function klSig(){var e=/WEB_PAGE_TYPE_(\w+)/.exec(document.body?document.body.className:""),t=location.hash,n=/[?&]c=([^&]+)/.exec(t);return(e?e[1]:"")+"|"+t.replace(/^#/,"").replace(/[?&].*/,"")+(n?"?"+n[1]:"")}
function klImg(e,t){return e.id?"https://i.ytimg.com/vi/"+e.id+"/"+t+".jpg":e.img}
function klCardNew(e,n,r){ // jedna karta: n = numer, r(n, menu) = klikniecie
  var t=kadrEl("kl-card",null,e);t.box=kadrEl("kl-box",null,t),t.im=document.createElement("img"),t.im.decoding="async",t.box.appendChild(t.im),t.im.onload=function(){t.im.naturalWidth>120||!t.it||!t.it.id?t.im.style.opacity=1:t.im.onerror()},t.im.onerror=function(){ // starsze filmy nie maja duzej miniatury
    var e=t.it&&t.it.id?klImg(t.it,"hqdefault"):"";t.im.style.opacity=0,e&&t.im.src!==e&&(t.im.src=e)};
  t.tag=kadrEl("kl-tag","",t.box),t.bar=kadrEl("kl-bar",null,t.box),t.fill=kadrEl("kl-fill",null,t.bar),t.b=kadrEl("kl-t","",t),t.s=kadrEl("kl-s","",t);
  t.addEventListener("click",function(){r(n,!1)}),t.addEventListener("contextmenu",function(e){e.preventDefault(),r(n,!0)});return t;
}
var KL_PRE=[];function klAhead(e){ // gdy pilot stoi: miniatury, ktore zaraz beda potrzebne
  clearTimeout(KL.preT),KL.preT=setTimeout(function(){KL_PRE=e.filter(Boolean).slice(0,6).map(function(e){var t=new Image;t.decoding="async",t.src=e.id?klImg(e,klLite()?"hqdefault":"hq720"):e.img;return t})},420);
}
function klCard(e,r,t){ // wypelnienie karty filmem r; t = zaznaczona
  var n="kl-card"+(t?" kl-f":"");e.className!==n&&(e.className=n),e.style.visibility=r?"visible":"hidden";if(e.it===r)return;e.it=r;if(!r)return;
  var o=r.id?klImg(r,klLite()?"hqdefault":"hq720"):r.img;e.im.style.opacity=0,o?e.im.src=o:e.im.removeAttribute("src"),e.im.className=r.id?"":r.ch?"kl-ava":"kl-fit",e.b.textContent=r.title,e.s.textContent=r.lines[0]||"",e.tag.textContent=r.live?"NA ŻYWO":r.dur,e.tag.className="kl-tag"+(r.live?" kl-live":""),e.tag.style.display=r.live||r.dur?"":"none",e.bar.style.display=r.pct?"":"none",e.fill.style.width=r.pct+"%";
}
function klFit(){ // okno nizsze niz 16:9 (np. z paskiem tytulu): caly uklad zmniejszamy, zeby nic na siebie nie wchodzilo
  var e=Math.min(1,innerHeight/(.5625*innerWidth));[KL.el,KG.el].forEach(function(t){if(!t)return;var n=t.style;e<.995?(n.width=100/e+"vw",n.height=100/e+"vh",n.transformOrigin="0 0",n.transform="scale("+e.toFixed(4)+")"):n.width=n.height=n.transform=""});
}
window.addEventListener("resize",function(){klFit(),KL.shown&&klDraw()});
function klBuild(){
  if(KL.el||!document.body)return;
  var e=KL.el=kadrEl("kl");KL.pic=kadrEl("kl-pic",null,e),KL.pic2=kadrEl("kl-pic",null,e),kadrEl("kl-dim",null,e);
  KL.navBox=kadrEl("kl-nav",null,e),KL.navIn=kadrEl("kl-nav-in",null,KL.navBox);
  var t=kadrEl("kl-info",null,e);KL.h=kadrEl("kl-h","",t),KL.meta=kadrEl("kl-meta","",t);
  var n=kadrEl("kl-low",null,e);KL.rt=kadrEl("kl-rt","",n),KL.cards=kadrEl("kl-cards",null,n),KL.next=kadrEl("kl-next","",n);
  KL.els=[0,1,2,3,4,5].map(function(e){return klCardNew(KL.cards,e,function(e,t){KF.open=!1,KL.zone="cards",KL.col=KL.from+e,klDraw(),t?klMore():klPlay()})});
  KL.ask=kadrEl("kl-ask",null,e);var r=kadrEl("kl-ask-in",null,KL.ask);kadrEl("kl-ask-h","Zamknąć YouTube?",r);KL.askB=["Zostań","Zamknij"].map(function(e,t){var n=kadrEl("kl-btn",e,r);return n.addEventListener("click",function(){KL.askI=t,klKey({keyCode:13})}),n});
  e.addEventListener("wheel",function(e){KL.wheel&&Date.now()-KL.wheel<220||(KL.wheel=Date.now(),klMove(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX>0?39:37:e.deltaY>0?40:38))});
  ["click","mousedown","mouseup","pointerdown","pointerup"].forEach(function(t){e.addEventListener(t,function(e){e.stopPropagation()})});
  document.body.appendChild(e),klNavBuild(),klFit();
}
function klNavBuild(){KL.navIn&&(KL.navIn.textContent="",KL.navEls=KL.nav.map(function(e,t){var n=kadrEl("kl-tab",e.t,KL.navIn);return n.addEventListener("click",function(){KL.zone="nav",KL.navI=t,klDraw(),klGo()}),n}))}
function klDraw(){
  if(!KL.el)return;KF.el||"PAGE"===KL.cur||(KL.el.className="kl");kfDraw();var i="PAGE"===KL.cur&&kpDraw();klTabs();if(i||!KL.rows.length&&!klOwn())return;
  var l=klOwn(),o="SEARCH"===KL.cur;KL.row=Math.max(0,Math.min(KL.row,KL.rows.length-(l?1:0)));var e=!l&&KL.row===KL.rows.length,t=l&&!KL.rows.length?{title:"",items:[]}:e?{title:"Cała strona",items:[{title:"Pokaż zwykły układ YouTube",lines:["Wszystkie rzędy, jak dotąd"],img:"",id:"",all:!0,dur:"",pct:0}]}:KL.rows[KL.row],n=t.items;
  KL.col=Math.max(0,Math.min(KL.col,n.length-1)),o&&KF.open&&(KL.col=KL.from=0),KL.from=Math.max(0,Math.min(KL.from||0,KL.col)),KL.col>KL.from+3&&(KL.from=KL.col-3),KL.from=Math.min(KL.from,Math.max(0,n.length-4));
  KL.rt.textContent=t.title,KL.next.textContent=e?"":(KL.rows[KL.row+1]||{title:l?"":"Cała strona"}).title;
  KL.els.forEach(function(e,t){klCard(e,n[KL.from+t],"cards"===KL.zone&&!(o&&KF.open)&&KL.from+t===KL.col)});
  !e&&KL.col>n.length-7&&klMoreRow(t),KL.row>KL.rows.length-3&&klMoreRows();
  var r=n[KL.col]||{title:"",lines:[],id:"",img:""};KL.h.textContent=r.title,KL.meta.textContent=r.lines.concat(r.live?"Na żywo":r.dur||[]).filter(Boolean).join(" · ");
  !(o&&KF.open)&&KL.shown&&klAhead(((KL.rows[KL.row+1]||{}).items||[]).slice(0,5));KL.cards.style.opacity=KL.wait?.35:1;var a=kpIs();
  clearTimeout(KL.bgT),KL.shown&&(KL.bgT=setTimeout(function(){klBack(o&&KF.open?{}:a&&"head"===KL.zone?{img:a.bg,id:"",hd:!0,none:!a.bg}:r)},KL.bg?380:0));
}
function klTabs(){ // gorne menu i pytanie o zamkniecie
  (KL.navEls||[]).forEach(function(e,t){e.className="kl-tab"+(t===KL.navHome?" kl-cur":"")+("nav"===KL.zone&&t===KL.navI?" kl-f":"")});
  var o=(KL.navEls||[])[KL.navI];if(o&&KL.shown){var a=KL.navBox.clientWidth,i=KL.navIn.scrollWidth,u=Math.max(0,Math.min(i-a,o.offsetLeft+o.offsetWidth/2-a/2));KL.navIn.style.transform="translate3d("+-Math.round("nav"===KL.zone?u:0)+"px,0,0)"}
  KL.navBox.style.display=KL.nav.length?"":"none",KL.ask.style.display="ask"===KL.zone?"block":"none",KL.askB.forEach(function(e,t){e.className="kl-btn"+(t===KL.askI?" kl-f":"")});
}
function klBack(e){ // duze zdjecie zmieniamy dopiero, gdy pilot sie zatrzyma
  if(!e)return;var l=e.id||e.img;if(!l)return KL.bg="",void(KL.pic.className=KL.pic2.className="kl-pic");if(KL.bg===l)return;KL.bg=l;
  var t=e.id?klLite()?["hq720","hqdefault"]:["maxresdefault","hq720","hqdefault"]:["x"],n=new Image;
  n.onload=function(){if(KL.bg!==l)return;if(n.naturalWidth<=120&&t.length)return void r();var o=KL.pic;KL.pic=KL.pic2,KL.pic2=o,KL.pic.style.backgroundImage='url("'+n.src+'")',KL.pic.className="kl-pic kl-in"+(e.id||e.hd||/i\.ytimg\.com/.test(e.img)?"":" kl-soft"),o.className="kl-pic"},n.onerror=function(){t.length&&KL.bg===l&&r()};
  function r(){n.src=klImg(e,t.shift())}r();
}
function klShow(e){
  if(e===KL.shown)return;KL.shown=e,klBuild();if(!KL.el)return void(KL.shown=!1);
  KL.el.style.display=e?"block":"none",document.documentElement.classList.toggle("kadr-start",e),e?(klDraw(),setTimeout(klGuideOut,350)):clearTimeout(KL.bgT);
}
function klGuideOut(){ // pod spodem zaznaczenie nie moze zostac w menu bocznym, bo zaslonilby nastepna strone
  KL.shown&&document.querySelector("ytlr-guide-response.zylon-focus")&&klSend(39,"ArrowRight");
}
function klSend(e,t){ // klawisz dla YouTube pod spodem
  var n=document.activeElement||document.body;KL.pass=!0;
  try{["keydown","keyup"].forEach(function(r){var o=new KeyboardEvent(r,{key:t,code:t,bubbles:!0,cancelable:!0});["keyCode","which"].forEach(function(t){Object.defineProperty(o,t,{get:function(){return e}})}),n.dispatchEvent(o)})}finally{KL.pass=!1}
}
function klPopup(){for(var e=document.querySelectorAll("ytlr-overlay-section-renderer,ytlr-overlay-panel-renderer,ytlr-overlay-two-panel-renderer,ytlr-engagement-panel-section-list-renderer,ytlr-animated-overlay,ytlr-dialog,ytlr-dialog-renderer,ytlr-dialog-layout-renderer,ytlr-modal-dialog-renderer,ytlr-modal-overlay-renderer"),t=0,n=0;n<e.length;n++){var r=e[n].getBoundingClientRect();r.width>40&&r.height>40&&!e[n].closest(".zylon-hidden,[hidden]")&&t++}return t}
function klSync(){ // czy jestesmy na stronie, ktora rysujemy sami
  if(!klOn()||KL.full||!document.body)return klShow(!1);
  var e=klSig();if(KL.acc&&klAccSync(e))return klShow(!1);
  if(KP.pend){if(Date.now()-KP.pend.at>9e3)KP.pend=null;else if(/^BROWSE\|.*browse/.test(e)){var a=KP.pend;KP.pend=null;return void(kpOpen(a.cmd,{nat:!0})&&klSoon())}}
  if(!KL.rows.length&&!klOwn())return klShow(!1);if(!(klOwn()&&e===KL.sig)&&/^(WATCH|SEARCH|SHORTS|ACCOUNT_SELECTOR|SETTINGS)/.test(e))return KL.wait=0,KL.away&&(KL.left=!0),/^(WATCH|SHORTS)/.test(e)&&(KL.film=!0),klShow(!1);
  if(KL.film&&/^BROWSE/.test(e)){KL.film=!1;if(null===KL.sig&&KL.store[KL.cur])KL.sig=KL.store[KL.cur].sig=e,KL.left=!0} // film otwarty tak szybko, ze ekran nie zdazyl zapamietac swojego miejsca
  if(KL.wait){if(Date.now()-KL.wait<2500)return;return klNative()} // dane nie przyszly: prawdziwy YouTube
  if(KL.learn&&KL.home&&e!==KL.sig){var t=Date.now()-KL.seenAt;if(null===KL.sig&&t<450)return;(null===KL.sig||t<2500)&&(KL.sig=KL.store[KL.cur].sig=e)}
  if(KL.menu)return klShow(!1);
  if(e!==KL.sig){
    for(var n in KL.store)if(n!==KL.cur&&"SEARCH"!==n&&"PAGE"!==n&&KL.left&&KL.store[n].sig===e){var r=KL.store[n].at;return klUse(n),r&&(KL.row=r[0],KL.col=r[1],KL.from=r[2]),klShow(!0),void klDraw()}
    return KL.left=!0,klShow(!1);
  }
  if(KL.left)KL.left=!1,KL.home=!0,KL.away=0;
  if(!KL.home&&KL.away&&Date.now()-KL.away>2500&&klPopup()<=Math.max(0,KL.base))KL.home=!0,KL.away=0; // polecenie otworzylo tylko okno, ktore juz zamknieto
  if(!KL.home||KL.away&&Date.now()-KL.away<8e3)return klShow(!1);
  klTop();
}
function klTop(){var o=klPopup();if(KL.base<0)KL.base=o;if(o>KL.base)return klShow(!1);KL.base=o,KL.away=0,klShow(!0)} // okno YouTube ma pierwszenstwo
function klSoon(){[30,250,700,1300].forEach(function(e){setTimeout(klSync,e)})}
function klLeave(e,t){KL.away=Date.now(),KL.left=KL.film=!1,KL.learn=!1,t&&(KL.home=!1),klShow(!1),klRun(e),klSoon()}
function klItem(){var e=kpItem();if(void 0!==e)return e;var t=KL.rows[KL.row];return t?t.items[KL.col]||null:klOwn()?null:void 0} // zaznaczony film; undefined = ostatni wiersz "Cala strona"
function klPlay(){
  var a=kpIs();if(a&&"opts"===a.kind)return koPress(1);
  "SEARCH"===KL.cur&&KF.q.trim()&&KF.done===KF.q.trim()+"|0"&&(KF.done=KF.q.trim()+"|1",klPost("search",{query:KF.q.trim()},function(){}));
  var t=klItem();if(void 0===t)return klFull();
  t&&(kpOpen(t.cmd)||klLeave(t.cmd,!t.cmd.watchEndpoint));
}
function klReload(){var e=document.querySelector(q)||document.body;e.dispatchEvent(new CustomEvent("innertube-command",{bubbles:!0,composed:!0,detail:{clickTrackingParams:"",signalServiceEndpoint:{signal:"CLIENT_SIGNAL",actions:[{clickTrackingParams:"",signalAction:{signal:"SOFT_RELOAD_PAGE"},commandMetadata:{webCommandMetadata:{clientAction:!0}}}]}}}))}
function klFull(){KL.full=!0,KL.fullAt=Date.now(),KL.store={},KL.rows=[],klShow(!1),klReload()} // zwykly uklad az do nastepnego wejscia na strone z menu
function klMore(){var t=klItem();t&&t.more&&!kmOpen(t)&&klMoreOld(t)}
function klMoreOld(t){(KL.menu=!0,klShow(!1),klRun(t.more),setTimeout(function(){KL.menu&&klPopup()<=Math.max(0,KL.base)&&!document.querySelector("yt-unified-overlay-stage .zylon-focus")&&(KL.menu=!1,klSync())},1800))} // prawdziwe menu filmu: na pozniej, nie interesuje mnie, kanal...
/* Zmiana konta: ekran wyboru i logowanie robi YouTube, my tylko go otwieramy i potem bierzemy dane nowego konta. */
function klAccount(){
  KL.acc=1,KL.accAt=Date.now(),KL.zone="cards",klShow(!1);
  klRun({requestAccountSelectorCommand:{identityActionContext:{eventTrigger:"ACCOUNT_EVENT_TRIGGER_STANDARD",nextEndpoint:{browseEndpoint:{browseId:"FEtopics"}}}}}),klSoon();
}
function klAccSync(e){ // true = trwa wybor konta, niczego nie zaslaniamy
  var t=/^(ACCOUNT_SELECTOR|WELCOME|SIGN_IN)/.test(e)||klPopup()>Math.max(0,KL.base);
  if(t){ // dane poprzedniego konta znikaja od razu
    if(1===KL.acc)KL.acc=2,KL.store={},KL.rows=[],KP.st=[],KL.cur="",KL.want="FEtopics",KL.left=!1,KL.away=0,KL.base=-1,KL.reqs={},KL.req=null,localStorage.removeItem("kadr-szukane"),KG.next=null,KF.sug=[],KF.q="",KF.done="";
    return!0;
  }
  if(1===KL.acc){if(Date.now()-KL.accAt<4e3)return!0;KL.acc=0;return!1} // ekran sie nie otworzyl
  KL.acc=0,KL.home=!0,KL.learn=!0,KL.seenAt=Date.now(),setTimeout(function(){KL.rows.length&&KL.req||klReload()},900);return!0;
}
function klGo(){var e=KL.nav[KL.navI];e&&(e.acc?klAccount():e.full?klFull():e.search?kfOpen():kpCan(e.cmd)?kpOpen(e.cmd,{nav:KL.navI}):e.cmd.applicationSettingsEndpoint&&koOpen()?0:e.id===KL.cur?(KL.zone="cards",klDraw()):e.id?klOpen(e):klLeave(e.cmd,!0))}
function klMove(e){
  var t=KL.rows[KL.row],n=t?t.items.length:1;
  if(kpIs()&&null!==kpMove(e))return klDraw();
  if("nav"===KL.zone)37===e&&KL.navI>0?KL.navI--:39===e&&KL.navI<KL.nav.length-1?KL.navI++:40===e&&(KL.zone="cards",KL.navI=KL.navHome);
  else if(kfOn())return kfMove(e);
  else if(37===e)KL.col>0&&KL.col--;else if(39===e)KL.col<n-1&&KL.col++;
  else if(40===e)KL.row<KL.rows.length-(klOwn()?1:0)&&(KL.row++,KL.col=KL.from=0);else if(38===e)KL.row>0?(KL.row--,KL.col=KL.from=0):"SEARCH"===KL.cur?kfUp():KL.nav.length&&(KL.zone="nav",KL.navI=KL.navHome);
  klDraw();
}
function klKey(e){
  var t=e.keyCode,n=27===t||8===t||461===t||10009===t||166===t;
  if(n&&2===KL.acc&&/^ACCOUNT_SELECTOR/.test(klSig())&&!klPopup()&&!document.querySelector("yt-unified-overlay-stage .zylon-focus"))return e.repeat||klRun(klHome().cmd),!0; // rezygnacja ze zmiany konta (YouTube zamknalby aplikacje)
  if(KL.menu&&n)return setTimeout(function(){klPopup()>Math.max(0,KL.base)||(KL.menu=!1,klSync())},700),!1;
  if(!KL.shown&&n&&klOn()&&!KL.full&&!Wl()&&KL.store.FEtopics&&document.querySelector("ytlr-guide-response.zylon-focus")&&!/^WATCH/.test(klSig()))return klOpen(klHome()),!0; // drugie "wstecz" z szukania lub dzialu: strona glowna
  if(!KL.shown||Wl())return!1;
  if(KM.list)return kmKey(e,t,n);
  if("ask"===KL.zone)return 37===t?KL.askI=0:39===t?KL.askI=1:n?KL.zone="cards":13===t&&(KL.zone="cards",KL.askI&&window.close()),klDraw(),!0;
  if("SEARCH"===KL.cur){if(KF.open){var i=kfKey(e,t,n);if(null!==i)return i}else if(n)return e.repeat||(kfUp(),klDraw()),!0}
  var u=kpKey(t,n);if(null!==u&&"ask"!==KL.zone)return u?!0:!1;
  if(n){if("nav"===KL.zone&&KL.cur!=="FEtopics"&&KL.nav[0]){return KL.zone="cards",klOpen(klHome()),!0}return KL.row||KL.col?(KL.row=KL.col=KL.from=0,KL.zone="cards"):KL.cur!=="FEtopics"&&"cards"===KL.zone?(KL.zone="nav",KL.navI=KL.navHome):(KL.zone="ask",KL.askI=0),klDraw(),!0}
  if(t>=37&&t<=40)return klMove(t),!0;
  if(13===t){ // krotko = wlacz, przytrzymanie = menu filmu
    if("nav"===KL.zone||"head"===KL.zone)return e.repeat||(KL.hold={nav:!0}),!0; // dopiero po puszczeniu, zeby to samo nacisniecie nie trafilo na nowa strone
    if(!KL.hold)KL.hold={t:setTimeout(function(){KL.hold={done:!0},klMore()},650)};return!0;
  }
  return!1;
}
function klUp(e){
  if(13!==e.keyCode||!KL.hold)return;var t=KL.hold;KL.hold=null;
  if(t.done)return;clearTimeout(t.t);
  if(KL.shown)t.nav?"nav"===KL.zone?klGo():"head"===KL.zone&&kpPress():"cards"===KL.zone&&klPlay();
}
