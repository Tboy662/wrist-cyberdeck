//! Pressing keys the ordinary way each system offers to any program.

use std::io;
use std::thread::sleep;
use std::time::Duration;

#[cfg_attr(target_os = "linux", path = "keys/linux.rs")]
#[cfg_attr(target_os = "windows", path = "keys/windows.rs")]
mod system;
pub use system::open_keyboard;

/// How long a key stays down. Games look at the keyboard once per frame and can miss a shorter press.
pub const HOLD_TIME: Duration = Duration::from_millis(50);

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Arrow {
    Up,
}

pub trait Keyboard {
    fn set(&mut self, arrow: Arrow, down: bool) -> io::Result<()>;
}

/// One tap is one key press. The key is let go even if pressing it reported a problem.
pub fn tap(keyboard: &mut impl Keyboard, arrow: Arrow, hold_time: Duration) -> io::Result<()> {
    let pressed = keyboard.set(arrow, true);
    if pressed.is_ok() {
        sleep(hold_time);
    }
    let released = keyboard.set(arrow, false);
    pressed.and(released)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    #[derive(Default)]
    struct FakeKeyboard {
        events: Vec<(Arrow, bool, Instant)>,
        fail_press: bool,
    }
    impl Keyboard for FakeKeyboard {
        fn set(&mut self, arrow: Arrow, down: bool) -> io::Result<()> {
            self.events.push((arrow, down, Instant::now()));
            if down && self.fail_press {
                return Err(io::Error::other("blocked"));
            }
            Ok(())
        }
    }

    #[test]
    fn a_tap_is_one_press_and_one_release() {
        let mut keyboard = FakeKeyboard::default();
        tap(&mut keyboard, Arrow::Up, HOLD_TIME).unwrap();
        let events: Vec<_> = keyboard.events.iter().map(|(arrow, down, _)| (*arrow, *down)).collect();
        assert_eq!(events, [(Arrow::Up, true), (Arrow::Up, false)]);
        let held = keyboard.events[1].2 - keyboard.events[0].2;
        assert!(held >= HOLD_TIME, "held for {held:?}");
    }

    #[test]
    fn a_failed_press_is_reported_and_the_key_is_still_let_go() {
        let mut keyboard = FakeKeyboard { fail_press: true, ..Default::default() };
        assert!(tap(&mut keyboard, Arrow::Up, Duration::ZERO).is_err());
        assert!(!keyboard.events.last().unwrap().1);
    }
}
