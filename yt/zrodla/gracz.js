/* Wlasne sterowanie filmem (opcja "Nowy odtwarzacz"). Film odtwarza YouTube; tu jest tylko pasek, przyciski i lista nastepnych. */
var KG={el:null,on:!1,z:"btn",b:0,c:0,from:0,list:null,li:0,next:null,base:99,vid:"",eat:{},rep:0,to:null};
function kgPl(){return document.querySelector(".html5-video-player")}
function kgCall(e,t){var n=kgPl();try{return n&&"function"===typeof n[e]?n[e].apply(n,t||[]):null}catch(e){return null}}
function kgV(){for(var e=document.querySelectorAll(".html5-video-player video"),t=0;t<e.length;t++)if(e[t].readyState>0)return e[t];return null}
function kgHere(){return klOn()&&!!nt("kadrPlayer")&&(/^WATCH/.test(klSig())||KG.test)}
function kgOk(){ // film naprawde jest wczytany i nie zaslania go zadne okno YouTube
  if(!kgHere()||kU.on)return!1;var e=kgCall("getPlayerState");if(1!==e&&2!==e&&3!==e||!kgV())return KG.on&&Date.now()<(KG.gr||0);
  var t=(kgCall("getVideoData")||{}).video_id||"";t!==KG.vid&&(KG.vid=t,KG.base=99,KG.list=null,KG.to=null,KG.c=KG.from=0,kgHide());
  var n=klPopup();KG.base=Math.min(KG.base,n);return n<=KG.base;
}
function kgNext(e){ // dane o filmie, ktore YouTube i tak pobiera
  var t=((e.contents||{}).singleColumnWatchNextResults||{}),n=((e.currentVideoEndpoint||{}).watchEndpoint||{}).videoId;if(!n)return;
  var r={id:n,title:"",meta:"",btns:[],rows:[],chap:[]};
  ((((t.results||{}).results||{}).contents)||[]).forEach(function(e){((e.itemSectionRenderer||{}).contents||[]).forEach(function(e){
    var t=e.videoMetadataRenderer;if(!t)return;var n=(t.owner||{}).videoOwnerRenderer||{},o=((t.viewCount||{}).videoViewCountRenderer||{});r.title=klText(t.title),r.meta=[klText(n.title),klText(o.shortViewCount)||klText(o.viewCount),klText(t.publishedTimeText)||klText(t.dateText)].filter(Boolean).join(" · "),r.chan=n.navigationEndpoint})});
  var o=((e.transportControls||{}).transportControlsRenderer)||{};r.nx=((o.skipNextButton||{}).buttonRenderer||{}).command;
  (o.engagementActions||[]).concat(o.promotedActions||[]).forEach(function(e){
    var t=e.button||{},n=t.likeButtonRenderer,o=t.buttonRenderer;
    if(n){var a=(n.target||{}).videoId,i=function(e){return{likeEndpoint:{status:e,target:{videoId:a}}}},u=n.likeStatus;
      r.btns.push({k:"like",t:"Lubię to"+(klText(n.likeCountText)?"  "+klText(n.likeCountText):""),on:"LIKE"===u,cmd:n.likeCommand||i("LIKE"),cmd2:i("INDIFFERENT")},{k:"dis",t:"Nie lubię",on:"DISLIKE"===u,cmd:n.dislikeNavigationEndpoint||n.dislikeCommand||i("DISLIKE"),cmd2:i("INDIFFERENT")})}
    else if(t.subscribeButtonRenderer){var c=kpButton(t);c&&r.btns.push(c)}
    else if(o&&o.command)r.btns.push({t:klText(o.text),cmd:o.command,win:!0})});
  r.chan&&r.btns.push({t:"Kanał",cmd:r.chan});
  var a=[];klShelves(((t.pivot||{}).sectionListRenderer||{}).contents).forEach(function(e){a=a.concat(e.items)}),a.length&&(r.rows=[{title:"Następne",items:a.slice(0,60)}]);
  try{(((e.playerOverlays.playerOverlayRenderer.decoratedPlayerBarRenderer.decoratedPlayerBarRenderer.playerBar||{}).multiMarkersPlayerBarRenderer||{}).markersMap||[]).forEach(function(e){((e.value||{}).chapters||[]).forEach(function(e){var t=e.chapterRenderer;t&&r.chap.push([(+t.timeRangeStartMillis||0)/1e3,klText(t.title)])})})}catch(e){}
  KG.next=r;
}
function kgInfo(){var e=KG.next;return e&&(e.id===KG.vid||KG.test)?e:{title:(kgCall("getVideoData")||{}).title||"",meta:(kgCall("getVideoData")||{}).author||"",btns:[],rows:[],chap:[]}}
function kgBtns(){
  var e=kgInfo(),t=kgV(),n=[{t:t&&t.paused?"Odtwórz":"Pauza",f:kgPause}];
  e.nx&&n.push({t:"Następny",cmd:e.nx,go:!0});
  n.push({t:"Napisy",f:function(){kgList("cc")}},{t:"Jakość",f:function(){kgList("q")}},{t:t&&1!==t.playbackRate?"Szybkość "+t.playbackRate+"×":"Szybkość",f:function(){kgList("r")}});
  return n.concat(e.btns);
}
function kgPause(){var e=kgV();e&&(e.paused?kgCall("playVideo"):kgCall("pauseVideo"));setTimeout(kgDraw,120)}
/* Limit jakosci automatycznej: obraz wiekszy niz ekran tylko grzeje procesor. Reczny wybor ma pierwszenstwo. */
function kgMax(){var e=nt("kadrMax");if("ekran"!==e)return"none"===e&&klKod.avc?"hd1080":e;var t=Math.min(screen.width,screen.height)*(window.devicePixelRatio||1);return t<=800?"hd720":t<=1200||klKod.avc?"hd1080":t<=1500?"hd1440":"none"}
function kgLimit(){
  if(!/^(WATCH|SHORTS)/.test(klSig()))return;var e=kgCall("getPlayerState");if(1!==e&&2!==e&&3!==e)return;
  var t=(kgCall("getVideoData")||{}).video_id,n=nt("forceHighResVideo")?"none":kgMax();if(!t||KG.lk===t+n)return;
  var r=kgCall("getPreferredQuality"),o=KG.cap&&KG.cap.v===t&&KG.cap.q===r;KG.lk=t+n;if("auto"!==r&&!o)return; // ktos juz wybral jakosc
  "none"===n?(KG.cap=null,o&&kgCall("setPlaybackQualityRange",["auto","auto"])):(KG.cap={v:t,q:n},kgCall("setPlaybackQualityRange",["tiny",n]));
}
function kgQ(e){
  var t=kgV(),n=(kgCall("getVideoData")||{}).video_id,r=/^(highres|hd2880|hd2160|hd1440)$/.test(e),o=klKod.duze[n];KG.gr=Date.now()+6e3;
  if(klKod.avc&&o&&r!==(KG.moc===n)){ // inny format: ten sam film od tej samej chwili, z danych, ktore juz sa
    var a;try{a=JSON.parse(JSON.stringify(kgCall("getPlayerResponse"))),a.streamingData.adaptiveFormats=a.streamingData.adaptiveFormats.filter(function(e){return!(parseInt(e.qualityLabel,10)>1080)}).concat(r?o:[])}catch(e){return}
    KG.moc=r?n:"",KG.gr+=6e3,kgCall("loadVideoByPlayerVars",[{videoId:n,video_id:n,raw_player_response:a,start:Math.floor(t&&t.currentTime||0)}])}
  KG.cap=null,kgCall("setPlaybackQualityRange",[e,e]),"auto"===e&&(KG.lk="",setTimeout(kgLimit,300));
} // przy zmianie jakosci film wczytuje sie na nowo, pasek ma zostac
function kgQs(){ // jakosci z danych filmu; lista z odtwarzacza bywa ucieta do 480p
  var e=["highres","hd2880","hd2160","hd1440","hd1080","hd720","large","medium","small","tiny"],t={},n=((kgCall("getPlayerResponse")||{}).streamingData||{}).adaptiveFormats||[];klKod.avc&&(n=n.concat(klKod.duze[(kgCall("getVideoData")||{}).video_id]||[]));
  function r(e,n){e&&"auto"!==e&&!/premium/i.test(n||"")&&(!t[e]||parseInt((n||"").split("p")[1],10)>(parseInt(t[e].split("p")[1],10)||0))&&(t[e]=n||e)}
  n.forEach(function(e){e.qualityLabel&&r(e.quality,e.qualityLabel)}),(kgCall("getAvailableQualityData")||[]).forEach(function(e){t[e.quality]||r(e.quality,e.qualityLabel)});
  return e.filter(function(e){return t[e]}).map(function(e){return{q:e,t:t[e]}});
}
function kgList(e){
  var t=[],n=kgV(),r=0;
  if("r"===e)[.5,.75,1,1.25,1.5,1.75,2].forEach(function(e,o){t.push({t:1===e?"Normalna":e+"×",on:n&&n.playbackRate===e,f:function(){n&&(n.playbackRate=e)}}),n&&n.playbackRate===e&&(r=o)});
  else if("q"===e){var o=KG.cap&&KG.cap.v===KG.vid?"auto":kgCall("getPreferredQuality")||"auto",c=kgQs(),l=kgCall("getPlaybackQuality"),f=c.filter(function(e){return e.q===l})[0];t.push({t:"Automatyczna"+("auto"===o&&f?" ("+f.t+")":""),on:"auto"===o,f:function(){kgQ("auto")}}),
    c.forEach(function(e){e.q===o&&(r=t.length),t.push({t:e.t,on:e.q===o,f:function(){kgQ(e.q)}})})}
  else{kgCall("loadModule",["captions"]);var a=kgCall("getOption",["captions","tracklist",{includeAsr:!0}])||[],i=kgCall("getOption",["captions","track"])||{},u=kgCall("isSubtitlesOn");
    t.push({t:a.length?"Wyłączone":"Ten film nie ma napisów",on:!u,f:function(){kgCall("setOption",["captions","track",{}])}}),a.forEach(function(e){var n=u&&i.languageCode===e.languageCode&&(i.kind||"")===(e.kind||"");n&&(r=t.length),t.push({t:e.displayName||e.languageName||e.languageCode,on:n,f:function(){kgCall("setOption",["captions","track",e])}})})}
  KG.list=t,KG.li=r,KG.lt={r:"Szybkość",q:"Jakość",cc:"Napisy"}[e],kgDraw();
}
/* ---- wyglad ---- */
function kgBuild(){
  if(KG.el||!document.body)return;var e=KG.el=kadrEl("kg",null,document.body);kadrEl("kg-sh",null,e);
  var t=kadrEl("kg-in",null,e);KG.ti=kadrEl("kg-ti","",t),KG.me=kadrEl("kg-me","",t);
  var n=KG.bar=kadrEl("kg-bar",null,t);KG.ld=kadrEl("kg-ld",null,n),KG.seg=kadrEl("kg-seg",null,n),KG.fi=kadrEl("kg-fi",null,n),KG.dot=kadrEl("kg-dot",null,n);
  var r=kadrEl("kg-tm",null,t);KG.t1=kadrEl("kg-t1","",r),KG.t2=kadrEl("kg-t2","",r);
  KG.bx=kadrEl("kg-bx",null,t),KG.bi=kadrEl("kp-lin-in",null,KG.bx),KG.rt=kadrEl("kg-rt","",t),KG.rel=kadrEl("kg-rel",null,t);
  KG.cards=[0,1,2,3,4].map(function(e){return klCardNew(KG.rel,e,function(e,t){KG.z="rel",KG.c=KG.from+e,kgPress()})});
  KG.pop=kadrEl("kg-pop",null,e),KG.pt=kadrEl("km-ti","",KG.pop),KG.pl=kadrEl("kg-pl",null,KG.pop);
  n.addEventListener("click",function(e){var t=n.getBoundingClientRect(),r=kgState();kgSeek(r.a+(r.b-r.a)*Math.max(0,Math.min(1,(e.clientX-t.left)/t.width)),!0)});
  ["click","mousedown","mouseup","pointerdown","pointerup"].forEach(function(t){e.addEventListener(t,function(e){e.stopPropagation()})});
  e.addEventListener("click",function(t){t.target!==e&&t.target!==e.firstChild||(KG.list?(KG.list=null,kgDraw()):kgPause(),kgWake())}); // klik w sam obraz = pauza
  klFit();
  document.addEventListener("mousemove",function(e){var t=e.screenX+","+e.screenY;if(KG.ms&&KG.ms!==t&&!KG.on&&kgOk())kgShow("btn");KG.ms=t,KG.on&&kgWake()},!0);
}
function kgTime(e){e=Math.max(0,Math.round(e||0));var t=Math.floor(e/3600),n=Math.floor(e/60)%60,r=e%60;return(t?t+":"+(n<10?"0":""):"")+n+":"+(r<10?"0":"")+r}
function kgState(){var e=kgCall("getProgressState")||{},t=kgV(),n=e.seekableStart||0,r=e.seekableEnd||e.duration||t&&isFinite(t.duration)&&t.duration||0;return{c:null!==KG.to?KG.to:"number"===typeof e.current?e.current:t?t.currentTime:0,a:n,b:r,l:e.loaded||0,live:!!(kgCall("getVideoData")||{}).isLive,head:!!e.isAtLiveHead}}
function kgProg(){ // tylko pasek czasu
  var e=kgState(),t=Math.max(.001,e.b-e.a),n=Math.max(0,Math.min(1,(e.c-e.a)/t));KG.fi.style.transform="scaleX("+n.toFixed(4)+")",KG.dot.style.left=(100*n).toFixed(2)+"%",KG.ld.style.transform="scaleX("+Math.max(0,Math.min(1,(e.l-e.a)/t)).toFixed(4)+")";
  var r="";kgInfo().chap.forEach(function(t){t[0]<=e.c+.5&&(r=t[1])});
  var o=e.live?e.head?"Na żywo":"−"+kgTime(e.b-e.c):kgTime(e.c)+(r?"  ·  "+r:""),a=e.live?"NA ŻYWO":kgTime(e.b);KG.t1.textContent!==o&&(KG.t1.textContent=o),KG.t2.textContent!==a&&(KG.t2.textContent=a);
}
function kgMarks(){ // rozdzialy i wstawki na pasku
  var e=kgInfo(),t=kgState(),n=t.b-t.a,r=(window.sponsorblock||{}).segments||[],o=KG.vid+"|"+Math.round(n)+"|"+e.chap.length+"|"+r.length;if(KG.mk===o)return;KG.mk=o,KG.seg.textContent="";if(!(n>0)||t.live)return;
  e.chap.forEach(function(e){if(e[0]>1){var t=kadrEl("kg-ch",null,KG.seg);t.style.left=100*e[0]/n+"%"}});
  r.forEach(function(e){var t=e.segment;if(!t||!(t[1]>t[0]))return;var r=kadrEl("kg-sb",null,KG.seg);r.style.left=100*t[0]/n+"%",r.style.width=100*(t[1]-t[0])/n+"%"});
}
function kgDraw(){
  if(!KG.on)return;var e=kgInfo(),t=kgBtns();KG.ti.textContent=e.title,KG.me.textContent=e.meta;
  KG.b=Math.max(0,Math.min(KG.b,t.length-1));var n=t.map(function(e){return e.t}).join("|");
  if(KG.bn!==n+t.length)KG.bn=n+t.length,KG.bi.l=null,KG.bl=t;
  kpChips(KG.bi,KG.bl,"btn"===KG.z?KG.b:-1,-1,function(e){KG.z="btn",KG.b=e,kgPress()}),KG.bl.forEach(function(e,n){t[n]&&(e.on=t[n].on)});
  KG.bar.className="kg-bar"+("bar"===KG.z?" kg-f":""),kgProg(),kgMarks();
  var r=e.rows[0],o="rel"===KG.z&&r;KG.el.className="kg kg-on"+(o?" kg-r":"")+(r?" kg-has":"");KG.rt.textContent=r?r.title||"Następne":"";
  if(r){var a=r.items;KG.c=Math.max(0,Math.min(KG.c,a.length-1)),KG.c<KG.from?KG.from=KG.c:KG.c>KG.from+3&&(KG.from=KG.c-3);KG.cards.forEach(function(e,t){klCard(e,a[KG.from+t],o&&KG.from+t===KG.c)})}
  KG.pop.style.display=KG.list?"block":"none";
  if(KG.list){KG.pt.textContent=KG.lt,KG.pl.textContent="";var i=Math.max(0,Math.min(KG.li-3,KG.list.length-7));KG.list.slice(i,i+7).forEach(function(e,t){var n=kadrEl("km-b"+(i+t===KG.li?" kl-f":""),e.t+(e.on?"   ✓":""),KG.pl);n.addEventListener("click",function(){KG.li=i+t,kgPress()})})}
}
function kgWake(){clearTimeout(KG.t),KG.t=setTimeout(function(){var e=kgV();KG.list||e&&e.paused||"rel"===KG.z?kgWake():kgHide()},4500)}
function kgShow(e){kgBuild();if(!KG.el)return;KG.on||(KG.z=e,KG.b=0,KG.on=!0),kgDraw(),kgWake()}
function kgHide(){if(!KG.on)return;KG.on=!1,KG.list=null,clearTimeout(KG.t),KG.el.className="kg"}
function kgCls(e){KG.cl!==e&&(KG.cl=e,document.documentElement.classList.toggle("kadr-gr",e))}
function kgTick(){ // co 400 ms, tylko na stronie filmu
  if(!kgHere())return KG.on&&kgHide(),KG.cl&&kgCls(!1);
  var e=kgOk();kgCls(e);if(!e)return kgHide();KG.on&&(kgProg(),kgMarks());
}
/* ---- pilot ---- */
function kgSeek(e,t){ // skoki sie sumuja, a film przeskakuje raz, gdy palec odpusci
  var n=kgState();KG.to=Math.max(n.a,Math.min(n.b-.5,e)),kgProg(),clearTimeout(KG.st),KG.st=setTimeout(function(){var e=KG.to;KG.to=null,null!==e&&kgCall("seekTo",[e,!0])},t?0:320);
}
function kgStep(e,t){KG.rep=t?KG.rep+1:0;kgSeek(kgState().c+e*(KG.rep>24?60:KG.rep>8?30:10))}
function kgPress(){
  kgWake();if(KG.list){var e=KG.list[KG.li];return e&&e.f(),KG.list=null,setTimeout(kgDraw,150),void kgDraw()}
  if("bar"===KG.z)return kgPause();
  if("rel"===KG.z){var t=kgInfo().rows[0],n=t&&t.items[KG.c];return void(n&&(kgHide(),klRun(n.cmd)))}
  var r=kgBtns()[KG.b];if(!r)return;if(r.f)return r.f();
  if("on"in r){var o=kgInfo().btns,a=o.filter(function(e){return e.t===r.t})[0]||r;klRun(a.on&&a.cmd2||a.cmd);if(kpAuth()){a.on=!a.on;"like"!==a.k&&"dis"!==a.k||!a.on||o.forEach(function(e){e!==a&&("like"===e.k||"dis"===e.k)&&(e.on=!1)})}return kgDraw()}
  kgHide(),klRun(r.cmd);
}
function kgKey(e){
  var t=e.keyCode,n=27===t||8===t||461===t||10009===t||166===t;if(!n&&13!==t&&32!==t&&(t<37||t>40)||e.ctrlKey||e.altKey||e.metaKey||Wl()||KL.shown)return!1;
  if(!kgOk())return kgHide(),!1;
  if(n){if(!KG.on)return!1;return e.repeat||(KG.list?(KG.list=null,kgDraw()):kgHide()),!0}
  if(32===t)return e.repeat||(kgPause(),kgShow("btn")),!0;
  if(!KG.on){if(13===t)e.repeat||kgPause(),kgShow("btn");else if(37===t||39===t)kgShow("bar"),kgStep(39===t?1:-1,e.repeat);else kgShow("btn");return!0}
  kgWake();
  if(KG.list){38===t?KG.li>0&&KG.li--:40===t?KG.li<KG.list.length-1&&KG.li++:13===t?e.repeat||kgPress():37===t&&(KG.list=null);kgDraw();return!0}
  if(13===t)return e.repeat||kgPress(),!0;
  if("bar"===KG.z){if(37===t||39===t)return kgStep(39===t?1:-1,e.repeat),!0;40===t?KG.z="btn":kgHide()}
  else if("btn"===KG.z)37===t?KG.b>0&&KG.b--:39===t?KG.b++:38===t?KG.z="bar":kgInfo().rows.length&&(KG.z="rel");
  else{var r=kgInfo().rows[0].items.length;37===t?KG.c>0&&KG.c--:39===t?KG.c<r-1&&KG.c++:38===t&&(KG.z="btn")}
  return kgDraw(),!0;
}
