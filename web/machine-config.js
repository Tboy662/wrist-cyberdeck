// The saved snapshot only loads into a machine with exactly these settings.
export const MACHINE = {
  // v86 loads the boot filesystem at 64 MB, so this has to be larger than that.
  memory_size: 96 * 1024 * 1024,
  vga_memory_size: 1024 * 1024,
  uart1: true,
  disable_keyboard: true,
  disable_mouse: true,
  disable_speaker: true,
};
