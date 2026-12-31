//! Step 1 of the PC program: press one arrow key, to learn whether the game accepts it at all.

mod keys;

use keys::{open_keyboard, tap, Arrow, HOLD_TIME};
use std::io::{self, BufRead, Write};
use std::thread::sleep;
use std::time::Duration;

const COUNTDOWN: u32 = 5;

fn main() {
    if let Err(problem) = run() {
        eprintln!("\nThat didn't work: {problem}");
        // Started with a double click, the window would close before anyone could read this.
        eprintln!("Press Enter to close.");
        let _ = io::stdin().lock().read_line(&mut String::new());
        std::process::exit(1);
    }
}

fn run() -> io::Result<()> {
    let mut keyboard = open_keyboard()?;
    println!("Arrow key test. Each time, this presses the Up arrow once and does nothing else.");
    loop {
        println!("\nPress Enter, then click the window to test. You have {COUNTDOWN} seconds.");
        println!("To stop, type q and press Enter.");
        if !wants_a_press(&mut io::stdin().lock())? {
            return Ok(());
        }
        for left in (1..=COUNTDOWN).rev() {
            print!("{left} ");
            io::stdout().flush()?;
            sleep(Duration::from_secs(1));
        }
        tap(&mut keyboard, Arrow::Up, HOLD_TIME)?;
        println!("- pressed Up once.");
    }
}

/// Reads one line. False means stop: "q", or no more input.
fn wants_a_press(input: &mut impl BufRead) -> io::Result<bool> {
    let mut line = String::new();
    let read = input.read_line(&mut line)?;
    Ok(read > 0 && !line.trim().eq_ignore_ascii_case("q"))
}

#[cfg(test)]
mod tests {
    use super::wants_a_press;

    #[test]
    fn enter_asks_for_a_press_and_q_or_the_end_of_input_stops() {
        assert!(wants_a_press(&mut "\n".as_bytes()).unwrap());
        assert!(!wants_a_press(&mut "q\n".as_bytes()).unwrap());
        assert!(!wants_a_press(&mut " Q\r\n".as_bytes()).unwrap());
        assert!(!wants_a_press(&mut "".as_bytes()).unwrap());
    }
}
