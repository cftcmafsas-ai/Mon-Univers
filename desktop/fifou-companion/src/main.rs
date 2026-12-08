#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{collections::HashSet, path::PathBuf, sync::{Arc, Mutex}, time::Duration};
use sysinfo::Disks;
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Clone, Debug, Serialize)]
struct VolumeInfo {
    fingerprint: String,
    label: String,
    mount_point: String,
    file_system: String,
    total_bytes: u64,
    available_bytes: u64,
    removable: bool,
}

#[derive(Default)]
struct WatchState {
    known: HashSet<String>,
    approved: HashSet<String>,
}

type SharedState = Arc<Mutex<WatchState>>;

fn volume_fingerprint(name: &str, mount: &str, fs: &str, total: u64) -> String {
    let source = format!("{name}\0{mount}\0{fs}\0{total}");
    let digest = Sha256::digest(source.as_bytes());
    hex::encode(digest)
}

fn current_removable_volumes() -> Vec<VolumeInfo> {
    let disks = Disks::new_with_refreshed_list();
    disks.iter().filter(|disk| disk.is_removable()).map(|disk| {
        let label = disk.name().to_string_lossy().trim().to_string();
        let mount_point = disk.mount_point().to_string_lossy().to_string();
        let file_system = disk.file_system().to_string_lossy().to_string();
        let total_bytes = disk.total_space();
        let fingerprint = volume_fingerprint(&label, &mount_point, &file_system, total_bytes);
        VolumeInfo {
            fingerprint,
            label: if label.is_empty() { "Disque amovible".into() } else { label },
            mount_point,
            file_system,
            total_bytes,
            available_bytes: disk.available_space(),
            removable: true,
        }
    }).collect()
}

#[tauri::command]
fn list_removable_volumes() -> Vec<VolumeInfo> {
    current_removable_volumes()
}

#[tauri::command]
fn approve_local_scan(fingerprint: String, state: State<'_, SharedState>) -> Result<(), String> {
    let volumes = current_removable_volumes();
    if !volumes.iter().any(|volume| volume.fingerprint == fingerprint) {
        return Err("Ce volume n'est plus connecté.".into());
    }
    let mut guard = state.lock().map_err(|_| "État local indisponible".to_string())?;
    guard.approved.insert(fingerprint);
    Ok(())
}

#[tauri::command]
fn revoke_local_scan(fingerprint: String, state: State<'_, SharedState>) -> Result<(), String> {
    let mut guard = state.lock().map_err(|_| "État local indisponible".to_string())?;
    guard.approved.remove(&fingerprint);
    Ok(())
}

fn start_volume_watcher(app: AppHandle, state: SharedState) {
    std::thread::spawn(move || {
        loop {
            let volumes = current_removable_volumes();
            if let Ok(mut guard) = state.lock() {
                let current: HashSet<String> = volumes.iter().map(|volume| volume.fingerprint.clone()).collect();
                for volume in volumes {
                    if !guard.known.contains(&volume.fingerprint) {
                        let _ = app.emit("fifou-volume-detected", volume.clone());
                    }
                }
                guard.known = current;
            }
            std::thread::sleep(Duration::from_secs(3));
        }
    });
}

fn main() {
    let state: SharedState = Arc::new(Mutex::new(WatchState::default()));
    tauri::Builder::default()
        .manage(state.clone())
        .setup(move |app| {
            start_volume_watcher(app.handle().clone(), state.clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_removable_volumes,
            approve_local_scan,
            revoke_local_scan
        ])
        .run(tauri::generate_context!())
        .expect("Impossible de démarrer le compagnon FIFOU");
}
