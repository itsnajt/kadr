/* Wlasny ekran szukania: klawiatura, podpowiedzi i wyniki na zywo. Podpowiedzi i wyniki daje YouTube. */
var KF={q:"",zone:"keys",r:0,c:0,s:0,sug:[],num:!1,open:!1,seq:0,sseq:0,busy:!1,none:!1,done:""};
var KF_ABC=["abcdefghi","jklmnopqr","stuvwxyz-","ąćęłńóśźż"],KF_NUM=["123456789","0.,:;!?'\"","@#&%+=/*_","()[]€$~°^"];
var KF_FN=[["space","Spacja"],["del","Usuń"],["clear","Wyczyść"],["num","123"],["go","Szukaj"]];
function kfOn(){return"SEARCH"===KL.cur&&KF.open}
function kfTyping(){return KL.shown&&"SEARCH"===KL.cur&&("nav"!==KL.zone)&&KF.open}
function kfBuild(){
  if(KF.el||!KL.el)return;var e=KF.el=kadrEl("kf",null,KL.el),t=kadrEl("kf-field",null,e);kadrEl("kf-lupa",null,t),KF.tx=kadrEl("kf-tx","",t);
  var n=kadrEl("kf-keys",null,e);KF.keys=[0,1,2,3].map(function(e){var t=kadrEl("kf-row",null,n);return[0,1,2,3,4,5,6,7,8].map(function(n){var r=kadrEl("kf-k","",t);return r.addEventListener("click",function(){KL.zone="cards",KF.zone="keys",KF.r=e,KF.c=n,kfOk()}),r})});
  var r=kadrEl("kf-row kf-fn",null,n);KF.fn=KF_FN.map(function(e,t){var n=kadrEl("kf-k kf-w kf-"+e[0],e[1],r);return n.addEventListener("click",function(){KL.zone="cards",KF.zone="keys",KF.r=4,KF.c=t,kfOk()}),n});
  var o=kadrEl("kf-sug",null,e);KF.sh=kadrEl("kf-sh","",o),KF.se=[0,1,2,3,4,5,6].map(function(e){var t=kadrEl("kf-s",null,o);t.i=kadrEl("kf-i",null,t),t.t=kadrEl("kf-st","",t),t.addEventListener("click",function(){KL.zone="cards",KF.zone="sug",KF.s=e,kfOk()});return t});
  KF.info=kadrEl("kf-info","",KL.el);
}
function kfOpen(e){ // e = gotowe haslo (np. z polecenia YouTube)
  klBuild();if(!KL.el)return!1;kfBuild();
  if("string"===typeof e&&e!==KF.q)KF.q=e;else if("SEARCH"!==KL.cur)KF.q="";
  var t=KL.store.SEARCH||(KL.store.SEARCH={rows:[],next:""});t.sig=klSig(),klUse("SEARCH"),KL.learn=!1,KL.menu=!1,KF.open=!0,KF.at=Date.now(),KF.phys=!1,KF.num=!1,KF.zone="keys",KF.r=1,KF.c=0,kfText(!0),klShow(!0),klDraw();return!0;
}
function kfLeave(){KF.open=!1}
function kfText(e){ // haslo sie zmienilo
  KF.none=!1,KF.done="",clearTimeout(KF.t1),clearTimeout(KF.t2);
  KF.t1=setTimeout(kfSuggest,e?0:160),KF.t2=setTimeout(function(){kfSearch(!1)},e?0:KF.q.length<3?800:480),kfDraw();
}
function kfHead(e){return((KL.req||{h:[]}).h.filter(function(t){return t[0].toLowerCase()===e})[0]||[])[1]}
function kfPast(){try{return(JSON.parse(localStorage.getItem("kadr-szukane"))||[]).map(function(e){return[String(e),35]})}catch(e){return[]}} // telewizor: Google nie oddaje tam historii, wiec pamietamy ostatnie hasla sami
function kfKeep(e){if(window.__N1TR0_CFG__&&e)try{var t=kfPast().map(function(e){return e[0]}).filter(function(t){return t!==e});t.unshift(e),localStorage.setItem("kadr-szukane",JSON.stringify(t.slice(0,7)))}catch(e){}}
function kfSugSet(e,t){ // e = numer zapytania, t = odpowiedz Google
  if(e!==KF.sseq)return;KF.q||!window.__N1TR0_CFG__||((t||[])[1]||[]).length||(t=["",kfPast()]);KF.sug=((t||[])[1]||[]).filter(function(e){return e&&"string"===typeof e[0]}).map(function(e){return{t:e[0],old:35===e[1]}}).slice(0,7);
  KF.s=0,"sug"!==KF.zone||KF.sug.length||(KF.zone="keys"),kfDraw();
}
function kfSuggest(){
  var e=++KF.sseq,t=KF.q;if(!KL.req)return;
  try{
    var n=JSON.parse(KL.req.b).context.client||{},r="q="+encodeURIComponent(t)+"&ds=yt&oe=utf-8&hl="+encodeURIComponent(n.hl||"pl")+"&gl="+encodeURIComponent(n.gl||"PL");
    if(window.__N1TR0_CFG__){ // telewizor: strona nie jest na youtube.com, a Google oddaje wtedy podpowiedzi tylko jako skrypt
      var o=document.createElement("script"),a="__kadrPodp"+e,i=function(){clearTimeout(u);try{delete window[a]}catch(e){window[a]=void 0}o.parentNode&&o.parentNode.removeChild(o)},u=setTimeout(function(){window[a]=function(){},o.parentNode&&o.parentNode.removeChild(o)},8e3);
      window[a]=function(t){i(),kfSugSet(e,t)},o.onerror=i,o.async=!0,o.src="https://clients1.google.com/complete/search?client=youtube&"+r+"&callback="+a,document.documentElement.appendChild(o);return;
    }
    var l=new XMLHttpRequest;l.open("GET","/complete/search?nonce="+Date.now()+"&client=youtube-lr&xhr=t&ytvs=1&xssi=t&"+r,!0);
    KL.req.h.forEach(function(e){if(/^(x-goog-visitor-id|authorization|x-goog-authuser|x-goog-pageid)$/i.test(e[0]))try{l.setRequestHeader(e[0],e[1])}catch(e){}});
    l.onload=function(){var t=null;try{t=JSON.parse(l.responseText.replace(/^\)\]\}'\s*/,""))}catch(e){}kfSugSet(e,t)},l.send();
  }catch(e){}
}
function kfSearch(e,t){ // e = zatwierdzone przez uzytkownika (trafia do historii), t = po wynikach zejdz na filmy
  clearTimeout(KF.t2);var n=++KF.seq,r=KF.q.trim();e&&kfKeep(r);
  if(!e&&KF.done===r+"|0"||KF.done===r+"|1")return void(t&&KL.rows.length&&(KF.open=!1,KL.zone="cards",klDraw()));
  KF.busy=!0,kfDraw();
  klPost("search",{query:r,isPrefetch:!e,isZeroPrefixQuery:!r,suggestionSearchParams:{subtypes:[]}},function(o){
    if(n!==KF.seq)return;KF.busy=!1;var a=o&&(o.contents||{}).sectionListRenderer,i=a?klShelves(a.contents):[];
    KF.none=!i.length,KF.err=null===o,KF.done=o?r+(e?"|1":"|0"):"";var u=KL.store.SEARCH;if(!u)return;
    u.rows=i,u.next=klNext(a);if("SEARCH"===KL.cur)KL.rows=i,KL.row=KL.col=KL.from=0,t&&i.length&&kfOn()&&(KF.open=!1,KL.zone="cards"),klDraw();
  });
}
function kfType(e){KF.q.length<80&&(KF.q+=e,kfText())}
function kfDel(){KF.q&&(KF.q=KF.q.slice(0,-1),kfText())}
function kfOk(){
  if("sug"===KF.zone){var e=KF.sug[KF.s];return void(e&&(KF.q=e.t,kfText(),kfSearch(!0,!0)))}
  if(KF.r<4)return kfType((KF.num?KF_NUM:KF_ABC)[KF.r].charAt(KF.c));
  var t=KF_FN[KF.c][0];
  "space"===t?KF.q&&!/ $/.test(KF.q)&&kfType(" "):"del"===t?kfDel():"clear"===t?(KF.q="",kfText()):"num"===t?(KF.num=!KF.num,kfDraw()):KF.q.trim()&&kfSearch(!0,!0);
}
function kfDown(){KL.rows.length&&(KF.open=!1,KL.zone="cards",KL.row=KL.col=KL.from=0)} // z klawiatury na filmy
function kfUp(){KF.open=!0,KL.zone="cards",KL.row=KL.col=KL.from=0,"sug"===KF.zone&&!KF.sug.length&&(KF.zone="keys")}
var KF_X=[[0,1,2,2,3,3,3,4,4],[0,2,4,6,8]]; // przejscie miedzy literami a dolnym rzedem
function kfMove(e){
  if("sug"===KF.zone){
    if(37===e)KF.zone="keys",KF.r=Math.min(KF.s,4),KF.c=KF.r<4?8:4;else if(38===e)KF.s>0?KF.s--:kfNav();else if(40===e)KF.s<KF.sug.length-1?KF.s++:kfDown();
  }else if(37===e)KF.c>0&&KF.c--;
  else if(39===e)KF.c<(KF.r<4?8:4)?KF.c++:KF.sug.length&&(KF.zone="sug",KF.s=Math.min(KF.r,KF.sug.length-1));
  else if(38===e)KF.r>0?(4===KF.r&&(KF.c=KF_X[1][KF.c]),KF.r--):kfNav();
  else if(40===e)KF.r<4?(3===KF.r&&(KF.c=KF_X[0][KF.c]),KF.r++):kfDown();
  klDraw();
}
function kfNav(){KL.nav.length&&(KL.zone="nav",KL.navI=KL.navHome)}
function kfKey(e,t,n){ // e = zdarzenie, t = kod, n = klawisz "wstecz"
  if(n)return e.repeat||(KF.open=!1,klOpen(klHome())),!0;
  if("nav"===KL.zone)return null;
  if(t>=37&&t<=40)return KF.phys=!1,kfMove(t),!0;
  if(13===t&&Date.now()-KF.at<400)return!0; // to samo OK, ktore otworzylo ekran
  if(13===t&&KF.phys&&KF.q.trim())return e.repeat||kfSearch(!0,!0),!0; // pisane na zwyklej klawiaturze: Enter szuka
  if(13===t)return(!e.repeat||"keys"===KF.zone&&4===KF.r&&1===KF.c)&&kfOk(),!0;
  if(e.key&&1===e.key.length&&!e.ctrlKey&&!e.metaKey)return KF.phys=!0," "===e.key?KF.q&&kfType(" "):kfType(e.key.toLowerCase()),!0;
  return!1;
}
function kfDraw(){
  if(!KF.el)return;var e="SEARCH"===KL.cur,t=e&&KF.open;KL.el.className="kl"+(t?" kl-find":"")+(e&&!KL.rows.length?" kl-pusto":"");
  KF.info.textContent=!e||KL.rows.length?"":KF.busy?"Szukam…":KF.none?KF.err?"Brak połączenia. Wybierz „Szukaj”, żeby spróbować jeszcze raz.":"Brak wyników dla: "+KF.q:"";if(!t)return;
  var n="nav"===KL.zone||"ask"===KL.zone?"":KF.zone;
  KF.tx.textContent=KF.q.length>36?"…"+KF.q.slice(-34):KF.q||"Szukaj w YouTube",KF.tx.className="kf-tx"+(KF.q?" kf-jest":"");
  KF.num!==KF.numD&&(KF.numD=KF.num,KF.keys.forEach(function(e,t){e.forEach(function(e,n){e.textContent=(KF.num?KF_NUM:KF_ABC)[t].charAt(n)})}),KF.fn[3].textContent=KF.num?"abc":"123");
  var r="keys"===n?KF.r<4?KF.keys[KF.r][KF.c]:KF.fn[KF.c]:"sug"===n?KF.se[KF.s]:null;
  KF.sh.textContent=KF.sug.length?KF.q?"Podpowiedzi":"Ostatnie i popularne":"";
  KF.se.forEach(function(e,t){var n=KF.sug[t];e.style.display=n?"":"none";if(!n||e.v===n.t+n.old)return;e.v=n.t+n.old,e.t.textContent=n.t,e.i.className="kf-i"+(n.old?" kf-old":"")});
  KF.f!==r&&(KF.f&&KF.f.classList.remove("kl-f"),r&&r.classList.add("kl-f"),KF.f=r);
}
window.addEventListener("keydown",function(e){ // cyfry na tym ekranie pisza, zamiast uruchamiac skroty (0 = Better YouTube)
  if(8===e.keyCode&&"Backspace"===e.key&&!window.__N1TR0_CFG__&&kfTyping()&&!kU.on)return KL.eatAt=Date.now(),e.preventDefault(),e.stopImmediatePropagation(),KF.phys=!0,kfDel(); // na telewizorze ten kod to "wstecz", na komputerze kasuje litere
  var t=e.keyCode>=48&&e.keyCode<=57&&!e.shiftKey?e.keyCode-48:e.keyCode>=96&&e.keyCode<=105?e.keyCode-96:-1;
  t<0||e.ctrlKey||e.altKey||!kfTyping()||kU.on||(KL.eatAt=Date.now(),e.preventDefault(),e.stopImmediatePropagation(),KF.phys=!window.__N1TR0_CFG__,kfType(String(t)));
},!0);
