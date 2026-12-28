use tauri::AppHandle;
use tauri_plugin_updater::{Update, UpdaterExt};

/// Looks on the website for a newer version. Only one that was signed with our key can be installed.
async fn find(app: &AppHandle) -> Result<Option<Update>, String> {
    let updater = app.updater().map_err(|e| e.to_string())?;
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

/// Puts the newest version in place of this one and opens it.
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let update = find(&app).await?.ok_or("Jigsaw is already up to date.")?;
    update.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    // Closes the usual way first, so the helper can stop Claude.
    app.request_restart();
    Ok(())
}
