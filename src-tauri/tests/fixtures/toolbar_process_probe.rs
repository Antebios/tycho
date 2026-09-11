use std::{env, io::Write, thread, time::Duration};

fn main() {
    let mut arguments = env::args().skip(1);
    match arguments.next().as_deref() {
        Some("capture") => capture(arguments.collect()),
        Some("wait") => wait_for_cancellation(),
        _ => std::process::exit(2),
    }
}

fn capture(arguments: Vec<String>) {
    let mut stdout = std::io::stdout().lock();
    let working_directory = env::current_dir()
        .expect("process probe should have a working directory")
        .to_string_lossy()
        .into_owned();
    write_value(&mut stdout, &working_directory);
    stdout
        .write_all(&(arguments.len() as u64).to_le_bytes())
        .expect("process probe should write its argument count");
    for argument in arguments {
        write_value(&mut stdout, &argument);
    }
}

fn write_value(writer: &mut impl Write, value: &str) {
    writer
        .write_all(&(value.len() as u64).to_le_bytes())
        .and_then(|()| writer.write_all(value.as_bytes()))
        .expect("process probe should write its observation");
}

fn wait_for_cancellation() {
    println!("ready");
    std::io::stdout()
        .flush()
        .expect("process probe should flush readiness");
    thread::sleep(Duration::from_secs(30));
}
