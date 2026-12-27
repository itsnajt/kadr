// Dziala przed skryptami aplikacji YouTube. Strona nie dostaje dostepu do niczego z komputera.
const { ipcRenderer, webFrame } = require('electron');
const code = ipcRenderer.sendSync('skrypt');
function run() {
  webFrame.executeJavaScript(`(function(){
    window.__YOUTUBE_PLATFORM__='vidaa';
    try{var k='ytaf-configuration';if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({n1troUiMode:'animation',forcePreviews:'force_off',enableTrackingBlock:true,removeBlackBorders:false,upgradeThumbnails:false,shortcut_key_0:'config_menu'}));}catch(e){}
  })();\n` + code + '\n;0').catch((e) => console.error('skrypt', e));
}
if (code) { // skrypt potrzebuje <body>; wchodzimy, gdy tylko sie pojawi
  if (document.body) run();
  else { const m = new MutationObserver(() => { if (document.body) { m.disconnect(); run(); } }); m.observe(document, { childList: true, subtree: true }); }
}
