#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod update;

use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::Mutex;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;

/// The program that reads repositories and talks to Claude. It speaks one JSON object per line.
#[derive(Default)]
struct Helper(Mutex<Option<(Child, ChildStdin)>>);

impl Helper {
    /// Closing its input lets the helper stop Claude before it exits.
    fn stop(&self) {
        if let Ok(mut slot) = self.0.lock() {
            if let Some((mut child, input)) = slot.take() {
                drop(input);
                let _ = child.wait();
            }
        }
    }
}

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn start(app: &AppHandle) -> Result<(Child, ChildStdin), String> {
    let text = |e: &dyn std::fmt::Display| format!("Could not start the part of the app that reads code: {e}");
    let exe = std::env::current_exe()
        .map_err(|e| text(&e))?
        .with_file_name(format!("helper{}", std::env::consts::EXE_SUFFIX));
    let data = app.path().app_data_dir().map_err(|e| text(&e))?;
    std::fs::create_dir_all(&data).map_err(|e| text(&e))?;
    let mut command = Command::new(exe);
    // Without this, Windows opens a black window for it, and one more for each program it starts.
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut command, CREATE_NO_WINDOW);
    let mut child = command
        .env("BOARD_DATA", &data)
        .current_dir(&data)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .map_err(|e| text(&e))?;
    let input = child.stdin.take().ok_or("The helper has no input.")?;
    let output = child.stdout.take().ok_or("The helper has no output.")?;
    let app = app.clone();
    std::thread::spawn(move || {
        for line in BufReader::new(output).lines().map_while(Result::ok) {
            let _ = app.emit("helper", line);
        }
        let _ = app.emit("helper-ended", ());
    });
    Ok((child, input))
}

#[tauri::command]
fn send(app: AppHandle, helper: State<Helper>, line: String) -> Result<(), String> {
    if line.contains('\n') {
        return Err("A message must be one line.".into());
    }
    let mut slot = helper.0.lock().map_err(|e| e.to_string())?;
    let gone = match slot.as_mut() {
        Some((child, _)) => !matches!(child.try_wait(), Ok(None)),
        None => true,
    };
    if gone {
        *slot = Some(start(&app)?);
    }
    let (_, input) = slot.as_mut().ok_or("The helper is not running.")?;
    writeln!(input, "{line}").and_then(|_| input.flush()).map_err(|e| e.to_string())
}

/// Shows the computer's own folder picker. Gives nothing if the person cancels.
#[tauri::command]
async fn choose_folder(window: WebviewWindow) -> Option<String> {
    let picker = window.dialog().file().set_parent(&window).set_title("Choose a project folder");
    let folder = picker.blocking_pick_folder()?.into_path().ok()?;
    Some(folder.to_string_lossy().into_owned())
}

/// Asks where to save a picture, and saves it there. False if the person cancels.
#[tauri::command]
async fn save_picture(window: WebviewWindow, request: Request<'_>) -> Result<bool, String> {
    let InvokeBody::Raw(picture) = request.body() else {
        return Err("There is no picture to save.".into());
    };
    let name = request.headers().get("name").and_then(|name| name.to_str().ok()).unwrap_or("board.png");
    let picker = window.dialog().file().set_parent(&window).set_file_name(name).add_filter("Picture", &["png"]);
    let Some(place) = picker.blocking_save_file() else { return Ok(false) };
    let place = place.into_path().map_err(|e| e.to_string())?;
    std::fs::write(place, picture).map_err(|e| format!("Could not save the picture: {e}"))?;
    Ok(true)
}

/// Shows a message of the computer, for when Claude is done and the person is in another app.
#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification().builder().title(title).body(body).show().map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Helper::default())
        .invoke_handler(tauri::generate_handler![
            send,
            choose_folder,
            save_picture,
            notify,
            update::new_version,
            update::install_update
        ])
        .build(tauri::generate_context!())
        .expect("the app could not start")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                app.state::<Helper>().stop();
            }
        });
}
