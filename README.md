# mqtt2pc-openwrt

![OpenWrt 25.12+](https://img.shields.io/badge/OpenWrt-25.12%2B-00B5E2?logo=openwrt&logoColor=white)
![Package](https://img.shields.io/badge/Package-APK-2C3E50)
![License](https://img.shields.io/badge/License-MIT-green)
![Arch](https://img.shields.io/badge/Arch-noarch-blue)

Лёгкий сервис и веб-интерфейс LuCI (**Сервисы → MQTT2PC**) для управления одним или несколькими компьютерами по MQTT через **Wake-on-LAN** и **SSH**.

Спроектирован специально под одностороннее управление из систем умного дома (например, **«Домовёнок Кузя»** / Яндекс Алиса): без TLS, без фоновых пингов и без лишней нагрузки на роутер.

## Основные возможности
- **Минимальное потребление ресурсов:** одно соединение `mosquitto_sub -v -R` на любое количество ПК, чистый POSIX `/bin/sh` (`ash`), интеграция с `procd` и автоматический перезапуск при сохранении настроек в LuCI.
- **Асинхронное выполнение:** каждая команда выполняется в фоне — недоступный ПК не блокирует Wake-on-LAN и команды для других компьютеров.
- **Надёжность:** перехват сигналов (`trap`) и работа через FIFO без «зомби»-процессов, экспоненциальный backoff при обрыве связи (5 → 60 с), игнорирование retained-сообщений (`-R`), нормализация `payload` (обрезает `\r`/пробелы, регистр не важен).
- **Автоопределение SSH-клиента:** работает с `dropbear` (`dbclient`) из коробки и с `openssh-client` (`ssh`).
- **Интерактивный запуск на рабочем столе Windows:** режимы **Программа**, **Steam** и **URL** автоматически оборачиваются в одноразовую задачу `schtasks /it`, поэтому окна открываются прямо на вашем рабочем столе (Session 1), а SSH сразу закрывается.

## Архитектура и структура репозитория
```text
mqtt2pc-openwrt/
├── .github/workflows/build.yml        # Автосборка .apk через OpenWrt 25.12.5 SDK
├── htdocs/luci-static/resources/view/
│   └── mqtt2pc/main.js                # LuCI JS-интерфейс (Сервисы -> MQTT2PC)
├── root/
│   ├── etc/config/mqtt2pc             # Шаблон UCI-конфигурации
│   ├── etc/init.d/mqtt2pc             # Скрипт автозапуска procd
│   ├── etc/uci-defaults/
│   │   └── 40_mqtt2pc-openwrt        # Сброс кэша LuCI после установки
│   └── usr/
│       ├── bin/mqtt2pc                # Основной демон и CLI-утилита проверки
│       └── share/
│           ├── luci/menu.d/mqtt2pc-openwrt.json
│           └── rpcd/acl.d/mqtt2pc-openwrt.json
├── scripts/
│   ├── setup-openwrt-key.sh           # Генерация SSH-ключа на роутере
│   ├── setup-windows.bat              # Запуск настройки Windows от администратора
│   └── setup-windows.ps1              # Автонастройка OpenSSH, ключей, firewall и сна
├── Makefile                           # Описание пакета OpenWrt (LUCI_PKGARCH:=all)
├── LICENSE
└── README.md
```

## Поддерживаемые команды MQTT

### Встроенные команды (отправляются в топик ПК, регистр не важен)
| Команда (`payload`) | Действие | Команда по умолчанию (Windows) |
|---|---|---|
| `ON` / `WAKE` | Wake-on-LAN (`etherwake`, повторы, `-b`) | — |
| `OFF` / `SHUTDOWN` | Штатное выключение | `shutdown.exe /s /t 0` |
| `OFF_FORCE` / `FORCE_OFF` | Принудительное выключение | `shutdown.exe /s /f /t 0` |
| `REBOOT` / `RESTART` | Перезагрузка | `shutdown.exe /r /t 0` |
| `SLEEP` / `SUSPEND` | Спящий режим | `rundll32.exe powrprof.dll,SetSuspendState 0,1,0` |
| `LOCK` | Блокировка экрана | `rundll32.exe user32.dll,LockWorkStation` |

### Пользовательские действия (вкладка «Запуск программ, Steam и URL»)
Срабатывают по точному тексту `payload` (например, `CHROME`) или с префиксом `RUN:CHROME`:

| Режим (`mode`) | Пример «Цель / команда» | Поведение на Windows |
|---|---|---|
| **Программа (.exe / путь)** (`app`) | `chrome.exe` или `C:\Program Files (x86)\Steam\steam.exe` (+ опц. `args`) | `schtasks /it` → запуск на рабочем столе → удаление задачи |
| **Steam (AppID или `steam://`)** (`steam`) | `730` или `steam://open/main` | Числа преобразуются в `steam://rungameid/<id>` → `schtasks /it` |
| **URL-ссылка (браузер)** (`url`) | `https://youtube.com` или `youtube.com` | Автоподстановка `https://` → браузер по умолчанию через `schtasks /it` |
| **Сырая SSH-команда** (`raw`) | Любая команда | Выполняется по SSH без обёртки |

## Пошаговая настройка (с нуля)

### Шаг 1. Сборка `.apk` (или скачивание из GitHub Actions)
**Вариант А — автоматически через GitHub Actions:**
1. Загрузите этот репозиторий на GitHub.
2. Перейдите во вкладку **Actions → Build OpenWrt APK → Run workflow**.
3. Скачайте готовый артефакт `mqtt2pc-openwrt-*.apk`.

**Вариант Б — локально через OpenWrt 25.12.5 SDK (Linux / WSL2):**
```bash
sudo apt update
sudo apt install build-essential clang flex bison g++ gawk gcc-multilib g++-multilib \
  gettext git libncurses-dev libssl-dev python3-setuptools rsync swig unzip zlib1g-dev file wget zstd

tar -xf openwrt-sdk-25.12.5-x86-64_*.tar.zst
cd openwrt-sdk-25.12.5-x86-64_*

./scripts/feeds update packages luci
./scripts/feeds install luci-base mosquitto-client-nossl etherwake

cp -r /path/to/mqtt2pc-openwrt package/
make defconfig
make package/mqtt2pc-openwrt/compile V=s

find bin/packages -name 'mqtt2pc-openwrt*.apk'
```
Пакет имеет `LUCI_PKGARCH:=all`, поэтому собранный `.apk` подходит для любой архитектуры роутера на OpenWrt 25.12.

### Шаг 2. Установка пакета и генерация SSH-ключа на OpenWrt
```sh
scp mqtt2pc-openwrt-*.apk root@192.168.1.1:/tmp/
ssh root@192.168.1.1 "apk -U add mosquitto-client-nossl etherwake  # или mosquitto-client-ssl, если уже стоит SSL-версия && apk --allow-untrusted add /tmp/mqtt2pc-openwrt-*.apk"
```
Сгенерируйте ключ для доступа к ПК (или используйте готовый):
```sh
sh scripts/setup-openwrt-key.sh /root/.ssh/mqtt2pc
```
Скопируйте выведенную строку `ssh-ed25519 ...` (публичный ключ).

### Шаг 3. Автоматическая настройка Windows
1. Скопируйте папку `scripts/` на Windows-ПК.
2. Запустите **`setup-windows.bat`** (скрипт сам запросит права администратора).
3. Скрипт выполнит:
   - установку и автозапуск `OpenSSH Server (sshd)`;
   - открытие порта TCP `22` в брандмауэре для частной сети;
   - добавление публичного ключа роутера в `C:\ProgramData\ssh\administrators_authorized_keys` (с правильными правами `icacls`) или `~/.ssh/authorized_keys`;
   - отключение гибернации (`powercfg /h off`) по желанию, чтобы `SLEEP` включал именно **сон**;
   - вывод готовых значений **IP**, **MAC** и **имени пользователя** для LuCI.
4. Дополнительно включите **Wake-on-LAN** в BIOS/UEFI и в свойствах сетевого адаптера Windows (вкладка «Управление электропитанием» и «Дополнительно → Wake on Magic Packet»).

### Шаг 4. Настройка в LuCI
Откройте **Сервисы → MQTT2PC**:
1. В блоке **Подключение к MQTT брокеру** включите сервис и укажите адрес, порт, логин и пароль брокера.
2. В блоке **Компьютеры** укажите название, MQTT-топик (например, `home/pc/set`), MAC-адрес, IP ПК, пользователя и путь к ключу (`/root/.ssh/mqtt2pc`).
3. При необходимости добавьте программы, игры Steam или URL в блоке **Запуск программ, Steam и URL**.
4. Нажмите **Сохранить и применить** — сервис `mqtt2pc` перезапустится автоматически.

### Шаг 5. Интеграция с «Домовёнок Кузя»
Настройте отправку MQTT-сообщений в топик вашего ПК (например, `home/pc/set`):
- Включить ПК → `ON`
- Выключить ПК → `OFF`
- Перезагрузить → `REBOOT`
- Спящий режим → `SLEEP`
- Заблокировать экран → `LOCK`
- Запустить настроенную программу / игру / сайт → заданный `payload` (например, `CHROME`, `CS2`, `YOUTUBE`)

## Проверка и отладка
Выполните по SSH на роутере:
```sh
/usr/bin/mqtt2pc test main_pc ON
/usr/bin/mqtt2pc test main_pc LOCK
/usr/bin/mqtt2pc test main_pc CHROME
logread -e mqtt2pc
```

## Частые проблемы
- **Не работает `SLEEP` (ПК уходит в гибернацию):** выполните на Windows от имени администратора `powercfg /h off`.
- **Не открывается программа на рабочем столе:** убедитесь, что пользователь из `ssh_user` сейчас залогинен в интерактивной сессии Windows (а не просто на экране входа) и что в настройке действия выбран режим `app`, `steam` или `url` (не `raw`).
- **Ошибка SSH при использовании OpenSSH-ключа с Dropbear:** сгенерируйте ключ прямо на роутере через `dropbearkey -t ed25519 -f /root/.ssh/mqtt2pc` (или `scripts/setup-openwrt-key.sh`).

## Лицензия
Проект распространяется под лицензией [MIT](LICENSE).
