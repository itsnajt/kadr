fn main() {
    println!("cargo:rerun-if-changed=userScript.js");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        let mut r = winresource::WindowsResource::new();
        r.set_icon("icon.ico").set("ProductName", "YouTube TV lekki").set("FileDescription", "YouTube TV (nieoficjalne lekkie okno)").set_language(0x0415);
        r.compile().unwrap();
    }
}
