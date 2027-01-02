use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

/// A download that goes quiet for this long has stopped. Without a limit it would wait forever.
const LONGEST_SILENCE: Duration = Duration::from_secs(30);

/// Looks on the website for a newer version. Only one that was signed with our key can be installed.
async fn find(app: &AppHandle) -> Result<Option<Update>, String> {
    let updater = app
        .updater_builder()
        .configure_client(|client| client.connect_timeout(LONGEST_SILENCE).read_timeout(LONGEST_SILENCE))
        .build()
        .map_err(|e| e.to_string())?;
    updater.check().await.map_err(|e| e.to_string())
}

/// The number of the newer version, if there is one.
#[tauri::command]
pub async fn new_version(app: AppHandle) -> Result<Option<String>, String> {
    // While Jigsaw is being worked on, an update would replace the wrong thing.
    if cfg!(debug_assertions) {
        return Ok(None);
    }
    Ok(find(&app).await?.map(|update| update.version))
}

/// Puts the newest version in place of this one and opens it. Tells the window how much of it is downloaded, in percent.
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let update = find(&app).await?.ok_or("Jigsaw is already up to date.")?;
    let (mut done, mut shown) = (0, 0);
    let on_chunk = |size: usize, total: Option<u64>| {
        done += size as u64;
        let percent = total.map_or(0, |total| done * 100 / total.max(1));
        if percent > shown {
            shown = percent;
            let _ = app.emit("update-downloaded", percent);
        }
    };
    let file = update
        .download(on_chunk, || {})
        .await
        .map_err(|_| "The download did not finish. Check your internet and try again.")?;
    // There the installer closes the app at once, and cannot replace the helper while it runs.
    if cfg!(windows) {
        app.state::<crate::Helper>().stop();
    }
    update.install(file).map_err(|e| e.to_string())?;
    // Closes the usual way first, so the helper can stop Claude.
    app.request_restart();
    Ok(())
}
