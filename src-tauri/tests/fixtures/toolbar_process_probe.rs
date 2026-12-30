use std::{env, fs, io::Write, process::Command, thread, time::Duration};

const WAIT_DURATION: Duration = Duration::from_secs(30);

fn main() {
    let mut arguments = env::args().skip(1);
    match arguments.next().as_deref() {
        Some("capture") => capture(arguments.collect()),
        Some("capture-file") => capture_file(arguments.collect()),
        Some("environment") => environment(),
        Some("exit") => exit_with(arguments.next()),
        Some("output") => output(arguments.next(), arguments.next()),
        Some("wait") => wait_for_cancellation(),
        Some("descendant") => spawn_descendant(arguments.next()),
        Some("descendant-child") => descendant_child(),
        _ => std::process::exit(2),
    }
}

fn capture(arguments: Vec<String>) {
    let mut stdout = std::io::stdout().lock();
    write_observation(&mut stdout, arguments);
}

fn capture_file(mut arguments: Vec<String>) {
    if arguments.is_empty() {
        std::process::exit(2);
    }
    let output_path = arguments.remove(0);
    let mut output =
        fs::File::create(output_path).expect("process probe observation file should be created");
    write_observation(&mut output, arguments);
}

fn write_observation(writer: &mut impl Write, arguments: Vec<String>) {
    let working_directory = env::current_dir()
        .expect("process probe should have a working directory")
        .to_string_lossy()
        .into_owned();
    write_value(writer, &working_directory);
    writer
        .write_all(&(arguments.len() as u64).to_le_bytes())
        .expect("process probe should write its argument count");
    for argument in arguments {
        write_value(writer, &argument);
    }
}

fn write_value(writer: &mut impl Write, value: &str) {
    writer
        .write_all(&(value.len() as u64).to_le_bytes())
        .and_then(|()| writer.write_all(value.as_bytes()))
        .expect("process probe should write its observation");
}

fn environment() {
    let mut variables = env::vars().collect::<Vec<_>>();
    variables.sort_unstable_by(|left, right| left.0.cmp(&right.0));
    for (name, value) in variables {
        println!("{name}={value}");
    }
}

fn exit_with(value: Option<String>) {
    let code = value
        .as_deref()
        .and_then(|value| value.parse::<i32>().ok())
        .unwrap_or(2);
    std::process::exit(code);
}

fn output(stdout_bytes: Option<String>, stderr_bytes: Option<String>) {
    let stdout_bytes = parse_byte_count(stdout_bytes);
    let stderr_bytes = parse_byte_count(stderr_bytes);
    write_repeated(&mut std::io::stdout().lock(), b'o', stdout_bytes);
    write_repeated(&mut std::io::stderr().lock(), b'e', stderr_bytes);
}

fn parse_byte_count(value: Option<String>) -> usize {
    value
        .as_deref()
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or_else(|| std::process::exit(2))
}

fn write_repeated(writer: &mut impl Write, byte: u8, count: usize) {
    let chunk = [byte; 8 * 1024];
    let mut remaining = count;
    while remaining > 0 {
        let chunk_length = remaining.min(chunk.len());
        writer
            .write_all(&chunk[..chunk_length])
            .expect("process probe should write requested output");
        remaining -= chunk_length;
    }
}

fn wait_for_cancellation() {
    println!("ready");
    std::io::stdout()
        .flush()
        .expect("process probe should flush readiness");
    thread::sleep(WAIT_DURATION);
}

fn spawn_descendant(ready_path: Option<String>) {
    let child = Command::new(env::current_exe().expect("process probe path should resolve"))
        .arg("descendant-child")
        .spawn()
        .expect("process probe descendant should launch");
    println!("descendant={}", child.id());
    std::io::stdout()
        .flush()
        .expect("process probe should flush descendant identity");
    if let Some(ready_path) = ready_path {
        fs::write(ready_path, child.id().to_string())
            .expect("process probe should write descendant readiness");
    }
    thread::sleep(WAIT_DURATION);
}

fn descendant_child() {
    thread::sleep(WAIT_DURATION);
}
