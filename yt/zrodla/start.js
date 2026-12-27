/* Lekki ekran startowy: wlasna lista na danych YouTube. Stala liczba elementow (jedno duze zdjecie i szesc kart),
   a wszystko poza strona glowna robi prawdziwy YouTube przez swoje wlasne polecenia. */
var KL={el:null,rows:[],nav:[],row:0,col:0,zone:"cards",shown:!1,sig:null,left:!1,away:0,home:!0,full:!1,menu:!1,pages:0,bgT:null,bg:"",hold:null,seenAt:0,learn:!0,want:"FEtopics",cur:"",wait:0,store:{},base:-1};
function klOn(){return!!nt("kadrLook")}
function klText(e){return e?"string"===typeof e?e:e.simpleText||e.content||(e.runs||[]).map(function(e){return e.text||""}).join(""):""}
function klRun(e){return Fv.getInstance().then(function(t){return t.resolveCommand(e)})}
function klLockup(e){ // nowszy zapis kafelka
  var t=(e.rendererContext||{}).commandContext||{},n=(t.onTap||{}).innertubeCommand,r=(e.metadata||{}).lockupMetadataViewModel||{},o=klText(r.title),a=(e.contentImage||{}).thumbnailViewModel||(((e.contentImage||{}).collectionThumbnailViewModel||{}).primaryThumbnail||{}).thumbnailViewModel||{};
  if(!n||!o)return null;
  var i=t.onLongPress,u=((a.image||{}).sources||[]).slice(-1)[0],d={cmd:n,more:i&&(i.innertubeCommand||i),title:o,lines:[],img:u&&u.url||"",dur:"",live:!1,pct:0,id:""};
  (((r.metadata||{}).contentMetadataViewModel||{}).metadataRows||[]).forEach(function(e){var t=(e.metadataParts||[]).map(function(e){return klText(e.text).trim()}).filter(Boolean).join(" • ");t&&d.lines.push(t)});
  (a.overlays||[]).forEach(function(e){
    var t=e.thumbnailBottomOverlayViewModel||{},n=(t.progressBar||{}).thumbnailOverlayProgressBarViewModel||e.thumbnailOverlayProgressBarViewModel;n&&(d.pct=n.startPercent||0);
    (t.badges||[]).concat((e.thumbnailOverlayBadgeViewModel||{}).thumbnailBadges||[]).forEach(function(e){var t=e.thumbnailBadgeViewModel;t&&(/LIVE/.test(t.badgeStyle||"")?d.live=!0:d.dur=d.dur||klText(t.text))});
  });
  var c=n.watchEndpoint&&n.watchEndpoint.videoId||"";return/^[\w-]{11}$/.test(c)&&(d.id=c),0===d.img.indexOf("//")&&(d.img="https:"+d.img),d;
}
function klTile(e){
  if(e&&e.lockupViewModel)return klLockup(e.lockupViewModel);
  var t=e&&e.tileRenderer;if(!t||!t.onSelectCommand||!t.metadata)return null;
  var n=t.metadata.tileMetadataRenderer||{},r=klText(n.title);if(!r)return null;
  var o=t.header&&t.header.tileHeaderRenderer||{},a=(o.thumbnail&&o.thumbnail.thumbnails||[]).slice(-1)[0],i={cmd:t.onSelectCommand,more:t.onLongPressCommand,title:r,lines:[],img:a&&a.url||"",dur:"",live:!1,pct:0,id:"",wide:!0};
  (n.lines||[]).forEach(function(e){var t=((e.lineRenderer||{}).items||[]).map(function(e){return klText((e.lineItemRenderer||{}).text)}).join("").trim();t&&i.lines.push(t)});
  (o.thumbnailOverlays||[]).forEach(function(e){var t=e.thumbnailOverlayTimeStatusRenderer,n=e.thumbnailOverlayResumePlaybackRenderer;t&&(/LIVE$/.test(t.style||"")?i.live=!0:i.dur=klText(t.text)),n&&(i.pct=n.percentDurationWatched||0)});
  var u=t.onSelectCommand.watchEndpoint&&t.onSelectCommand.watchEndpoint.videoId||("TILE_CONTENT_TYPE_VIDEO"===t.contentType?t.contentId:"");
  return u&&/^[\w-]{11}$/.test(u)?i.id=u:i.wide=!1,0===i.img.indexOf("//")&&(i.img="https:"+i.img),i;
}
function klShelves(e){ // [tytul rzedu, karty]
  return(e||[]).map(function(e){
    var t=e.shelfRenderer;if(!t)return null;
    var n=t.content||{},r=(n.horizontalListRenderer||n.gridRenderer||n.expandedShelfContentsRenderer||{}).items||[],o=((t.headerRenderer||{}).shelfHeaderRenderer||{}),a=(o.avatarLockup||{}).avatarLockupRenderer||{},i=klText(a.title)||klText(o.title)||klText(t.title);
    r=r.map(klTile).filter(Boolean);return r.length?{title:i,items:r}:null;
  }).filter(Boolean);
}
function klTrim(e){ // schowana strona glowna YouTube dostaje tylko trzy kafelki, zeby nie rysowala setek
  var t=0;return e.filter(function(e){
    if(!e.shelfRenderer)return!0;if(t++)return!1;
    var n=e.shelfRenderer.content||{};["horizontalListRenderer","gridRenderer"].forEach(function(e){n[e]&&Array.isArray(n[e].items)&&(n[e].items=n[e].items.slice(0,3),n[e].items.forEach(function(e){e.tileRenderer&&delete e.tileRenderer.onFocusCommand}))});return!0;
  });
}
function klData(e){ // wywolywane dla kazdej odpowiedzi YouTube, po usunieciu reklam
  if(!e||"object"!=typeof e)return e;
  try{
    if(Array.isArray(e.items)&&e.items.some(function(e){return e&&e.guideSectionRenderer})){var t=[];e.items.concat(e.footer||[]).forEach(function n(e){e&&"object"==typeof e&&(e.guideEntryRenderer?t.push(e.guideEntryRenderer):Object.keys(e).forEach(function(t){/^(guideSectionRenderer|items|\d+)$/.test(t)&&n(e[t])}))}),klNav(t)}
    var r=(((e.contents||{}).tvBrowseRenderer||{}).content||{}),o=r.tvSurfaceContentRenderer,a=o&&(o.content||{}).sectionListRenderer,l=o&&klId(o.targetId);
    if(o&&!l&&KL.wait)l=KL.want; // dzial bez podpisu: to odpowiedz na nasze klikniecie
    if(l&&a&&Array.isArray(a.contents)&&(l===KL.want||!KL.rows.length)){
      var i=klShelves(a.contents);if(!i.length)return klNative(),e;
      KL.store[l]={rows:i,pages:0,sig:null},KL.learn=!0,KL.seenAt=Date.now(),klOn()&&!KL.full&&(a.contents=klTrim(a.contents)),klUse(l),klSoon();
    }else if((e.contents||{}).tvBrowseRenderer&&KL.wait&&!l)klNative();
    else if(klOn()&&!KL.full&&e.continuationContents){      var u=(e.continuationContents.tvSurfaceContentContinuation||{}).content,d=u&&u.sectionListRenderer||e.continuationContents.sectionListContinuation;
      if(d&&Array.isArray(d.contents)){var c=klShelves(d.contents);c.length&&KL.shown&&(KL.rows=KL.store[KL.cur].rows=KL.rows.concat(c).slice(0,40),d.contents=klTrim(d.contents),++KL.pages>=5&&delete d.continuations,klDraw())}
    }
  }catch(e){Io.warn("Start:",e)}
  return e;
}
function klId(e){var t=/FE\w+$/.exec(e||"");t=t&&t[0];return"FEwhat_to_watch"===t||"default"===e?"FEtopics":t||""}
function klCmdId(e){return klId(((e||{}).browseEndpoint||{}).browseId)}
function klUse(e){ // pokaz podany dzial z tego, co juz znamy
  var t=KL.store[e];if(!t)return!1;
  KL.cur!==e&&KL.cur&&KL.store[KL.cur]&&(KL.store[KL.cur].at=[KL.row,KL.col,KL.from]);
  KL.cur=KL.want=e,KL.rows=t.rows,KL.pages=t.pages||0,KL.sig=t.sig,KL.wait=0,KL.away=0,KL.left=!1,KL.home=!0,KL.zone="cards",KL.row=KL.col=KL.from=0;
  KL.navHome=KL.navI=Math.max(0,KL.nav.map(function(e){return e.id}).indexOf(e)),klDraw();return!0;
}
function klSkip(e){ // te kafelki rysujemy sami, wiec nie sprawdzamy drugi raz rozmiarow miniatur
  if(!klOn()||KL.full||!e)return!1;if(e.continuationContents)return KL.shown;
  var t=(((e.contents||{}).tvBrowseRenderer||{}).content||{}).tvSurfaceContentRenderer;return!!t&&(klId(t.targetId)===KL.want||!!KL.wait);
}
function klNative(){KL.wait=0,KL.home=!1,klShow(!1)}
function klOpen(e){ // dzial z gornego menu: z pamieci od razu, inaczej czekamy chwile na dane
  var t=klId(e.id);KL.want=t,KL.learn=!0,KL.seenAt=Date.now();if(!klUse(t))KL.wait=Date.now(),KL.navHome=KL.navI,klDraw();else KL.store[t].sig=KL.sig=null;
  klRun(e.cmd),klSoon(),setTimeout(klSync,2600);
}
function klNav(e){
  var t=e.map(function(e){var t=e.navigationEndpoint||{},n=(t.browseEndpoint||{}).browseId||"";return{t:klText(e.formattedTitle)||klText(e.title),cmd:t,icon:(e.icon||{}).iconType||"",id:klId(n)}}).filter(function(e){return e.t&&"undefined"!==typeof e.cmd&&Object.keys(e.cmd).length});
  t.length&&(t.push({t:"Zwykły YouTube",id:"",full:!0}),KL.nav=t,KL.navI=KL.navHome=Math.max(0,t.map(function(e){return e.id}).indexOf(KL.cur||"FEtopics")),KL.el&&klNavBuild(),klDraw());
}
function klSig(){var e=/WEB_PAGE_TYPE_(\w+)/.exec(document.body?document.body.className:""),t=location.hash,n=/[?&]c=([^&]+)/.exec(t);return(e?e[1]:"")+"|"+t.replace(/^#/,"").replace(/[?&].*/,"")+(n?"?"+n[1]:"")}
function klImg(e,t){return e.id?"https://i.ytimg.com/vi/"+e.id+"/"+t+".jpg":e.img}
function klBuild(){
  if(KL.el||!document.body)return;
  var e=KL.el=kadrEl("kl");KL.pic=kadrEl("kl-pic",null,e),KL.pic2=kadrEl("kl-pic",null,e),kadrEl("kl-dim",null,e);
  KL.navBox=kadrEl("kl-nav",null,e),KL.navIn=kadrEl("kl-nav-in",null,KL.navBox);
  var t=kadrEl("kl-info",null,e);KL.h=kadrEl("kl-h","",t),KL.meta=kadrEl("kl-meta","",t);
  var n=kadrEl("kl-low",null,e);KL.rt=kadrEl("kl-rt","",n),KL.cards=kadrEl("kl-cards",null,n),KL.next=kadrEl("kl-next","",n);
  KL.els=[0,1,2,3,4,5].map(function(e){
    var t=kadrEl("kl-card",null,KL.cards);t.box=kadrEl("kl-box",null,t),t.im=document.createElement("img"),t.im.decoding="async",t.box.appendChild(t.im),t.im.onload=function(){t.im.naturalWidth>120||!t.it||!t.it.id?t.im.style.opacity=1:t.im.onerror()},t.im.onerror=function(){ // starsze filmy nie maja duzej miniatury
      var e=t.it&&t.it.id?klImg(t.it,"hqdefault"):"";t.im.style.opacity=0,e&&t.im.src!==e&&(t.im.src=e)};
    t.tag=kadrEl("kl-tag","",t.box),t.bar=kadrEl("kl-bar",null,t.box),t.fill=kadrEl("kl-fill",null,t.bar),t.b=kadrEl("kl-t","",t),t.s=kadrEl("kl-s","",t);
    t.addEventListener("click",function(){KL.zone="cards",KL.col=KL.from+e,klDraw(),klPlay()}),t.addEventListener("contextmenu",function(t){t.preventDefault(),KL.zone="cards",KL.col=KL.from+e,klDraw(),klMore()});return t;
  });
  KL.ask=kadrEl("kl-ask",null,e);var r=kadrEl("kl-ask-in",null,KL.ask);kadrEl("kl-ask-h","Zamknąć YouTube?",r);KL.askB=["Zostań","Zamknij"].map(function(e,t){var n=kadrEl("kl-btn",e,r);return n.addEventListener("click",function(){KL.askI=t,klKey({keyCode:13})}),n});
  e.addEventListener("wheel",function(e){KL.wheel&&Date.now()-KL.wheel<220||(KL.wheel=Date.now(),klMove(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX>0?39:37:e.deltaY>0?40:38))});
  ["click","mousedown","mouseup","pointerdown","pointerup"].forEach(function(t){e.addEventListener(t,function(e){e.stopPropagation()})});
  document.body.appendChild(e),klNavBuild();
}
function klNavBuild(){KL.navIn&&(KL.navIn.textContent="",KL.navEls=KL.nav.map(function(e,t){var n=kadrEl("kl-tab",e.t,KL.navIn);return n.addEventListener("click",function(){KL.zone="nav",KL.navI=t,klDraw(),klGo()}),n}))}
function klDraw(){
  if(!KL.el||!KL.rows.length)return;
  KL.row=Math.min(KL.row,KL.rows.length);var e=KL.row===KL.rows.length,t=e?{title:"Cała strona",items:[{title:"Pokaż zwykły układ YouTube",lines:["Wszystkie rzędy, jak dotąd"],img:"",id:"",all:!0,dur:"",pct:0}]}:KL.rows[KL.row],n=t.items;
  KL.col=Math.max(0,Math.min(KL.col,n.length-1)),KL.from=Math.max(0,Math.min(KL.from||0,KL.col)),KL.col>KL.from+3&&(KL.from=KL.col-3),KL.from=Math.min(KL.from,Math.max(0,n.length-4));
  KL.rt.textContent=t.title,KL.next.textContent=e?"":(KL.rows[KL.row+1]||{title:"Cała strona"}).title;
  KL.els.forEach(function(e,t){
    var r=n[KL.from+t];e.className="kl-card"+("cards"===KL.zone&&KL.from+t===KL.col?" kl-f":""),e.style.visibility=r?"visible":"hidden";if(e.it===r)return;e.it=r;if(!r)return;
    var o=r.id?klImg(r,window.__N1TR0_CFG__?"hqdefault":"hq720"):r.img;e.im.style.opacity=0,o?e.im.src=o:e.im.removeAttribute("src"),e.im.className=r.id?"":"kl-fit",e.b.textContent=r.title,e.s.textContent=r.lines[0]||"",e.tag.textContent=r.live?"NA ŻYWO":r.dur,e.tag.className="kl-tag"+(r.live?" kl-live":""),e.tag.style.display=r.live||r.dur?"":"none",e.bar.style.display=r.pct?"":"none",e.fill.style.width=r.pct+"%";
  });
  var r=n[KL.col];KL.h.textContent=r.title,KL.meta.textContent=r.lines.concat(r.live?"Na żywo":r.dur||[]).filter(Boolean).join(" · ");
  (KL.navEls||[]).forEach(function(e,t){e.className="kl-tab"+(t===KL.navHome?" kl-cur":"")+("nav"===KL.zone&&t===KL.navI?" kl-f":"")});
  var o=(KL.navEls||[])[KL.navI];if(o&&KL.shown){var a=KL.navBox.clientWidth,i=KL.navIn.scrollWidth,u=Math.max(0,Math.min(i-a,o.offsetLeft+o.offsetWidth/2-a/2));KL.navIn.style.transform="translate3d("+-Math.round("nav"===KL.zone?u:0)+"px,0,0)"}
  KL.cards.style.opacity=KL.wait?.35:1,KL.navBox.style.display=KL.nav.length?"":"none",KL.ask.style.display="ask"===KL.zone?"block":"none",KL.askB.forEach(function(e,t){e.className="kl-btn"+(t===KL.askI?" kl-f":"")});
  clearTimeout(KL.bgT),KL.shown&&(KL.bgT=setTimeout(function(){klBack(r)},KL.bg?380:0));
}
function klBack(e){ // duze zdjecie zmieniamy dopiero, gdy pilot sie zatrzyma
  if(!e||!e.id||KL.bg===e.id)return;KL.bg=e.id;
  var t=window.__N1TR0_CFG__?["hq720","hqdefault"]:["maxresdefault","hq720","hqdefault"],n=new Image;
  n.onload=function(){if(KL.bg!==e.id)return;if(n.naturalWidth<=120&&t.length)return void r();var o=KL.pic;KL.pic=KL.pic2,KL.pic2=o,KL.pic.style.backgroundImage='url("'+n.src+'")',KL.pic.className="kl-pic kl-in",o.className="kl-pic"},n.onerror=function(){t.length&&KL.bg===e.id&&r()};
  function r(){n.src=klImg(e,t.shift())}r();
}
function klShow(e){
  if(e===KL.shown)return;KL.shown=e,klBuild();if(!KL.el)return void(KL.shown=!1);
  KL.el.style.display=e?"block":"none",document.documentElement.classList.toggle("kadr-start",e),e?klDraw():clearTimeout(KL.bgT);
}
function klPopup(){for(var e=document.querySelectorAll("ytlr-overlay-section-renderer,ytlr-overlay-panel-renderer,ytlr-overlay-two-panel-renderer,ytlr-engagement-panel-section-list-renderer,ytlr-animated-overlay,ytlr-dialog,ytlr-dialog-renderer,ytlr-dialog-layout-renderer,ytlr-modal-dialog-renderer,ytlr-modal-overlay-renderer"),t=0,n=0;n<e.length;n++){var r=e[n].getBoundingClientRect();r.width>40&&r.height>40&&!e[n].closest(".zylon-hidden,[hidden]")&&t++}return t}
function klSync(){ // czy jestesmy na stronie, ktora rysujemy sami
  if(!klOn()||!KL.rows.length||KL.full||!document.body)return klShow(!1);
  var e=klSig();if(/^(WATCH|SEARCH|SHORTS|ACCOUNT_SELECTOR|SETTINGS)/.test(e))return KL.wait=0,KL.away&&(KL.left=!0),klShow(!1);
  if(KL.wait){if(Date.now()-KL.wait<2500)return;return klNative()} // dane nie przyszly: prawdziwy YouTube
  if(KL.learn&&KL.home&&e!==KL.sig){var t=Date.now()-KL.seenAt;if(null===KL.sig&&t<450)return;(null===KL.sig||t<2500)&&(KL.sig=KL.store[KL.cur].sig=e)}
  if(KL.menu)return klShow(!1);
  if(e!==KL.sig){
    for(var n in KL.store)if(n!==KL.cur&&KL.left&&KL.store[n].sig===e){var r=KL.store[n].at;return klUse(n),r&&(KL.row=r[0],KL.col=r[1],KL.from=r[2]),klShow(!0),void klDraw()}
    return KL.left=!0,klShow(!1);
  }
  if(KL.left)KL.left=!1,KL.home=!0,KL.away=0;
  if(!KL.home||KL.away&&Date.now()-KL.away<8e3)return klShow(!1);
  var o=klPopup();if(KL.base<0)KL.base=o;if(o>KL.base)return klShow(!1); // okno YouTube ma pierwszenstwo
  KL.base=o,KL.away=0,klShow(!0);
}
function klSoon(){[30,250,700,1300].forEach(function(e){setTimeout(klSync,e)})}
function klLeave(e,t){KL.away=Date.now(),KL.left=!1,KL.learn=!1,t&&(KL.home=!1),klShow(!1),klRun(e),klSoon()}
function klPlay(){
  var e=KL.rows[KL.row];if(!e)return klFull();
  var t=e.items[KL.col];t&&klLeave(t.cmd,!t.cmd.watchEndpoint);
}
function klFull(){KL.full=2,klShow(!1),klRun((KL.nav.filter(function(e){return e.id===KL.cur})[0]||{}).cmd||{browseEndpoint:{browseId:"FEtopics"}})} // zwykly uklad az do nastepnego wejscia na strone
function klMore(){var e=KL.rows[KL.row],t=e&&e.items[KL.col];t&&t.more&&(KL.menu=!0,klShow(!1),klRun(t.more))} // prawdziwe menu filmu: na pozniej, nie interesuje mnie, kanal...
function klGo(){var e=KL.nav[KL.navI];e&&(e.full?klFull():e.id===KL.cur?(KL.zone="cards",klDraw()):e.id?klOpen(e):klLeave(e.cmd,!0))}
function klMove(e){
  var t=KL.rows[KL.row],n=t?t.items.length:1;
  if("nav"===KL.zone)37===e&&KL.navI>0?KL.navI--:39===e&&KL.navI<KL.nav.length-1?KL.navI++:40===e&&(KL.zone="cards",KL.navI=KL.navHome);
  else if(37===e)KL.col>0&&KL.col--;else if(39===e)KL.col<n-1&&KL.col++;
  else if(40===e)KL.row<KL.rows.length&&(KL.row++,KL.col=KL.from=0);else if(38===e)KL.row>0?(KL.row--,KL.col=KL.from=0):KL.nav.length&&(KL.zone="nav",KL.navI=KL.navHome);
  klDraw();
}
function klKey(e){
  var t=e.keyCode,n=27===t||8===t||461===t||10009===t||166===t;
  if(KL.menu&&n)return setTimeout(function(){klPopup()>Math.max(0,KL.base)||(KL.menu=!1,klSync())},700),!1;
  if(!KL.shown||Wl())return!1;
  if("ask"===KL.zone)return 37===t?KL.askI=0:39===t?KL.askI=1:n?KL.zone="cards":13===t&&(KL.zone="cards",KL.askI&&window.close()),klDraw(),!0;
  if(n){if("nav"===KL.zone&&KL.cur!=="FEtopics"&&KL.nav[0]){var r=KL.nav.filter(function(e){return"FEtopics"===e.id})[0];return KL.zone="cards",klOpen(r||{id:"FEtopics",cmd:{browseEndpoint:{browseId:"FEtopics"}}}),!0}return KL.row||KL.col?(KL.row=KL.col=KL.from=0,KL.zone="cards"):KL.cur!=="FEtopics"&&"cards"===KL.zone?(KL.zone="nav",KL.navI=KL.navHome):(KL.zone="ask",KL.askI=0),klDraw(),!0}
  if(t>=37&&t<=40)return klMove(t),!0;
  if(13===t){ // krotko = wlacz, przytrzymanie = menu filmu
    if("nav"===KL.zone)return e.repeat||klGo(),!0;
    if(!KL.hold)KL.hold={t:setTimeout(function(){KL.hold={done:!0},klMore()},650)};return!0;
  }
  return!1;
}
function klUp(e){13===e.keyCode&&KL.hold&&(KL.hold.done||(clearTimeout(KL.hold.t),"cards"===KL.zone&&KL.shown&&klPlay()),KL.hold=null)}
