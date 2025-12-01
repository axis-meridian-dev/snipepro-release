use std::path::PathBuf;

use lib_flutter_rust_bridge_codegen::{
    config_parse, frb_codegen_multi, get_symbols_if_no_duplicates, RawOpts,
};

fn main() {
    let crate_dir = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").unwrap());
    let rust_input = crate_dir.join("src/bridge.rs");
    let dart_output =
        crate_dir.join("../../apps/mobile/axis-snipepro-flutter/lib/bridge_generated.dart");

    let dart_project_root = dart_output
        .parent()
        .and_then(|lib_dir| lib_dir.parent())
        .map(|path| path.to_path_buf())
        .unwrap_or_else(|| crate_dir.clone());

    println!("cargo:rerun-if-changed={}", rust_input.display());
    println!(
        "cargo:rerun-if-changed={}",
        crate_dir.join("Cargo.toml").display()
    );
    println!(
        "cargo:rerun-if-changed={}",
        crate_dir.join("src/bridge_generated.rs").display()
    );
    println!(
        "cargo:rerun-if-changed={}",
        crate_dir.join("src/bridge_generated.io.rs").display()
    );
    println!(
        "cargo:rerun-if-changed={}",
        dart_project_root.join("pubspec.lock").display()
    );

    if let Some(parent) = dart_output.parent() {
        std::fs::create_dir_all(parent).expect("failed to create dart output directory");
    }

    if !dart_project_root.join("pubspec.lock").exists() {
        let out_dir = PathBuf::from(std::env::var("OUT_DIR").unwrap());
        let out_file = out_dir.join("bridge_generated.rs");
        if let Some(parent) = out_file.parent() {
            std::fs::create_dir_all(parent).expect("failed to create flutter_rust_bridge OUT_DIR");
        }
        std::fs::write(&out_file, "pub use crate::bridge_generated::*;\n")
            .expect("failed to materialize fallback flutter_rust_bridge bindings");

        println!(
            "cargo:warning=Skipping flutter_rust_bridge codegen; missing pubspec.lock at {}",
            dart_project_root.display()
        );
        return;
    }

    let raw_opts = RawOpts {
        rust_input: vec![rust_input.display().to_string()],
        dart_output: vec![dart_output.display().to_string()],
        rust_crate_dir: Some(vec![crate_dir.display().to_string()]),
        dart_root: Some(vec![dart_project_root.display().to_string()]),
        no_build_runner: true,
        skip_deps_check: true,
        ..Default::default()
    };

    let configs = config_parse(raw_opts);
    let all_symbols = get_symbols_if_no_duplicates(&configs)
        .expect("failed to collect flutter_rust_bridge symbols");

    for (index, _) in configs.iter().enumerate() {
        frb_codegen_multi(&configs, index, &all_symbols)
            .expect("failed to generate flutter_rust_bridge bindings");
    }
}
