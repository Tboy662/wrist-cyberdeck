//! SendInput, the normal Windows call for typing on someone's behalf.

use super::{Arrow, Keyboard};
use std::io;

const INPUT_KEYBOARD: u32 = 1;
const KEYEVENTF_EXTENDEDKEY: u32 = 0x1;
const KEYEVENTF_KEYUP: u32 = 0x2;
const KEYEVENTF_SCANCODE: u32 = 0x8;

// INPUT holding a KEYBDINPUT. Windows checks its size, which is set by the larger mouse version.
#[repr(C)]
struct Input {
    kind: u32,
    key: KeyInput,
    unused: [u32; 2],
}
#[repr(C)]
struct KeyInput {
    virtual_key: u16,
    scan_code: u16,
    flags: u32,
    time: u32,
    extra_info: usize,
}
#[cfg(target_pointer_width = "64")]
const _: () = assert!(std::mem::size_of::<Input>() == 40);

#[link(name = "user32")]
extern "system" {
    fn SendInput(count: u32, inputs: *const Input, size: i32) -> u32;
}

pub struct WindowsKeyboard;

pub fn open_keyboard() -> io::Result<WindowsKeyboard> {
    Ok(WindowsKeyboard)
}

impl Keyboard for WindowsKeyboard {
    fn set(&mut self, arrow: Arrow, down: bool) -> io::Result<()> {
        // Many games read the key's position (scan code), so that is what gets sent.
        let scan_code = match arrow {
            Arrow::Up => 0x48,
        };
        let release = if down { 0 } else { KEYEVENTF_KEYUP };
        let flags = KEYEVENTF_SCANCODE | KEYEVENTF_EXTENDEDKEY | release;
        let key = KeyInput { virtual_key: 0, scan_code, flags, time: 0, extra_info: 0 };
        let input = Input { kind: INPUT_KEYBOARD, key, unused: [0; 2] };
        // SAFETY: one correctly laid out INPUT, alive for the whole call.
        let sent = unsafe { SendInput(1, &input, std::mem::size_of::<Input>() as i32) };
        if sent == 1 { Ok(()) } else { Err(io::Error::last_os_error()) }
    }
}
