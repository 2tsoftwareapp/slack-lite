//! GNOME/Wayland takes the dock icon from a `.desktop` file named after the window's
//! `app_id` (the binary name) and ignores icons set on the window. Installed packages
//! ship that file; a dev build has to register its own.

use std::path::Path;

const APP_ID: &str = env!("CARGO_PKG_NAME");
const ICON_PATH: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/icons/128x128@2x.png");

pub fn register_dev_desktop_entry() -> std::io::Result<()> {
    let Some(data_dir) = dirs::data_dir() else {
        return Ok(());
    };
    let applications = data_dir.join("applications");
    let path = applications.join(format!("{APP_ID}.desktop"));
    let entry = desktop_entry(&std::env::current_exe()?, Path::new(ICON_PATH));
    if std::fs::read_to_string(&path).is_ok_and(|current| current == entry) {
        return Ok(());
    }
    std::fs::create_dir_all(&applications)?;
    std::fs::write(path, entry)
}

// `NoDisplay` keeps the dev build, which needs the Vite server, out of the app launcher.
fn desktop_entry(exe: &Path, icon: &Path) -> String {
    format!(
        "[Desktop Entry]\nType=Application\nName=Slack Lite (dev)\nExec=\"{}\"\nIcon={}\nStartupWMClass={APP_ID}\nNoDisplay=true\n",
        exe.display(),
        icon.display()
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desktop_entry_matches_the_window_app_id() {
        let entry = desktop_entry(Path::new("/tmp/a b/slacklite"), Path::new(ICON_PATH));
        assert!(entry.contains("Exec=\"/tmp/a b/slacklite\"\n"));
        assert!(entry.contains("StartupWMClass=slacklite\n"));
        assert!(Path::new(ICON_PATH).is_file());
    }
}
