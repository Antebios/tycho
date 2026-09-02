fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        cc::Build::new()
            .file("src/external_drag_macos.m")
            .flag("-fobjc-arc")
            .compile("tycho_external_drag_macos");
        println!("cargo:rustc-link-lib=framework=AppKit");
    }

    tauri_build::build()
}
