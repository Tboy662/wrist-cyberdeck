//! uinput, the kernel's normal way to add a virtual keyboard. Works the same on X11 and Wayland.

use super::{Arrow, Keyboard};
use std::ffi::{c_int, c_ulong};
use std::fs::{File, OpenOptions};
use std::io::{self, Write};
use std::os::fd::AsRawFd;
use std::thread::sleep;
use std::time::Duration;

const DEVICE: &str = "/dev/uinput";
const UI_DEV_CREATE: c_ulong = 0x5501;
const UI_DEV_SETUP: c_ulong = 0x405c_5503;
const UI_SET_EVBIT: c_ulong = 0x4004_5564;
const UI_SET_KEYBIT: c_ulong = 0x4004_5565;
const EV_SYN: u16 = 0;
const EV_KEY: u16 = 1;
const KEY_UP: u16 = 103;
const BUS_VIRTUAL: u16 = 6;

#[repr(C)]
struct Setup {
    bus: u16,
    vendor: u16,
    product: u16,
    version: u16,
    name: [u8; 80],
    force_feedback: u32,
}

extern "C" {
    fn ioctl(file: c_int, request: c_ulong, ...) -> c_int;
}

/// The keyboard disappears when this is dropped or the program ends, which also lets go of its keys.
pub struct LinuxKeyboard {
    device: File,
}

pub fn open_keyboard() -> io::Result<LinuxKeyboard> {
    let device = OpenOptions::new().write(true).open(DEVICE).map_err(|error| {
        io::Error::new(error.kind(), format!("no access to {DEVICE} ({error}). See \"PC program\" in the README."))
    })?;
    let mut name = [0; 80];
    let text = b"Wrist cyberdeck";
    name[..text.len()].copy_from_slice(text);
    let setup = Setup { bus: BUS_VIRTUAL, vendor: 0, product: 0, version: 1, name, force_feedback: 0 };
    let file = device.as_raw_fd();
    // SAFETY: these requests take a small number, a pointer to a live Setup, or nothing.
    unsafe {
        check(ioctl(file, UI_SET_EVBIT, c_int::from(EV_KEY)))?;
        check(ioctl(file, UI_SET_KEYBIT, c_int::from(KEY_UP)))?;
        check(ioctl(file, UI_DEV_SETUP, &setup as *const Setup))?;
        check(ioctl(file, UI_DEV_CREATE))?;
    }
    sleep(Duration::from_secs(1)); // the desktop needs a moment to notice a new keyboard
    Ok(LinuxKeyboard { device })
}

fn check(result: c_int) -> io::Result<()> {
    if result < 0 { Err(io::Error::last_os_error()) } else { Ok(()) }
}

impl Keyboard for LinuxKeyboard {
    fn set(&mut self, arrow: Arrow, down: bool) -> io::Result<()> {
        let code = match arrow {
            Arrow::Up => KEY_UP,
        };
        let mut events = event(EV_KEY, code, i32::from(down)).to_vec();
        events.extend(event(EV_SYN, 0, 0));
        self.device.write_all(&events)
    }
}

/// A 64-bit input_event. The first 16 bytes are the time, which the kernel fills in.
fn event(kind: u16, code: u16, value: i32) -> [u8; 24] {
    let mut bytes = [0; 24];
    bytes[16..18].copy_from_slice(&kind.to_ne_bytes());
    bytes[18..20].copy_from_slice(&code.to_ne_bytes());
    bytes[20..24].copy_from_slice(&value.to_ne_bytes());
    bytes
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_layouts_match_what_the_kernel_expects() {
        assert_eq!(std::mem::size_of::<Setup>(), 92);
        assert_eq!(event(EV_KEY, KEY_UP, 1)[16..], [1, 0, 103, 0, 1, 0, 0, 0]);
    }
}
