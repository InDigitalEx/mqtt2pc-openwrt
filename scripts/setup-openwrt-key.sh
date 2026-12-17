#!/bin/sh
set -e

KEY_PATH="${1:-/root/.ssh/mqtt2pc}"
KEY_DIR="$(dirname "$KEY_PATH")"

mkdir -p "$KEY_DIR"
chmod 700 "$KEY_DIR"

if [ ! -f "$KEY_PATH" ]; then
	if command -v dropbearkey >/dev/null 2>&1; then
		echo "Генерация Dropbear Ed25519 ключа в $KEY_PATH..."
		dropbearkey -t ed25519 -f "$KEY_PATH"
		echo ""
		echo "=== Публичный ключ для Windows (вставьте в setup-windows.ps1) ==="
		dropbearkey -y -f "$KEY_PATH" | grep '^ssh-'
	elif command -v ssh-keygen >/dev/null 2>&1; then
		echo "Генерация OpenSSH Ed25519 ключа в $KEY_PATH..."
		ssh-keygen -t ed25519 -N "" -f "$KEY_PATH"
		echo ""
		echo "=== Публичный ключ для Windows (вставьте в setup-windows.ps1) ==="
		cat "${KEY_PATH}.pub"
	else
		echo "Ошибка: не найден dropbearkey или ssh-keygen." >&2
		exit 1
	fi
else
	echo "Ключ $KEY_PATH уже существует. Публичный ключ:"
	if command -v dropbearkey >/dev/null 2>&1; then
		dropbearkey -y -f "$KEY_PATH" | grep '^ssh-' || cat "${KEY_PATH}.pub" 2>/dev/null || true
	else
		cat "${KEY_PATH}.pub" 2>/dev/null || true
	fi
fi

echo ""
echo "Если у вас есть готовый .apk пакет, установите его командой:"
echo "  apk -U add mosquitto-client-nossl etherwake"
echo "  apk --allow-untrusted add /tmp/mqtt2pc-openwrt-*.apk"
