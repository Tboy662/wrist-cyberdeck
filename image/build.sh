#!/bin/sh
# Builds the kernel and root filesystem into image/out. Needs docker, gcc, flex, bison, bc, cpio, libelf-dev.
set -eu
cd "$(dirname "$0")"
KERNEL=6.12.60
KERNEL_SHA256=c3c98c23a995f97a966de698f51e89799f7b3f3b28305ae41e6d106d6249e3ed
ALPINE=alpine@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
work=$(mktemp -d)
mkdir -p out "$work/linux"

if [ ! -f out/bzImage ]; then
  curl -fsSL "https://codeload.github.com/gregkh/linux/tar.gz/refs/tags/v$KERNEL" -o "$work/linux.tgz"
  echo "$KERNEL_SHA256  $work/linux.tgz" | sha256sum -c -
  tar xzf "$work/linux.tgz" -C "$work/linux" --strip-components=1
  config=$PWD/kernel.config
  (
    cd "$work/linux"
    make ARCH=i386 tinyconfig
    ./scripts/kconfig/merge_config.sh -m .config "$config"
    make ARCH=i386 olddefconfig
    make ARCH=i386 -j"$(nproc)" bzImage
  )
  cp "$work/linux/arch/x86/boot/bzImage" out/bzImage
fi

# The filesystem is packed inside the container, so nothing from it is unpacked on this computer.
docker run --rm --network none --hostname cyberdeck --platform linux/386 -v "$PWD:/src:ro" "$ALPINE" sh -c '
  install -m 755 /src/init /init
  install -m 644 /src/motd /etc/motd
  install -m 644 /src/prompt.sh /etc/profile.d/prompt.sh
  rm -f /.dockerenv
  # Docker puts the build computer network settings in resolv.conf, so leave it out.
  find / -xdev -path /src -prune -o -path /etc/resolv.conf -prune -o -path /proc -prune -o -path /sys -prune -o -path /dev -prune -o -print |
    sed "s|^/||" | grep . | (cd / && cat - && printf "proc\nsys\ndev\n") | (cd / && cpio -o -H newc) 
' > "$work/initrd"  # to a file, not a pipe, so a docker failure stops the build
gzip -9 < "$work/initrd" > out/initrd.gz
rm -rf "$work"
ls -la out
