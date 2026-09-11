use std::{
    fs,
    io::{BufRead, BufReader, Cursor, Read},
    path::{Path, PathBuf},
    process::{Command, Stdio},
    time::{Duration, Instant},
};

const CANCELLATION_DEADLINE: Duration = Duration::from_secs(2);

#[derive(Debug, Eq, PartialEq)]
struct ProcessObservation {
    arguments: Vec<String>,
    working_directory: String,
}

struct ProcessFixture {
    directory: PathBuf,
    executable: PathBuf,
}

impl ProcessFixture {
    fn create(label: &str) -> Self {
        let path = std::env::temp_dir().join(format!(
            "tycho process spike ünicode {} {label}",
            std::process::id(),
        ));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(&path).expect("process spike fixture should be created");
        let executable = path.join(if cfg!(windows) {
            "toolbar-process-probe.exe"
        } else {
            "toolbar-process-probe"
        });
        let source =
            Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/toolbar_process_probe.rs");
        let output = Command::new("rustc")
            .arg("--edition=2021")
            .arg(source)
            .arg("-o")
            .arg(&executable)
            .output()
            .expect("rustc should compile the process probe fixture");
        assert!(
            output.status.success(),
            "process probe fixture should compile: {}",
            String::from_utf8_lossy(&output.stderr)
        );
        Self {
            directory: path,
            executable,
        }
    }

    fn path(&self) -> &Path {
        &self.directory
    }

    fn command(&self) -> Command {
        Command::new(&self.executable)
    }
}

impl Drop for ProcessFixture {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.directory);
    }
}

fn read_value(cursor: &mut Cursor<&[u8]>) -> String {
    let mut length = [0_u8; 8];
    cursor
        .read_exact(&mut length)
        .expect("process probe value should include its length");
    let mut value = vec![0_u8; u64::from_le_bytes(length) as usize];
    cursor
        .read_exact(&mut value)
        .expect("process probe value should include its bytes");
    String::from_utf8(value).expect("process probe values should be UTF-8")
}

fn decode_observation(output: &[u8]) -> ProcessObservation {
    let mut cursor = Cursor::new(output);
    let working_directory = read_value(&mut cursor);
    let mut count = [0_u8; 8];
    cursor
        .read_exact(&mut count)
        .expect("process probe should include its argument count");
    let arguments = (0..u64::from_le_bytes(count))
        .map(|_| read_value(&mut cursor))
        .collect();
    assert_eq!(cursor.position() as usize, output.len());
    ProcessObservation {
        arguments,
        working_directory,
    }
}

#[test]
fn direct_process_launch_preserves_argument_boundaries_and_working_directory() {
    let fixture = ProcessFixture::create("arguments");
    let expected_arguments = vec![
        "".to_string(),
        "two words".to_string(),
        "embedded\"quote".to_string(),
        "trailing-backslash\\".to_string(),
        "路径-Δ".to_string(),
    ];

    let output = fixture
        .command()
        .arg("capture")
        .args(&expected_arguments)
        .current_dir(fixture.path())
        .output()
        .expect("process probe should launch directly");

    assert!(output.status.success(), "process probe should succeed");
    let observation = decode_observation(&output.stdout);
    assert_eq!(observation.arguments, expected_arguments);
    assert_eq!(
        PathBuf::from(observation.working_directory)
            .canonicalize()
            .expect("observed working directory should resolve"),
        fixture
            .path()
            .canonicalize()
            .expect("fixture working directory should resolve")
    );
}

#[test]
fn cancellation_kills_and_reaps_the_owned_process_within_the_deadline() {
    let fixture = ProcessFixture::create("cancellation");
    let mut child = fixture
        .command()
        .arg("wait")
        .stdout(Stdio::piped())
        .spawn()
        .expect("waiting process probe should launch");
    let mut ready = String::new();
    BufReader::new(
        child
            .stdout
            .take()
            .expect("waiting process probe should expose stdout"),
    )
    .read_line(&mut ready)
    .expect("waiting process probe should signal readiness");
    assert_eq!(ready.trim_end(), "ready");

    let started = Instant::now();
    child.kill().expect("process cancellation should succeed");
    let status = child.wait().expect("cancelled process should be reaped");

    assert!(
        !status.success(),
        "cancelled process must not report success"
    );
    assert!(
        started.elapsed() < CANCELLATION_DEADLINE,
        "cancelled process should be reaped before the deadline"
    );
    assert!(
        child
            .try_wait()
            .expect("reaped process status should remain observable")
            .is_some(),
        "cancelled process should not remain running"
    );
}
