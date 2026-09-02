use notify::{Config, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        mpsc::{self, RecvTimeoutError},
        Arc, Mutex,
    },
    thread,
    time::Duration,
};
use tauri::{AppHandle, Emitter};

const DIRECTORY_CHANGE_DEBOUNCE: Duration = Duration::from_millis(250);

#[derive(Default)]
pub struct DirectoryWatcherState {
    watches: Mutex<HashMap<PathBuf, DirectoryWatch>>,
}

struct DirectoryWatch {
    _watcher: RecommendedWatcher,
    _debounce_thread: thread::JoinHandle<()>,
    aliases: Arc<Mutex<Vec<String>>>,
    /// Advances for every event and when a watch is removed. The debounce
    /// worker emits only when its latest event still matches this generation.
    generation: Arc<AtomicU64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DirectoryChangedEvent {
    paths: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryWatchSyncResult {
    unavailable_paths: Vec<String>,
}

fn normalize_watch_path(path: &str) -> Result<PathBuf, String> {
    let canonical = Path::new(path)
        .canonicalize()
        .map_err(|_| "Directory is unavailable for watching.".to_string())?;
    if !canonical.is_dir() {
        return Err("Path is not a directory.".to_string());
    }
    Ok(canonical)
}

fn should_emit_change(kind: &EventKind) -> bool {
    matches!(
        kind,
        EventKind::Create(_) | EventKind::Modify(_) | EventKind::Remove(_)
    )
}

fn desired_watches(paths: Vec<String>) -> (HashMap<PathBuf, Vec<String>>, Vec<String>) {
    let mut desired = HashMap::<PathBuf, Vec<String>>::new();
    let mut unavailable_paths = Vec::new();

    for path in paths {
        match normalize_watch_path(&path) {
            Ok(canonical) => {
                let aliases = desired.entry(canonical).or_default();
                if !aliases.contains(&path) {
                    aliases.push(path);
                }
            }
            Err(_) => unavailable_paths.push(path),
        }
    }

    (desired, unavailable_paths)
}

fn create_watch(
    canonical_path: &Path,
    aliases: Vec<String>,
    app: AppHandle,
) -> Result<DirectoryWatch, String> {
    let aliases = Arc::new(Mutex::new(aliases));
    let generation = Arc::new(AtomicU64::new(0));
    let callback_generation = generation.clone();
    let worker_aliases = aliases.clone();
    let worker_generation = generation.clone();
    let (event_sender, event_receiver) = mpsc::channel::<u64>();
    let debounce_thread = thread::spawn(move || loop {
        let mut expected = match event_receiver.recv() {
            Ok(expected) => expected,
            Err(_) => return,
        };

        loop {
            match event_receiver.recv_timeout(DIRECTORY_CHANGE_DEBOUNCE) {
                Ok(next) => expected = next,
                Err(RecvTimeoutError::Disconnected) => return,
                Err(RecvTimeoutError::Timeout) => break,
            }
        }

        if worker_generation.load(Ordering::SeqCst) != expected {
            continue;
        }
        let paths = match worker_aliases.lock() {
            Ok(paths) => paths.clone(),
            Err(_) => continue,
        };
        if !paths.is_empty() {
            let _ = app.emit("directory-changed", DirectoryChangedEvent { paths });
        }
    });
    let mut watcher = RecommendedWatcher::new(
        move |event: notify::Result<notify::Event>| {
            let Ok(event) = event else {
                return;
            };
            if !should_emit_change(&event.kind) {
                return;
            }

            let expected = callback_generation.fetch_add(1, Ordering::SeqCst) + 1;
            let _ = event_sender.send(expected);
        },
        Config::default(),
    )
    .map_err(|_| "Could not create directory watcher.".to_string())?;

    watcher
        .watch(canonical_path, RecursiveMode::NonRecursive)
        .map_err(|_| "Could not watch directory.".to_string())?;

    Ok(DirectoryWatch {
        _watcher: watcher,
        _debounce_thread: debounce_thread,
        aliases,
        generation,
    })
}

pub fn sync_directory_watches(
    state: &DirectoryWatcherState,
    app: AppHandle,
    paths: Vec<String>,
) -> Result<DirectoryWatchSyncResult, String> {
    let (mut desired, mut unavailable_paths) = desired_watches(paths);
    let mut watches = state
        .watches
        .lock()
        .map_err(|_| "Directory watcher lock is poisoned.".to_string())?;

    watches.retain(|canonical_path, watch| {
        let keep = desired.contains_key(canonical_path);
        if !keep {
            watch.generation.fetch_add(1, Ordering::SeqCst);
        }
        keep
    });

    for (canonical_path, aliases) in desired.drain() {
        if let Some(watch) = watches.get_mut(&canonical_path) {
            let mut current_aliases = watch
                .aliases
                .lock()
                .map_err(|_| "Directory watcher alias lock is poisoned.".to_string())?;
            *current_aliases = aliases;
            continue;
        }

        match create_watch(&canonical_path, aliases.clone(), app.clone()) {
            Ok(watch) => {
                watches.insert(canonical_path, watch);
            }
            Err(_) => unavailable_paths.extend(aliases),
        }
    }

    Ok(DirectoryWatchSyncResult { unavailable_paths })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{fs, time::SystemTime};

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(name: &str) -> Self {
            let unique = SystemTime::now()
                .duration_since(SystemTime::UNIX_EPOCH)
                .expect("clock should be after epoch")
                .as_nanos();
            let path = std::env::temp_dir().join(format!(
                "tycho-directory-watcher-{name}-{}-{unique}",
                std::process::id()
            ));
            fs::create_dir_all(&path).expect("temporary directory should be created");
            Self(path)
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn desired_watches_deduplicates_aliases_for_the_same_directory() {
        let temp = TempDir::new("deduplicate");
        let path = temp.0.display().to_string();

        let (desired, unavailable) = desired_watches(vec![path.clone(), path.clone()]);

        assert!(unavailable.is_empty());
        assert_eq!(desired.len(), 1);
        assert_eq!(desired.values().next(), Some(&vec![path]));
    }

    #[test]
    fn desired_watches_groups_distinct_aliases_by_canonical_path() {
        let temp = TempDir::new("aliases");
        let child = temp.0.join("child");
        fs::create_dir(&child).expect("child directory should be created");
        let direct = child.display().to_string();
        let alias = temp.0.join("child/../child").display().to_string();

        let (desired, unavailable) = desired_watches(vec![direct.clone(), alias.clone()]);

        assert!(unavailable.is_empty());
        assert_eq!(desired.len(), 1);
        assert_eq!(desired.values().next(), Some(&vec![direct, alias]));
    }

    #[test]
    fn desired_watches_reports_unavailable_paths_without_rejecting_valid_ones() {
        let temp = TempDir::new("unavailable");
        let available = temp.0.display().to_string();
        let unavailable = temp.0.join("missing").display().to_string();

        let (desired, unavailable_paths) =
            desired_watches(vec![available.clone(), unavailable.clone()]);

        assert_eq!(desired.len(), 1);
        assert_eq!(desired.values().next(), Some(&vec![available]));
        assert_eq!(unavailable_paths, vec![unavailable]);
    }

    #[test]
    fn incrementing_generation_invalidates_pending_emissions() {
        let generation = AtomicU64::new(3);
        let expected = generation.fetch_add(1, Ordering::SeqCst) + 1;

        generation.fetch_add(1, Ordering::SeqCst);

        assert_ne!(generation.load(Ordering::SeqCst), expected);
    }

    #[test]
    fn access_events_do_not_trigger_directory_invalidations() {
        assert!(!should_emit_change(&EventKind::Access(
            notify::event::AccessKind::Any
        )));
        assert!(should_emit_change(&EventKind::Create(
            notify::event::CreateKind::File
        )));
        assert!(should_emit_change(&EventKind::Modify(
            notify::event::ModifyKind::Name(notify::event::RenameMode::Both)
        )));
        assert!(should_emit_change(&EventKind::Remove(
            notify::event::RemoveKind::File
        )));
    }
}
