// Lekkie okno na jedna strone: youtube.com/tv ze skryptem Better YouTube (GPL-3.0).
// Obraz rysuje WebView2, czyli Edge wbudowany w Windows, wiec program nie nosi wlasnej przegladarki.
// Zabezpieczenia przegladarki zostaja wlaczone; strona nie ma dostepu do komputera i nie wyjdzie poza youtube.com/tv.
#![windows_subsystem = "windows"]
use std::{cell::RefCell, fs, path::PathBuf};
use webview2_com::{Microsoft::Web::WebView2::Win32::*, *};
type Res = windows::core::Result<()>;
use windows::{
    core::*,
    Win32::{
        Foundation::*, Graphics::Dwm::*, Graphics::Gdi::*, System::Com::Urlmon::URLDownloadToFileW, System::Com::*, System::LibraryLoader::GetModuleHandleW,
        System::Threading::CreateMutexW, UI::HiDpi::*, UI::Input::KeyboardAndMouse::*, UI::Shell::ShellExecuteW, UI::WindowsAndMessaging::*,
    },
};

const START: &str = "https://www.youtube.com/tv#/?env_isLimitedMemory=1&env_enableWebSpeech=1&env_enableVoice=1";
const UA: &str = "Mozilla/5.0 (Linux; NetCast; U) AppleWebKit/537.31 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.31 SmartTV/10.0";
const NEW: &str = "https://itsnajt.github.io/kadr/yt/userScript.js";
const SCRIPT: &str = include_str!("../userScript.js");
const NAME: PCWSTR = w!("YouTube TV lekki");

struct App { hwnd: HWND, ctl: ICoreWebView2Controller, web: ICoreWebView2, full: Option<(WINDOW_STYLE, WINDOWPLACEMENT)>, asleep: bool }
thread_local! { static APP: RefCell<Option<App>> = const { RefCell::new(None) }; }

fn dir() -> PathBuf {
    let d = PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("YouTube TV lekki");
    let _ = fs::create_dir_all(&d);
    d
}
fn wide(s: &str) -> Vec<u16> { s.encode_utf16().chain([0]).collect() }
fn text(p: PWSTR) -> String { unsafe { let s = if p.is_null() { String::new() } else { p.to_string().unwrap_or_default() }; CoTaskMemFree(Some(p.0 as _)); s } }
fn is_tv(u: &str) -> bool {
    u.strip_prefix("https://www.youtube.com/tv").is_some_and(|r| r.is_empty() || r.starts_with(['/', '?', '#']))
}

// ---- skrypt: ostatni pobrany albo ten z programu; nowszy pobiera sie w tle na nastepne uruchomienie, wiec start nie czeka na siec
fn version(t: &str) -> u32 {
    t.split("kadr-wersja:").nth(1).map(|s| s.chars().take_while(|c| c.is_ascii_digit()).collect::<String>()).and_then(|s| s.parse().ok()).unwrap_or(0)
}
fn okay(t: &str) -> bool { t.len() > 100_000 && t.contains("__YOUTUBE_PLATFORM__") && t.contains("kadrSettings") }
fn script() -> String {
    match fs::read_to_string(dir().join("skrypt.js")) { Ok(t) if okay(&t) && version(&t) >= version(SCRIPT) => t, _ => SCRIPT.to_string() }
}
fn refresh(have: u32) {
    let tmp = dir().join("skrypt.tmp");
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let (u, f) = (wide(&format!("{NEW}?t={stamp}")), wide(&tmp.to_string_lossy()));
    if unsafe { URLDownloadToFileW(None, PCWSTR(u.as_ptr()), PCWSTR(f.as_ptr()), 0, None) }.is_ok() {
        if let Ok(t) = fs::read_to_string(&tmp) { if okay(&t) && version(&t) > have { let _ = fs::rename(&tmp, dir().join("skrypt.js")); } }
    }
    let _ = fs::remove_file(&tmp);
}
fn wrap(s: &str) -> String {
    format!("(function(){{if(window.top!==window||location.hostname!=='www.youtube.com'||!/^\\/tv(\\/|$)/.test(location.pathname))return;\n{}\nfunction run(){{\n{}\n}}\nif(document.body)run();else{{var m=new MutationObserver(function(){{if(document.body){{m.disconnect();run()}}}});m.observe(document,{{childList:true,subtree:true}})}}}})();", include_str!("przed.js"), s)
}

fn with<R>(f: impl FnOnce(&mut App) -> R) -> Option<R> { APP.with(|a| a.try_borrow_mut().ok().and_then(|mut a| a.as_mut().map(f))) }

fn full(a: &mut App) { unsafe {
    if let Some((style, place)) = a.full.take() {
        SetWindowLongW(a.hwnd, GWL_STYLE, style.0 as i32);
        let _ = SetWindowPlacement(a.hwnd, &place);
        let _ = SetWindowPos(a.hwnd, None, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED);
    } else {
        let mut place = WINDOWPLACEMENT { length: size_of::<WINDOWPLACEMENT>() as u32, ..Default::default() };
        let mut mi = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
        let style = WINDOW_STYLE(GetWindowLongW(a.hwnd, GWL_STYLE) as u32);
        if GetWindowPlacement(a.hwnd, &mut place).is_err() || !GetMonitorInfoW(MonitorFromWindow(a.hwnd, MONITOR_DEFAULTTONEAREST), &mut mi).as_bool() { return; }
        a.full = Some((style, place));
        SetWindowLongW(a.hwnd, GWL_STYLE, (style & !WS_OVERLAPPEDWINDOW).0 as i32);
        let r = mi.rcMonitor;
        let _ = SetWindowPos(a.hwnd, Some(HWND_TOP), r.left, r.top, r.right - r.left, r.bottom - r.top, SWP_FRAMECHANGED);
    }
} }

// Zminimalizowane i cicho: strona zasypia i oddaje pamiec. Gdy gra muzyka, zostawiamy ja w spokoju.
fn sleep(a: &mut App, down: bool) { unsafe {
    if down {
        let mut loud = BOOL(0);
        if let Ok(w) = a.web.cast::<ICoreWebView2_8>() { let _ = w.IsDocumentPlayingAudio(&mut loud); }
        if loud.as_bool() || a.asleep { return; }
        a.asleep = true;
        let _ = a.ctl.SetIsVisible(false);
        if let Ok(w) = a.web.cast::<ICoreWebView2_19>() { let _ = w.SetMemoryUsageTargetLevel(COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW); }
        if let Ok(w) = a.web.cast::<ICoreWebView2_3>() { let _ = w.TrySuspend(&TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(())))); }
    } else if a.asleep {
        a.asleep = false;
        if let Ok(w) = a.web.cast::<ICoreWebView2_3>() { let _ = w.Resume(); }
        if let Ok(w) = a.web.cast::<ICoreWebView2_19>() { let _ = w.SetMemoryUsageTargetLevel(COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL); }
        let _ = a.ctl.SetIsVisible(true);
        let _ = a.ctl.MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
    }
} }

fn fit(h: HWND) { with(|a| unsafe { let mut r = RECT::default(); let _ = GetClientRect(h, &mut r); if r.bottom > 1 { let full = r; r.bottom -= 1; let _ = a.ctl.SetBounds(r); let _ = a.ctl.SetBounds(full); } }); }
const WM_FULL: u32 = WM_APP + 1; // zadania z obslugi zdarzen WebView2 wykonujemy dopiero po jej zakonczeniu
const WM_RELOAD: u32 = WM_APP + 2;

extern "system" fn wndproc(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT { unsafe {
    match m {
        WM_SIZE => {
            let min = w.0 as u32 == SIZE_MINIMIZED;
            with(|a| { sleep(a, min); if !min { let mut r = RECT::default(); let _ = GetClientRect(h, &mut r); let _ = a.ctl.SetBounds(r); } });
            LRESULT(0)
        }
        WM_MOVE => { with(|a| a.ctl.NotifyParentWindowPositionChanged()); LRESULT(0) }
        WM_SETFOCUS => { with(|a| if !a.asleep { let _ = a.ctl.MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC); }); LRESULT(0) }
        WM_DPICHANGED => { let r = *(l.0 as *const RECT); let _ = SetWindowPos(h, None, r.left, r.top, r.right - r.left, r.bottom - r.top, SWP_NOZORDER | SWP_NOACTIVATE); LRESULT(0) }
        WM_FULL => { // styl okna wysyla WM_SIZE, wiec App wyjmujemy na ten czas
            if let Some(mut a) = APP.with(|a| a.borrow_mut().take()) { full(&mut a); APP.with(|c| *c.borrow_mut() = Some(a)); }
            fit(h); SetTimer(Some(h), 1, 250, None); // drugi raz, gdy okno ma juz ostateczny rozmiar
            LRESULT(0)
        }
        WM_TIMER => { let _ = KillTimer(Some(h), 1); fit(h); LRESULT(0) }
        WM_RELOAD => { let u = wide(START); if let Some(web) = with(|a| a.web.clone()) { let mut s = PWSTR::null(); let _ = web.Source(&mut s); if is_tv(&text(s)) { let _ = web.Reload(); } else { let _ = web.Navigate(PCWSTR(u.as_ptr())); } } LRESULT(0) }
        WM_CLOSE => { if let Some(a) = APP.with(|a| a.borrow_mut().take()) { let _ = a.ctl.Close(); } let _ = DestroyWindow(h); LRESULT(0) }
        WM_DESTROY => { PostQuitMessage(0); LRESULT(0) }
        _ => DefWindowProcW(h, m, w, l),
    }
} }

fn events(h: HWND, web: &ICoreWebView2, ctl: &ICoreWebView2Controller) -> Res { unsafe {
    let mut t = 0i64;
    web.add_NavigationStarting(&NavigationStartingEventHandler::create(Box::new(|_, a| {
        if let Some(a) = a { let mut u = PWSTR::null(); a.Uri(&mut u)?; let u = text(u); if !is_tv(&u) && !u.starts_with("data:text/html") && u != "about:blank" { a.SetCancel(true)?; } }
        Ok(())
    })), &mut t)?;
    web.add_NavigationCompleted(&NavigationCompletedEventHandler::create(Box::new(|s, a| {
        let (Some(s), Some(a)) = (s, a) else { return Ok(()) };
        let (mut ok, mut why) = (BOOL(0), COREWEBVIEW2_WEB_ERROR_STATUS::default());
        a.IsSuccess(&mut ok)?; a.WebErrorStatus(&mut why)?;
        if !ok.as_bool() && why != COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED {
            s.NavigateToString(w!("<meta charset=utf-8><body style='margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0a0d13;color:#eee;font:22px Segoe UI,sans-serif;text-align:center'>Nie mog\u{119} po\u{142}\u{105}czy\u{107} si\u{119} z YouTube.<br>Sprawd\u{17a} internet i naci\u{15b}nij F5."))?;
        }
        Ok(())
    })), &mut t)?;
    web.add_NewWindowRequested(&NewWindowRequestedEventHandler::create(Box::new(|_, a| { if let Some(a) = a { a.SetHandled(true)?; } Ok(()) })), &mut t)?;
    web.add_PermissionRequested(&PermissionRequestedEventHandler::create(Box::new(|_, a| { if let Some(a) = a { a.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)?; } Ok(()) })), &mut t)?;
    web.add_WindowCloseRequested(&WindowCloseRequestedEventHandler::create(Box::new(move |_, _| { let _ = PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0)); Ok(()) })), &mut t)?;
    web.add_ProcessFailed(&ProcessFailedEventHandler::create(Box::new(move |_, a| {
        let mut k = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
        if let Some(a) = a { a.ProcessFailedKind(&mut k)?; }
        if k == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED { let _ = PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0)); }
        else if k == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED { let _ = PostMessageW(Some(h), WM_RELOAD, WPARAM(0), LPARAM(0)); }
        Ok(())
    })), &mut t)?;
    web.add_ContainsFullScreenElementChanged(&ContainsFullScreenElementChangedEventHandler::create(Box::new(move |s, _| { // klawisz F na stronie
        let mut on = BOOL(0);
        if let Some(s) = s { s.ContainsFullScreenElement(&mut on)?; }
        if on.as_bool() { let _ = PostMessageW(Some(h), WM_FULL, WPARAM(0), LPARAM(0)); }
        Ok(())
    })), &mut t)?;
    if let Ok(w) = web.cast::<ICoreWebView2_4>() { w.add_DownloadStarting(&DownloadStartingEventHandler::create(Box::new(|_, a| { if let Some(a) = a { a.SetCancel(true)?; } Ok(()) })), &mut t)?; }
    ctl.add_AcceleratorKeyPressed(&AcceleratorKeyPressedEventHandler::create(Box::new(move |_, a| {
        let Some(a) = a else { return Ok(()) };
        let (mut kind, mut key, mut st) = (COREWEBVIEW2_KEY_EVENT_KIND::default(), 0u32, COREWEBVIEW2_PHYSICAL_KEY_STATUS::default());
        a.KeyEventKind(&mut kind)?; a.VirtualKey(&mut key)?; a.PhysicalKeyStatus(&mut st)?;
        let msg = if key == VK_F11.0 as u32 { WM_FULL } else if key == VK_F5.0 as u32 { WM_RELOAD } else { return Ok(()) };
        a.SetHandled(true)?;
        if kind == COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN && !st.WasKeyDown.as_bool() { let _ = PostMessageW(Some(h), msg, WPARAM(0), LPARAM(0)); }
        Ok(())
    })), &mut t)?;
    Ok(())
} }

fn start(h: HWND, js: String) -> Res { unsafe {
    let opt = CoreWebView2EnvironmentOptions::default();
    opt.set_additional_browser_arguments(format!("--autoplay-policy=no-user-gesture-required --user-agent=\"{UA}\" --renderer-process-limit=1 --mse-video-buffer-size-limit-mb=60 --mse-audio-buffer-size-limit-mb=6 --js-flags=--optimize-for-size,--max-semi-space-size=1 --enable-features=NetworkServiceInProcess2 --disable-features=UserAgentClientHint,msWebOOUI,msPdfOOUI,Translate,OptimizationHints,MediaRouter"));
    opt.set_language("pl".into());
    let (data, opt): (Vec<u16>, ICoreWebView2EnvironmentOptions) = (wide(&dir().to_string_lossy()), opt.into());
    CreateCoreWebView2EnvironmentWithOptions(PCWSTR::null(), PCWSTR(data.as_ptr()), &opt, &CreateCoreWebView2EnvironmentCompletedHandler::create(Box::new(move |e, env| {
        let Some(env) = env else { missing(h, e.err().map(|e| e.code()).unwrap_or(E_FAIL)); return Ok(()) };
        env.CreateCoreWebView2Controller(h, &CreateCoreWebView2ControllerCompletedHandler::create(Box::new(move |e, ctl| {
            if e.is_err() || ctl.is_none() { missing(h, e.err().map(|e| e.code()).unwrap_or(E_FAIL)); return Ok(()); }
            let ctl = ctl.unwrap();
            let web = ctl.CoreWebView2()?;
            let s = web.Settings()?;
            s.SetAreDevToolsEnabled(false)?; s.SetIsStatusBarEnabled(false)?; s.SetAreDefaultContextMenusEnabled(false)?; s.SetIsZoomControlEnabled(false)?; s.SetAreHostObjectsAllowed(false)?; s.SetIsWebMessageEnabled(false)?;
            if let Ok(s) = s.cast::<ICoreWebView2Settings2>() { let u = wide(UA); s.SetUserAgent(PCWSTR(u.as_ptr()))?; }
            if let Ok(s) = s.cast::<ICoreWebView2Settings3>() { s.SetAreBrowserAcceleratorKeysEnabled(false)?; }
            if let Ok(s) = s.cast::<ICoreWebView2Settings4>() { s.SetIsPasswordAutosaveEnabled(false)?; s.SetIsGeneralAutofillEnabled(false)?; }
            if let Ok(s) = s.cast::<ICoreWebView2Settings6>() { s.SetIsSwipeNavigationEnabled(false)?; }
            if let Ok(c) = ctl.cast::<ICoreWebView2Controller2>() { c.SetDefaultBackgroundColor(COREWEBVIEW2_COLOR { A: 255, R: 10, G: 13, B: 19 })?; }
            events(h, &web, &ctl)?;
            let mut r = RECT::default(); let _ = GetClientRect(h, &mut r); ctl.SetBounds(r)?;
            APP.with(|a| *a.borrow_mut() = Some(App { hwnd: h, ctl: ctl.clone(), web: web.clone(), full: None, asleep: false }));
            let (code, go) = (wide(&js), web.clone());
            web.AddScriptToExecuteOnDocumentCreated(PCWSTR(code.as_ptr()), &AddScriptToExecuteOnDocumentCreatedCompletedHandler::create(Box::new(move |_, _| { let u = wide(START); go.Navigate(PCWSTR(u.as_ptr())) })))?;
            let _ = ctl.MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
            Ok(())
        })))
    })))
} }
fn missing(h: HWND, code: HRESULT) { unsafe {
    let what = if code == HRESULT::from_win32(ERROR_FILE_NOT_FOUND.0) { "Brakuje składnika Microsoft Edge WebView2, na którym działa to okno." } else { "Nie udało się uruchomić składnika Microsoft Edge WebView2." };
    let t = wide(&format!("{what}\nJest darmowy i pochodzi od Microsoftu. Jeśli masz go już zainstalowanego, uruchom komputer ponownie i spróbuj jeszcze raz.\n\nOtworzyć stronę pobierania?\n\nKod: 0x{:08X}", code.0));
    if MessageBoxW(Some(h), PCWSTR(t.as_ptr()), NAME, MB_YESNO | MB_ICONINFORMATION) == IDYES {
        ShellExecuteW(None, w!("open"), w!("https://developer.microsoft.com/microsoft-edge/webview2/#download-section"), None, None, SW_SHOWNORMAL);
    }
    let _ = PostMessageW(Some(h), WM_CLOSE, WPARAM(0), LPARAM(0));
} }

fn main() -> Res { unsafe {
    let _one = CreateMutexW(None, true, w!("Local\\YouTubeTVLekki"));
    if GetLastError() == ERROR_ALREADY_EXISTS {
        if let Ok(h) = FindWindowW(w!("KadrLekki"), None) { if IsIconic(h).as_bool() { let _ = ShowWindow(h, SW_RESTORE); } let _ = SetForegroundWindow(h); }
        return Ok(());
    }
    let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok()?;
    let inst: HINSTANCE = GetModuleHandleW(None)?.into();
    let cls = WNDCLASSW { lpfnWndProc: Some(wndproc), hInstance: inst, lpszClassName: w!("KadrLekki"), hIcon: LoadIconW(Some(inst), PCWSTR(1 as _)).unwrap_or_default(), hCursor: LoadCursorW(None, IDC_ARROW)?, hbrBackground: CreateSolidBrush(COLORREF(0x00130D0A)), ..Default::default() };
    RegisterClassW(&cls);
    let h = CreateWindowExW(Default::default(), w!("KadrLekki"), NAME, WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 1280, 760, None, None, Some(inst), None)?;
    let dark = BOOL(1);
    let _ = DwmSetWindowAttribute(h, DWMWA_USE_IMMERSIVE_DARK_MODE, &dark as *const _ as _, 4);
    let _ = ShowWindow(h, SW_SHOWMAXIMIZED);
    let js = script();
    let have = version(&js);
    if let Err(e) = start(h, wrap(&js)) { missing(h, e.code()); }
    drop(js);
    std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_secs(8)); refresh(have) });
    let mut m = MSG::default();
    while GetMessageW(&mut m, None, 0, 0).as_bool() { let _ = TranslateMessage(&m); DispatchMessageW(&m); }
    Ok(())
} }
