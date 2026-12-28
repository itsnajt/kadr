#!/usr/bin/env python3
# Wklada start.js, start.css, wyglad.css i czcionke do ../userScript.js miedzy znaczniki. Uruchom po kazdej zmianie.
import re,base64,json,os,subprocess
D=os.path.dirname(os.path.abspath(__file__));R=lambda n:open(os.path.join(D,n),encoding='utf-8').read()
def css(t):
    t=re.sub(r'/\*.*?\*/','',t,flags=re.S);t=re.sub(r'\s+',' ',t);t=re.sub(r'\s*([{};,>])\s*',r'\1',t);t=re.sub(r':\s+',':',t);return t.replace(';}','}').strip()
W=re.sub(r'(^|[},])N ',r'\1html.kadr-nowy ',css(R('wyglad.css')))
assert ' N ' not in W and not re.search(r'[},]N ',W)
f=[base64.b64encode(open(os.path.join(D,n),'rb').read()).decode() for n in('fig-latin.woff2','fig-latin-ext.woff2')]
js=R('start.js')+R('strony.js')+R('ustaw.js')+R('gracz.js')+R('szukaj.js')+'''
var KL_FONT=%s;
function klFont(){ // Figtree (OFL), tylko potrzebne litery; bez pobierania z sieci
  if(KL.font||!window.FontFace||!document.fonts)return;KL.font=!0;
  KL_FONT.forEach(function(e){try{for(var t=atob(e),n=new Uint8Array(t.length),r=0;r<t.length;r++)n[r]=t.charCodeAt(r);var o=new FontFace("KadrF",n.buffer,{weight:"300 900"});document.fonts.add(o),o.load().catch(function(){})}catch(e){}});
}
function klLook(){var e=klOn();document.documentElement.classList.toggle("kadr-nowy",e),e?(klFont(),klBuild()):klShow(!1),klSoon()}
function klPelny(){ // lekkie okno samo przechodzi na pelny ekran, wiec strona tylko daje znak i od razu z niego wychodzi (Esc zostaje "wstecz")
  try{var e=document.documentElement,t=document.fullscreenElement;if(t)return document.exitFullscreen();var n=e.requestFullscreen();n&&n.then&&n.then(function(){window.__KADR_LITE__&&setTimeout(function(){document.fullscreenElement&&document.exitFullscreen()},250)},function(){})}catch(e){}
}
function klStart(){
  klWatch();Cr(%s);Cr(%s);
  window.addEventListener("keydown",function(e){!KL.pass&&!kU.on&&(klKey(e)||kgKey(e)&&(KG.eat[e.keyCode]=!0))&&(KL.eatAt=Date.now(),e.preventDefault(),e.stopImmediatePropagation())},!0);
  window.addEventListener("keypress",function(e){Date.now()-(KL.eatAt||0)<700&&(e.preventDefault(),e.stopImmediatePropagation())},!0);
  window.addEventListener("keyup",function(e){if(!KL.pass&&KG.eat[e.keyCode])return delete KG.eat[e.keyCode],e.preventDefault(),e.stopImmediatePropagation();!KL.pass&&(KL.shown||KL.hold)&&(klUp(e),e.keyCode>=37&&e.keyCode<=40||13===e.keyCode)&&(e.preventDefault(),e.stopImmediatePropagation(),KL.eatAt=0)},!0);
  if(!window.__N1TR0_CFG__)["keydown","keypress","keyup"].forEach(function(t){window.addEventListener(t,function(e){ // litery z klawiatury: YouTube ma na nich ukryte skroty (np. F pokazuje kropke z paska), u nas F = pelny ekran
    var n=e.target||{},r=String(e.key||"");if(e.ctrlKey||e.altKey||e.metaKey||!e.isTrusted||!/^[a-z]$/i.test(r)||/^(INPUT|TEXTAREA)$/.test(n.tagName||"")||n.isContentEditable||KL.shown&&"SEARCH"===KL.cur)return;
    "keydown"===t&&/^f$/i.test(r)&&!e.repeat&&klPelny(),e.preventDefault(),e.stopImmediatePropagation()},!0)});
  setInterval(function(){klOn()&&(KL.rows.length||klOwn()||KP.pend||KL.acc)&&klSync(),kgTick(),kgLimit()},400);
  ["removeGlobalShorts","removeLiveVideos","kadrBezMuzyki","kadrBezFilmow","kadrBezGier","kadrBezPodcastow","kadrBezReszty"].forEach(function(e){ot(e,function(){KL.allNav&&klNav(KL.allNav);var t=kpIs();t&&"opts"===t.kind&&(t.navI=KL.nav.map(function(e){return!!(e.cmd||{}).applicationSettingsEndpoint}).indexOf(!0),KL.navI=t.navI,klDraw());KL.store={}})});
  ot("kadrLook",function(e){klLook(),KL.store={},KL.rows=[],KL.full=!1,KL.nav.length&&klReload()});klLook();
  Fv.getInstance().then(function(e){e.setHook("browseEndpoint",function(e,t,n){ // wejscie na strone z dowolnego miejsca YouTube
    if(kpCan(t)&&Date.now()-KP.skip>1500){if(!/^(WATCH|SHORTS)/.test(klSig())){if(kpOpen(t))return}else KP.pend={cmd:t,at:Date.now()},klSoon()} // z filmu: najpierw YouTube wychodzi z odtwarzacza
    var r=klCmdId(t);if(!r)return e(t,n);
    KL.full&&Date.now()-(KL.fullAt||0)>3e3&&(KL.full=!1,KL.store={},KL.want="",setTimeout(klReload,500)); // YouTube ma te strone w pamieci, wiec prosimy o nowe dane
    if(!KL.full&&klNavHas(r)){var o=KL.want;KL.want=r,KL.learn=!0,KL.seenAt=Date.now(),KL.store[r]?(o!==r||!KL.home)&&(KL.store[r].sig=null,klUse(r)):o!==r&&(KL.home=!1),klSoon()}
    return e(t,n)}),
    e.setHook("applicationSettingsEndpoint",function(e,t,n){return klOn()&&!(t.applicationSettingsEndpoint||{}).itemId&&Date.now()-KP.skip>1500&&!/^(WATCH|SHORTS)/.test(klSig())&&koOpen()?void 0:e(t,n)}),
    e.setHook("searchEndpoint",function(e,t,n){ // szukanie otwarte gdziekolwiek w YouTube: nasz ekran
      return klOn()&&!KL.full&&KL.nav.length&&KL.req&&!/^(WATCH|SHORTS)/.test(klSig())&&kfOpen((t.searchEndpoint||{}).query||void 0)?void 0:e(t,n)})}).catch(function(){});
}
'''%(json.dumps(f),json.dumps(css(R('start.css'))),json.dumps(W))
E=os.path.join(D,'../../../../kadr/node_modules/.bin/esbuild')
p=os.path.join(D,'../userScript.js');s=open(p,encoding='utf-8').read();A,B='/*KADR-START*/','/*KADR-KONIEC*/'
assert s.count(A)==1 and s.count(B)==1
i,j=s.index(A)+len(A),s.index(B);s=s[:i]+'\n'+js+s[j:];open(p,'w',encoding='utf-8').write(s);print('userScript.js',len(s.encode()),'dodatek',len(js.encode()))
