#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Automated Windows setup for OpenWrt mqtt2pc-openwrt.
.DESCRIPTION
    1. Installs & enables OpenSSH Server (automatic startup).
    2. Allows TCP port 22 on Private/Local networks in Windows Firewall.
    3. Adds the router's SSH public key to authorized_keys with proper ACLs.
    4. Optionally disables hibernation so SLEEP actually sleeps instead of hibernating.
    5. Prints ready-to-copy values (IP, MAC, username) for OpenWrt LuCI.
#>

[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

Write-Host "=== Настройка Windows для OpenWrt mqtt2pc-openwrt ===" -ForegroundColor Cyan

# 1. Install OpenSSH Server if missing
$sshCap = Get-WindowsCapability -Online | Where-Object { $_.Name -like 'OpenSSH.Server*' } | Select-Object -First 1
if ($sshCap.State -ne 'Installed') {
    Write-Host "[1/5] Установка OpenSSH Server..." -ForegroundColor Yellow
    Add-WindowsCapability -Online -Name $sshCap.Name | Out-Null
} else {
    Write-Host "[1/5] OpenSSH Server уже установлен." -ForegroundColor Green
}

# 2. Configure & start sshd service
Write-Host "[2/5] Запуск и автозапуск службы sshd..." -ForegroundColor Yellow
Set-Service -Name sshd -StartupType Automatic
Start-Service sshd

# 3. Firewall rule for port 22 (Private networks)
$fwRule = Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue
if (-not $fwRule) {
    Write-Host "[3/5] Создание правила брандмауэра для TCP 22..." -ForegroundColor Yellow
    New-NetFirewallRule -Name "OpenSSH-Server-In-TCP" `
        -DisplayName "OpenSSH Server (sshd)" `
        -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22 -Profile Private | Out-Null
} else {
    Write-Host "[3/5] Правило брандмауэра OpenSSH уже существует." -ForegroundColor Green
}

# 4. Ask for router SSH public key
Write-Host ""
Write-Host "[4/5] Добавление публичного SSH-ключа роутера" -ForegroundColor Yellow
Write-Host "Вставьте строку публичного ключа (ssh-ed25519 ... или ssh-rsa ...) и нажмите Enter."
Write-Host "Если хотите пропустить этот шаг, просто нажмите Enter."
$pubKey = (Read-Host "Публичный ключ").Trim()

if ($pubKey) {
    # Determine whether current user is in Administrators group
    $isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator
    )

    if ($isAdmin) {
        $authFile = "C:\ProgramData\ssh\administrators_authorized_keys"
        if (-not (Test-Path $authFile)) {
            New-Item -ItemType File -Path $authFile -Force | Out-Null
        }
        $existing = Get-Content -Path $authFile -ErrorAction SilentlyContinue
        if ($existing -notcontains $pubKey) {
            Add-Content -Path $authFile -Value $pubKey -Encoding Ascii
        }
        # Set strict permissions required by Windows OpenSSH
        icacls.exe $authFile /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F" | Out-Null
        Write-Host "Ключ добавлен в $authFile (права настроены)." -ForegroundColor Green
    } else {
        $sshDir = Join-Path $env:USERPROFILE ".ssh"
        if (-not (Test-Path $sshDir)) {
            New-Item -ItemType Directory -Path $sshDir -Force | Out-Null
        }
        $authFile = Join-Path $sshDir "authorized_keys"
        $existing = Get-Content -Path $authFile -ErrorAction SilentlyContinue
        if ($existing -notcontains $pubKey) {
            Add-Content -Path $authFile -Value $pubKey -Encoding Ascii
        }
        Write-Host "Ключ добавлен в $authFile." -ForegroundColor Green
    }
    Restart-Service sshd
} else {
    Write-Host "Шаг с ключом пропущен." -ForegroundColor DarkGray
}

# 5. Optional: disable hibernation so SLEEP works as Sleep (not Hibernate)
Write-Host ""
$disableHib = Read-Host "[5/5] Отключить гибернацию, чтобы команда SLEEP включала именно сон? (y/n)"
if ($disableHib -match '^[yYдД]') {
    powercfg.exe /h off
    Write-Host "Гибернация отключена." -ForegroundColor Green
} else {
    Write-Host "Настройка гибернации оставлена без изменений." -ForegroundColor DarkGray
}

# Print summary for LuCI
$net = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1
$ip = if ($net) { $net.IPv4Address.IPAddress } else { "не найден" }
$mac = if ($net) { ($net.NetAdapter.MacAddress -replace '-', ':').ToUpper() } else { "не найден" }

Write-Host ""
Write-Host "=== Данные для настройки в LuCI (Сервисы -> MQTT2PC) ===" -ForegroundColor Cyan
Write-Host "IP / Host ПК:      $ip"
Write-Host "MAC-адрес:         $mac"
Write-Host "SSH пользователь:  $env:USERNAME"
Write-Host "SSH порт:          22"
Write-Host ""
Write-Host "Не забудьте включить Wake-on-LAN в BIOS/UEFI и в свойствах сетевой карты!" -ForegroundColor Yellow
