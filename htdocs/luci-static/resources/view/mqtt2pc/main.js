'use strict';
'require view';
'require form';
'require uci';
'require tools.widgets as widgets';

return view.extend({
	load: function() {
		return Promise.all([
			uci.load('mqtt2pc')
		]);
	},

	render: function() {
		var m, s, o;

		m = new form.Map('mqtt2pc', _('MQTT2PC — Управление ПК'),
			_('Управление компьютерами через MQTT (Wake-on-LAN и SSH): включение, выключение, перезагрузка, сон, блокировка экрана, запуск программ, игр Steam и URL. Без TLS и обратной публикации статусов — оптимизировано для сценариев вида «Домовёнок Кузя».'));

		/* ===== MQTT Брокер ===== */
		s = m.section(form.NamedSection, 'mqtt', 'broker', _('Подключение к MQTT брокеру'));
		s.anonymous = false;
		s.addremove = false;

		o = s.option(form.Flag, 'enabled', _('Включить сервис'));
		o.rmempty = false;

		o = s.option(form.Value, 'host', _('Адрес брокера'),
			_('IP-адрес или доменное имя MQTT-брокера'));
		o.datatype = 'host';
		o.placeholder = '192.168.1.10';
		o.rmempty = false;

		o = s.option(form.Value, 'port', _('Порт'));
		o.datatype = 'port';
		o.placeholder = '1883';
		o.default = '1883';
		o.rmempty = false;

		o = s.option(form.Value, 'username', _('Пользователь'),
			_('Оставьте пустым, если авторизация не используется'));
		o.rmempty = true;

		o = s.option(form.Value, 'password', _('Пароль'));
		o.password = true;
		o.rmempty = true;

		o = s.option(form.Value, 'client_id', _('Client ID'));
		o.placeholder = 'openwrt-mqtt2pc';
		o.default = 'openwrt-mqtt2pc';
		o.rmempty = true;

		o = s.option(form.Value, 'keepalive', _('Keepalive (сек)'));
		o.datatype = 'uinteger';
		o.placeholder = '60';
		o.default = '60';
		o.rmempty = true;

		o = s.option(form.Flag, 'debug', _('Подробное логирование'),
			_('Выводить отладочные сообщения в системный журнал (logread -e mqtt2pc)'));
		o.rmempty = false;

		/* ===== Компьютеры ===== */
		s = m.section(form.GridSection, 'pc', _('Компьютеры'),
			_('Встроенные команды (регистр не важен): ON/WAKE, OFF/SHUTDOWN, OFF_FORCE, REBOOT/RESTART, SLEEP/SUSPEND, LOCK.'));
		s.anonymous = false;
		s.addremove = true;
		s.sortable = true;
		s.modaltitle = _('Настройка компьютера');
		s.nodescriptions = true;

		s.tab('general', _('Основное и WoL'));
		s.tab('ssh', _('SSH подключение'));
		s.tab('commands', _('Команды питания'));

		o = s.taboption('general', form.Flag, 'enabled', _('Включён'));
		o.default = '1';
		o.rmempty = false;
		o.editable = true;

		o = s.taboption('general', form.Value, 'name', _('Название'));
		o.placeholder = 'Main PC';
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'topic', _('MQTT топик'),
			_('Топик, на который роутер подписывается для этого ПК (например, home/pc/set)'));
		o.placeholder = 'home/pc/set';
		o.rmempty = false;

		o = s.taboption('general', widgets.DeviceSelect, 'iface', _('Интерфейс WoL'));
		o.default = 'br-lan';
		o.noaliases = true;
		o.modalonly = true;
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'mac', _('MAC-адрес'));
		o.datatype = 'macaddr';
		o.placeholder = 'AA:BB:CC:DD:EE:FF';
		o.rmempty = false;

		o = s.taboption('general', form.Flag, 'wol_broadcast', _('Broadcast (-b)'),
			_('Отправлять Wake-on-LAN пакет широковещательно'));
		o.default = '1';
		o.modalonly = true;
		o.rmempty = false;

		o = s.taboption('general', form.Value, 'wol_retries', _('Повторы WoL'));
		o.datatype = 'uinteger';
		o.default = '3';
		o.placeholder = '3';
		o.modalonly = true;

		o = s.taboption('general', form.Value, 'wol_delay', _('Пауза между WoL (сек)'));
		o.datatype = 'uinteger';
		o.default = '1';
		o.placeholder = '1';
		o.modalonly = true;

		/* Tab: SSH */
		o = s.taboption('ssh', form.ListValue, 'os_type', _('ОС компьютера'));
		o.value('windows', 'Windows');
		o.value('linux', 'Linux');
		o.value('custom', _('Свои команды'));
		o.default = 'windows';
		o.modalonly = true;

		o = s.taboption('ssh', form.ListValue, 'ssh_client', _('SSH-клиент на роутере'));
		o.value('auto', _('Автоопределение'));
		o.value('dropbear', 'Dropbear (dbclient)');
		o.value('openssh', 'OpenSSH (ssh)');
		o.default = 'auto';
		o.modalonly = true;

		o = s.taboption('ssh', form.Value, 'ssh_host', _('IP / Host ПК'));
		o.datatype = 'host';
		o.placeholder = '192.168.1.100';
		o.rmempty = false;

		o = s.taboption('ssh', form.Value, 'ssh_port', _('SSH порт'));
		o.datatype = 'port';
		o.default = '22';
		o.placeholder = '22';
		o.modalonly = true;

		o = s.taboption('ssh', form.Value, 'ssh_user', _('SSH пользователь'));
		o.placeholder = 'user';
		o.modalonly = true;
		o.rmempty = false;

		o = s.taboption('ssh', form.Value, 'ssh_key', _('Путь к приватному ключу'));
		o.placeholder = '/root/.ssh/mqtt2pc';
		o.modalonly = true;

		o = s.taboption('ssh', form.Value, 'ssh_timeout', _('Таймаут SSH (сек)'));
		o.datatype = 'uinteger';
		o.default = '5';
		o.placeholder = '5';
		o.modalonly = true;

		/* Tab: Commands */
		o = s.taboption('commands', form.Value, 'shutdown_cmd', _('Выключение (OFF)'));
		o.default = 'shutdown.exe /s /t 0';
		o.placeholder = 'shutdown.exe /s /t 0';
		o.modalonly = true;

		o = s.taboption('commands', form.Value, 'force_shutdown_cmd', _('Принудительное выключение (OFF_FORCE)'));
		o.default = 'shutdown.exe /s /f /t 0';
		o.placeholder = 'shutdown.exe /s /f /t 0';
		o.modalonly = true;

		o = s.taboption('commands', form.Value, 'reboot_cmd', _('Перезагрузка (REBOOT)'));
		o.default = 'shutdown.exe /r /t 0';
		o.placeholder = 'shutdown.exe /r /t 0';
		o.modalonly = true;

		o = s.taboption('commands', form.Value, 'sleep_cmd', _('Спящий режим (SLEEP)'),
			_('Для Windows: чтобы не включалась гибернация, отключите её командой powercfg /h off'));
		o.default = 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0';
		o.placeholder = 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0';
		o.modalonly = true;

		o = s.taboption('commands', form.Value, 'lock_cmd', _('Блокировка экрана (LOCK)'));
		o.default = 'rundll32.exe user32.dll,LockWorkStation';
		o.placeholder = 'rundll32.exe user32.dll,LockWorkStation';
		o.modalonly = true;

		/* ===== Пользовательские действия / запуск приложений ===== */
		s = m.section(form.GridSection, 'action', _('Запуск программ, Steam и URL'),
			_('На Windows режимы «Программа», «Steam» и «URL» автоматически запускаются на рабочем столе через schtasks /it, а SSH сразу закрывается.'));
		s.anonymous = false;
		s.addremove = true;
		s.sortable = true;
		s.modaltitle = _('Настройка команды запуска');
		s.nodescriptions = true;

		o = s.option(form.Flag, 'enabled', _('Включена'));
		o.default = '1';
		o.rmempty = false;
		o.editable = true;

		o = s.option(form.Value, 'name', _('Название'));
		o.placeholder = 'Chrome';
		o.rmempty = false;

		o = s.option(form.ListValue, 'pc', _('Целевой ПК'));
		var pcSections = uci.sections('mqtt2pc', 'pc');
		pcSections.forEach(function(sec) {
			o.value(sec['.name'], sec.name || sec['.name']);
		});
		o.rmempty = false;

		o = s.option(form.Value, 'payload', _('Команда MQTT (payload)'),
			_('Например: CHROME, CS2, YOUTUBE (регистр не важен; также сработает RUN:КОМАНДА)'));
		o.placeholder = 'CHROME';
		o.rmempty = false;

		o = s.option(form.ListValue, 'mode', _('Тип запуска'));
		o.value('app', _('Программа (.exe / путь)'));
		o.value('steam', _('Steam (AppID или steam://)'));
		o.value('url', _('URL-ссылка (браузер)'));
		o.value('raw', _('Сырая SSH-команда'));
		o.default = 'app';
		o.rmempty = false;

		o = s.option(form.Value, 'command', _('Цель / команда'),
			_('Программа: chrome.exe или C:\\...\\app.exe | Steam: 730 или steam://open/main | URL: https://youtube.com | Сырая: любая SSH-команда'));
		o.placeholder = 'chrome.exe';
		o.rmempty = false;

		o = s.option(form.Value, 'args', _('Аргументы (необязательно)'),
			_('Например: -bigpicture или --incognito'));
		o.depends('mode', 'app');
		o.placeholder = '';
		o.rmempty = true;
		o.modalonly = true;

		return m.render();
	}
});
