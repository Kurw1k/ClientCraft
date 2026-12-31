/**
 * Локализация ClientCraft.
 *
 * Русские строки интерфейса используются как идентификаторы сообщений
 * (подход gettext): для русского языка возвращается исходная строка,
 * для английского — перевод из словаря EN. Если перевода нет, строка
 * остаётся русской — это лучше, чем пустой интерфейс.
 *
 * Параметры подставляются через `{name}`:
 *   translate(lang, 'Сервер «{name}» запущен', { name: 'paper-26-3' })
 */

export type Language = 'en' | 'ru'

export const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'ru', label: 'Русский' }
]

export const DEFAULT_LANGUAGE: Language = 'en'

/** Первый запуск: русская система → ru, всё остальное → en. */
export function detectLanguage(locale?: string | null): Language {
  if (!locale) return DEFAULT_LANGUAGE
  return locale.toLowerCase().startsWith('ru') ? 'ru' : 'en'
}

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'ru'
}

const EN_BASE: Record<string, string> = {
  // ── Ядра и группы ───────────────────────────────────────────────────────
  'Официальное серверное ядро Mojang. Максимальная совместимость.':
    'Official Mojang server core. Maximum compatibility.',
  'Высокопроизводительный форк Spigot с поддержкой плагинов.':
    'High-performance Spigot fork with plugin support.',
  'Форк Paper с расширенными настройками и оптимизациями.':
    'Paper fork with extended settings and optimizations.',
  'Многопоточный форк Paper для больших серверов с плагинами.':
    'Multithreaded Paper fork for large plugin servers.',
  'Классический форк Bukkit с плагинами и стабильными сборками.':
    'Classic Bukkit fork with plugins and stable builds.',
  'Оригинальное Bukkit-ядро для классических плагинов.':
    'Original Bukkit core for classic plugins.',
  'Высокопроизводительный форк Paper с оптимизациями для крупных серверов.':
    'High-performance Paper fork optimized for large servers.',
  'Форк Folia с исправлениями region-потоков и оптимизациями (Java 25).':
    'Folia fork with region-thread fixes and optimizations (Java 25).',
  'Лёгкий загрузчик модов с быстрым обновлением под новые версии.':
    'Lightweight mod loader with fast updates for new versions.',
  'Классический загрузчик модов с крупнейшей экосистемой.':
    'Classic mod loader with the largest ecosystem.',
  'Современный форк Forge для Minecraft 1.20.2 и новее.':
    'Modern Forge fork for Minecraft 1.20.2 and newer.',
  'Forge + Bukkit API: моды и плагины на одном сервере.':
    'Forge + Bukkit API: mods and plugins on one server.',
  'Forge + Bukkit: популярный гибрид для модов и плагинов.':
    'Forge + Bukkit: a popular hybrid for mods and plugins.',
  'Fabric + Bukkit от MohistMC: моды Fabric и плагины.':
    'Fabric + Bukkit by MohistMC: Fabric mods and plugins.',
  'NeoForge + Paper/Purpur API от MohistMC: моды и плагины вместе.':
    'NeoForge + Paper/Purpur API by MohistMC: mods and plugins together.',
  'Forge + Bukkit для 1.12.2 и 1.21.1. Гибридный сервер.':
    'Forge + Bukkit for 1.12.2 and 1.21.1. Hybrid server.',
  'Sponge API поверх Vanilla: плагины без модов.':
    'Sponge API on top of Vanilla: plugins without mods.',
  'Sponge API поверх Forge: плагины вместе с модами.':
    'Sponge API on top of Forge: plugins alongside mods.',
  'Современный высокопроизводительный прокси для сети серверов.':
    'Modern high-performance proxy for server networks.',
  'Классический прокси SpigotMC. Последняя сборка с CI.':
    'Classic SpigotMC proxy. Latest CI build.',
  'Форк BungeeCord от PaperMC. Поддержка завершена (EOL).':
    'BungeeCord fork by PaperMC. Support ended (EOL).',

  'Базовые': 'Base',
  'Плагины': 'Plugins',
  'Моды': 'Mods',
  'Гибриды · моды + плагины': 'Hybrids · mods + plugins',
  'Прокси': 'Proxies',

  'Остановлен': 'Stopped',
  'Запускается': 'Starting',
  'Работает': 'Running',
  'Останавливается': 'Stopping',
  'Упал': 'Crashed',

  // ── Словарь контента (modVocabulary) ────────────────────────────────────
  'Установленные плагины': 'Installed plugins',
  'Каталог плагинов': 'Plugin catalog',
  'плагин': 'plugin',
  'плагины': 'plugins',
  'Установленные моды': 'Installed mods',
  'Каталог модов': 'Mod catalog',
  'мод': 'mod',
  'моды': 'mods',
  'Дополнения': 'Add-ons',
  'Установленное': 'Installed',
  'Каталог дополнений': 'Add-on catalog',
  'дополнение': 'add-on',
  'дополнения': 'add-ons',
  'Моды и плагины': 'Mods and plugins',
  'Каталог модов и плагинов': 'Mod and plugin catalog',
  'файл': 'file',
  'файлы': 'files',

  // ── Интерфейс: общие строки ─────────────────────────────────────────────
  ' · включено {on} · отключено {off}': ' · enabled {on} · disabled {off}',
  '(код {code})': '(code {code})',
  '(сигнал {signal})': '(signal {signal})',
  '0 — не кикать игроков за неактивность.': '0 — do not kick players for inactivity.',
  '100% = 1 ядро': '100% = 1 core',
  'ArcLight не поддерживает Minecraft {version} ({flavor})':
    'ArcLight does not support Minecraft {version} ({flavor})',
  'CPU процесса': 'Process CPU',
  'CURSEFORGE_KEY_REQUIRED:Для загрузки с CurseForge добавьте API-ключ в настройках приложения':
    'CURSEFORGE_KEY_REQUIRED:To download from CurseForge, add an API key in the app settings',
  'CURSEFORGE_KEY_REQUIRED:Для поиска на CurseForge добавьте API-ключ в настройках приложения':
    'CURSEFORGE_KEY_REQUIRED:To search on CurseForge, add an API key in the app settings',
  'Canvas не публикует сборки для Minecraft {version}':
    'Canvas does not publish builds for Minecraft {version}',
  'ClientCraft определяет системные JVM и умеет скачивать Eclipse Temurin в папку runtimes.':
    'ClientCraft detects system JVMs and can download Eclipse Temurin into the runtimes folder.',
  'ClientCraft — лаунчер и менеджер Minecraft-серверов.':
    'ClientCraft — a Minecraft server launcher and manager.',
  'ClientCraft — локальный менеджер Minecraft-серверов.':
    'ClientCraft — a local Minecraft server manager.',
  'CurseForge требует API-ключ — добавьте его в настройках приложения.':
    'CurseForge requires an API key — add it in the app settings.',
  'DOWNLOAD_UNAVAILABLE:Автор мода запретил стороннее скачивание на CurseForge — установите файл вручную':
    'DOWNLOAD_UNAVAILABLE:The mod author disabled third-party downloads on CurseForge — install the file manually',
  'DOWNLOAD_UNAVAILABLE:Автор мода запретил стороннее скачивание этой версии на CurseForge — установите файл вручную':
    'DOWNLOAD_UNAVAILABLE:The mod author disabled third-party downloads for this version on CurseForge — install the file manually',
  'EULA принят — можно запускать сервер': 'EULA accepted — the server can start',
  'EULA_REQUIRED:Для запуска сервера нужно принять Minecraft EULA. Подтвердите согласие в лаунчере.':
    'EULA_REQUIRED:You must accept the Minecraft EULA to start the server. Confirm your acceptance in the launcher.',
  'Eclipse Temurin {major} установлена': 'Eclipse Temurin {major} installed',
  'Eclipse Temurin {major} установлена. Сохраните настройки сервера.':
    'Eclipse Temurin {major} installed. Save the server settings.',
  'Fabric не поддерживает Minecraft {version}': 'Fabric does not support Minecraft {version}',
  'Forge не поддерживает Minecraft {version}': 'Forge does not support Minecraft {version}',
  'Forge установлен, но не найден файл запуска (args.txt / forge jar). Проверьте вывод установщика.':
    'Forge is installed, but the launch file was not found (args.txt / forge jar). Check the installer output.',
  'JAVA_REQUIRED:{major}:Для Minecraft {version} нужна Java {major}. Установите её во вкладке настроек сервера.':
    'JAVA_REQUIRED:{major}:Minecraft {version} requires Java {major}. Install it in the server settings tab.',
  'Java / ядро': 'Java / core',
  'Java {major} не найдена. Загружаем Eclipse Temurin JDK {major}…':
    'Java {major} not found. Downloading Eclipse Temurin JDK {major}…',
  'Java {major} уже установлена: {path}': 'Java {major} is already installed: {path}',
  'Java {major} установлена': 'Java {major} installed',
  'Java авто': 'Java auto',
  'Java в один клик': 'Java in one click',
  'Java и сборка': 'Java and build',
  'Java не найдена.': 'Java not found.',
  'Java не найдена. Установите Temurin кнопкой выше.':
    'Java not found. Install Temurin with the button above.',
  'Java не определена': 'Java not detected',
  'Java по умолчанию': 'Default Java',
  'MODS_UNSUPPORTED:Это ядро не поддерживает моды. Выберите Fabric, Forge, NeoForge, Paper или гибридное ядро.':
    'MODS_UNSUPPORTED:This core does not support mods. Choose Fabric, Forge, NeoForge, Paper, or a hybrid core.',
  'Magma {version} не предоставила launcher.jar':
    'Magma {version} did not provide launcher.jar',
  'Magma не поддерживает Minecraft {version}': 'Magma does not support Minecraft {version}',
  'Minecraft EULA ещё не принят. Сервер не запустится, пока вы не подтвердите согласие.':
    'The Minecraft EULA has not been accepted yet. The server will not start until you confirm.',
  'Minecraft EULA принят': 'Minecraft EULA accepted',
  'Modrinth и CurseForge': 'Modrinth and CurseForge',
  'Modrinth работает без ключа. Для CurseForge нужен личный API-ключ.':
    'Modrinth works without a key. CurseForge requires a personal API key.',
  'Каналы обновлений модов и плагинов': 'Mod and plugin update channels',
  'Какие типы версий предлагать при поиске и обновлении модов/плагинов (Modrinth, CurseForge).':
    'Which version types to offer when searching and updating mods/plugins (Modrinth, CurseForge).',
  'Релизы': 'Releases',
  'Беты': 'Betas',
  'Альфы': 'Alphas',
  'Стабильные версии': 'Stable versions',
  'Бета-версии': 'Beta versions',
  'Альфа-версии': 'Alpha versions',
  'online-mode по умолчанию': 'Default online-mode',
  'Значение online-mode в server.properties для новых серверов. Можно изменить для каждого сервера отдельно в его настройках.':
    'The online-mode value in server.properties for new servers. Can be changed per server in its settings.',
  'Лицензия (online-mode=true)': 'Licensed (online-mode=true)',
  'Только лицензионные клиенты могут подключиться. Рекомендуется для публичных серверов.':
    'Only licensed clients can connect. Recommended for public servers.',
  'Пиратский лаунчер (online-mode=false)': 'Cracked launcher (online-mode=false)',
  'Пиратские клиенты смогут подключиться. Не используйте на публичных серверах.':
    'Cracked clients will be able to connect. Do not use on public servers.',
  'Mojang не публикует server.jar для версии {version}':
    'Mojang does not publish server.jar for version {version}',
  'NO_COMPATIBLE_FILE:Нет сборки «{name}» для Minecraft {version} ({loader})':
    'NO_COMPATIBLE_FILE:No build of “{name}” for Minecraft {version} ({loader})',
  'NO_SOURCE:Для этого файла нет данных об источнике — обновите его вручную':
    'NO_SOURCE:No source data for this file — update it manually',
  'NeoForge не поддерживает Minecraft {version}': 'NeoForge does not support Minecraft {version}',
  'NeoForge установлен, но файл запуска не найден. Проверьте вывод установщика.':
    'NeoForge is installed, but the launch file was not found. Check the installer output.',
  'Online mode включён — только лицензионные клиенты':
    'Online mode enabled — licensed clients only',
  'Online mode включён.': 'Online mode enabled.',
  'Online mode отключён — пиратские клиенты смогут подключиться':
    'Online mode disabled — pirated clients will be able to connect',
  'PORT_IN_USE:Порт {port} уже занят другим сервером':
    'PORT_IN_USE:Port {port} is already in use by another server',
  'PORT_IN_USE:Порт {port} уже занят другим сервером ClientCraft':
    'PORT_IN_USE:Port {port} is already in use by another ClientCraft server',
  'Paper, Purpur, Folia, Fabric, Forge, NeoForge, Mohist, Banner, Magma, Sponge или прокси Velocity / BungeeCord / Waterfall — выберите ядро, версию и ClientCraft установит всё сам.':
    'Paper, Purpur, Folia, Fabric, Forge, NeoForge, Mohist, Banner, Magma, Sponge, or a Velocity / BungeeCord / Waterfall proxy — pick a core and version, and ClientCraft will set up everything.',
  'Pufferfish не публикует сборки для Minecraft {version}':
    'Pufferfish does not publish builds for Minecraft {version}',
  'SpongeForge {version} не содержит версию Forge':
    'SpongeForge {version} does not include a Forge version',
  'Youer не публикует сборки для Minecraft {version}':
    'Youer does not publish builds for Minecraft {version}',
  'server-port должен быть целым числом от 1 до 65535':
    'server-port must be an integer from 1 to 65535',
  'server.properties сохранён': 'server.properties saved',
  'xterm-консоль': 'xterm console',
  '{count} ключей': '{count} keys',
  '{count} файл(ов)': '{count} file(s)',
  '{label} не вернул ссылку на сборку': '{label} did not return a build link',
  '{label} не публикует сборки для Minecraft {version}':
    '{label} does not publish builds for Minecraft {version}',
  '{label} — {size} МБ': '{label} — {size} MB',
  '{loader} не поддерживает Minecraft {version}': '{loader} does not support Minecraft {version}',
  '{loader} не публикует jar для Minecraft {version}':
    '{loader} does not publish a jar for Minecraft {version}',
  '{percent}% от Xmx': '{percent}% of Xmx',
  '{value} (текущее)': '{value} (current)',
  '«{name}» удалён': '“{name}” deleted',
  '«{name}» удалён ({count} файла)': '“{name}” deleted ({count} files)',
  '«{name}» установлен: {file}': '“{name}” installed: {file}',
  'AFK-таймаут (мин)': 'AFK timeout (min)',
  'mods/ и plugins/': 'mods/ and plugins/',
  'Скачано с Modrinth': 'Downloaded from Modrinth',
  'Скачано с CurseForge': 'Downloaded from CurseForge',
  'Добавлено пользователем': 'Added by user',
  'Аварийно снять процесс сервера (Force Kill)': 'Force-kill the server process (Force Kill)',
  'Авто · по версии Minecraft': 'Auto · by Minecraft version',
  'Авто · подобрать по версии ядра': 'Auto · match by core version',
  'Авто · последняя сборка': 'Auto · latest build',
  'Автор запретил стороннее скачивание': 'The author disabled third-party downloads',
  'Автор запретил стороннее скачивание этой версии':
    'The author disabled third-party downloads for this version',
  'Автоскачивание ядра': 'Auto-download core',
  'Актуально': 'Up to date',
  'Аптайм': 'Uptime',
  'Архив Java распакован, но исполняемый файл java не найден':
    'The Java archive was extracted, but the java executable was not found',
  'Без описания': 'No description',
  'Без проверки лицензии любой игрок сможет представиться чужим ником. Не используйте этот режим на публичном сервере.':
    'Without license verification, any player can impersonate another nickname. Do not use this mode on a public server.',
  'Белый список': 'Whitelist',
  'В папке': 'In folder',
  'Введите команду и нажмите Enter…': 'Enter a command and press Enter…',
  'Введите название сервера': 'Enter the server name',
  'Версии': 'Versions',
  'Версии и файлы: {kind} · {source} · {loader} {version}':
    'Versions and files: {kind} · {source} · {loader} {version}',
  'Версии не найдены.': 'No versions found.',
  'Версия': 'Version',
  'Версия Minecraft': 'Minecraft version',
  'Версия не совпадает с текущими Minecraft и ядром сервера':
    'The version does not match the current Minecraft and server core',
  'Версия прокси': 'Proxy version',
  'Включить RCON': 'Enable RCON',
  'Включить файл': 'Enable file',
  'Все {noun} актуальны': 'All {noun} are up to date',
  'Все изменения сохранены': 'All changes saved',
  'Все ключи файла покрыты редактором выше.': 'All file keys are covered by the editor above.',
  'Все файлы ClientCraft хранятся изолированно от других лаунчеров и Minecraft.':
    'All ClientCraft files are stored separately from other launchers and Minecraft.',
  'Вы используете пиратский лаунчер?': 'Are you using a pirated launcher?',
  'Выберите версию Minecraft': 'Select a Minecraft version',
  'Выберите версию из списка': 'Select a version from the list',
  'Выберите сервер в списке слева или создайте новый.':
    'Select a server on the left or create a new one.',
  'Выберите ядро, версию и параметры — ClientCraft скачает и настроит всё сам.':
    'Choose a core, version, and options — ClientCraft will download and configure everything.',
  'Выбранная версия не принадлежит этому проекту':
    'The selected version does not belong to this project',
  'Выбранное ядро не поддерживает моды': 'The selected core does not support mods',
  'Выбранное ядро не поддерживает плагины': 'The selected core does not support plugins',
  'Выбрано:': 'Selected:',
  'Выбрать другую версию файла': 'Choose another file version',
  'Геймплей': 'Gameplay',
  'Готово — сервер установлен': 'Done — the server is installed',
  'Да, пиратский лаунчер': 'Yes, pirated launcher',
  'Да, удалить сервер': 'Yes, delete the server',
  'Данные: {path}': 'Data: {path}',
  'Действие необратимо. Если сервер запущен, он будет принудительно остановлен.':
    'This action cannot be undone. If the server is running, it will be forcibly stopped.',
  'Для Minecraft {version} нужна Java {major} или новее.':
    'Minecraft {version} requires Java {major} or newer.',
  'Для этого ядра сборка определяется автоматически.':
    'For this core, the build is selected automatically.',
  'До 2000 символов, хранится только в ClientCraft.':
    'Up to 2000 characters, stored only in ClientCraft.',

  'Добавить': 'Add',
  'Добавить параметр': 'Add property',
  'Дополнительные параметры': 'Additional properties',
  'Доступно {count} Java: {versions}': '{count} Java runtimes available: {versions}',
  'Доступны обновления: {count}': 'Updates available: {count}',
  'Если вы играете через пиратский лаунчер, отключите online mode — иначе подключение будет отклонено.':
    'If you play through a pirated launcher, disable online mode — otherwise the connection will be rejected.',
  'Если для версии Minecraft нет подходящей JVM, ClientCraft загрузит Temurin.':
    'If no suitable JVM is available for the Minecraft version, ClientCraft will download Temurin.',
  'Есть запущенные серверы Minecraft.': 'There are running Minecraft servers.',
  'Есть несохранённые изменения': 'There are unsaved changes',
  'Журнал установки': 'Installation log',
  'Загрузка ClientCraft…': 'Loading ClientCraft…',
  'Загрузка версий {loader}…': 'Loading {loader} versions…',
  'Загрузка версий из {source}…': 'Loading versions from {source}…',
  'Загрузка каталога {source}…': 'Loading the {source} catalog…',
  'Загрузка настроек…': 'Loading settings…',
  'Загрузка списка версий…': 'Loading the version list…',
  'Закрыть': 'Close',
  'Закрыть вкладку': 'Close tab',
  'Закрыть уведомление': 'Dismiss notification',
  'Заметки': 'Notes',
  'Записывается в server-port при сохранении.': 'Written to server-port when saved.',
  'Запуск: {loader} {version}, память {min}–{max} МБ':
    'Launch: {loader} {version}, memory {min}–{max} MB',
  'Запустить': 'Start',
  'Запущенные серверы': 'Running servers',
  'Защита спавна (блоки)': 'Spawn protection (blocks)',
  'Значение -Xmx для новых серверов. Можно изменить для каждого сервера отдельно.':
    'The -Xmx value for new servers. Can be changed per server.',
  'Игроки с пиратских клиентов не смогут подключиться к серверу. Отключите проверку лицензии, если используете неофициальный лаунчер.':
    'Players with pirated clients will not be able to connect. Disable license verification if you use an unofficial launcher.',
  'Интерфейс': 'Interface',
  'История версий: обновить или откатить файл': 'Version history: update or roll back a file',
  'Источник вернул некорректную ссылку на файл': 'The source returned an invalid file link',
  'Итоговые флаги:': 'Final flags:',
  'Ключ может содержать только латиницу, цифры, точку, дефис и подчёркивание':
    'A key may contain only Latin letters, digits, a dot, a hyphen, and an underscore',
  'Ключ хранится локально в settings.json и отправляется только на api.curseforge.com.':
    'The key is stored locally in settings.json and sent only to api.curseforge.com.',
  'Ключи, которых нет в визуальном редакторе: параметры плагинов, модов и новых версий Minecraft.':
    'Keys not present in the visual editor: plugin, mod, and new Minecraft version options.',
  'Консоль': 'Console',
  'Консоль сервера (stdout/stderr). Вводите команды без слэша: stop, say hello, op Nick.':
    'Server console (stdout/stderr). Enter commands without a slash: stop, say hello, op Nick.',
  'Корень данных': 'Data root',
  'Кэш': 'Cache',
  'Кэш версий': 'Version cache',
  'Лицензия Minecraft': 'Minecraft license',
  'Лицензия и online mode': 'License and online mode',
  'Логи': 'Logs',
  'МБ': 'MB',
  'Макс. размер мира': 'Max world size',
  'Максимум · -Xmx': 'Maximum · -Xmx',
  'Максимум {memory}: 1/8 ОЗУ всегда остаётся системе.':
    'Maximum {memory}: 1/8 of RAM always stays for the system.',
  'Максимум игроков': 'Max players',
  'Максимум, МБ': 'Maximum, MB',
  'Минимальный объём памяти не может превышать максимальный':
    'Minimum memory cannot exceed the maximum',
  'Минимум · -Xms': 'Minimum · -Xms',
  'Минимум, МБ': 'Minimum, MB',
  'Мир и производительность': 'World and performance',
  'Название сервера': 'Server name',
  'Название сервера не должно превышать 64 символа':
    'The server name must not exceed 64 characters',
  'Название сервера не может быть пустым': 'The server name cannot be empty',
  'Название, заметки и сетевой порт. Изменения применяются при следующем запуске.':
    'Name, notes, and network port. Changes apply on the next start.',
  'Например, Дружеский ванильный': 'For example, Friendly Vanilla',
  'Настройки': 'Settings',
  'Настройки приложения': 'App settings',
  'Настройки сервера сохранены': 'Server settings saved',
  'Настройки сохранены': 'Settings saved',
  'Настройку можно изменить позже.': 'You can change this setting later.',
  'Настройте': 'Configure',
  'Не найден universal-jar Sponge {version}': 'Sponge universal-jar {version} not found',
  'Не удалось загрузить список серверов: {error}': 'Failed to load the server list: {error}',
  'Не удалось запустить Java: {error}': 'Failed to start Java: {error}',
  'Не удалось найти Eclipse Temurin JDK {major} для {os}/{arch}':
    'Could not find Eclipse Temurin JDK {major} for {os}/{arch}',
  'Не удалось определить Java: {error}': 'Failed to detect Java: {error}',
  'Не удалось определить версию установщика Fabric':
    'Could not determine the Fabric installer version',
  'Не удалось определить имя файла мода': 'Could not determine the mod file name',
  'Не удалось отправить команду в stdin сервера':
    'Failed to send a command to the server stdin',
  'Не удалось перезапустить: {error}': 'Failed to restart: {error}',
  'Не удалось проверить': 'Could not check',
  'Не удалось проверить файлов: {count}': 'Could not check files: {count}',
  'Не удалось прочитать папку модов: {error}': 'Failed to read the mods folder: {error}',
  'Не удалось создать уникальный идентификатор сервера':
    'Could not create a unique server identifier',
  'Недопустимый путь': 'Invalid path',
  'Неизвестно': 'Unknown',
  'Неизвестный проект PaperMC: {loader}': 'Unknown PaperMC project: {loader}',
  'Неизвестных ключей нет.': 'No unknown keys.',
  'Некорректная версия Minecraft': 'Invalid Minecraft version',
  'Некорректное имя файла': 'Invalid file name',
  'Некорректный путь к файлу мода': 'Invalid mod file path',
  'Нет, лицензия': 'No, license',
  'Ничего не найдено.': 'Nothing found.',
  'Ничего не найдено. Попробуйте изменить запрос или источник.':
    'Nothing found. Try changing the query or source.',
  'Новый сервер': 'New server',
  'О приложении': 'About',
  'Обновить': 'Update',
  'Обновить все ({count})': 'Update all ({count})',
  'Обновить все файлы, для которых найдены новые версии':
    'Update all files with new versions available',
  'Обновить до версии {version}': 'Update to version {version}',
  'Обновить список': 'Refresh list',
  'Обновить файл': 'Update file',
  'Обновлено файлов: {count}': 'Files updated: {count}',
  'Обновлено: {name}{version}': 'Updated: {name}{version}',
  'Обновлено: {updated}, ошибок: {failed} — {first}':
    'Updated: {updated}, errors: {failed} — {first}',
  'Общие параметры ClientCraft, одинаковые для всех серверов.':
    'Shared ClientCraft options that apply to all servers.',
  'Ожидание…': 'Waiting…',
  'Опасная зона': 'Danger zone',
  'Оперативная память': 'RAM',
  'Определение подходящей версии Java…': 'Detecting a suitable Java version…',
  'Основные параметры': 'Basic settings',
  'Оставьте пустым, чтобы ClientCraft выбрал свободный порт начиная с 25565.':
    'Leave empty to let ClientCraft choose a free port starting at 25565.',
  'Оставьте пустым, чтобы слушать все интерфейсы.': 'Leave empty to listen on all interfaces.',
  'Останавливается…': 'Stopping…',
  'Остановить': 'Stop',
  'Остановить и выйти': 'Stop and exit',
  'От этого зависит параметр': 'Depends on the property',
  'Отключаем…': 'Disabling…',
  'Отключить online mode': 'Disable online mode',
  'Отключить файл': 'Disable file',
  'Отключён': 'Disabled',
  'Откройте «{tab}» и установите {noun} — ClientCraft запомнит источник и версию. Вручную добавленные .jar тоже появятся здесь.':
    'Open “{tab}” and install {noun} — ClientCraft will remember the source and version. Manually added .jar files will also appear here.',
  'Открыть': 'Open',
  'Открыть Minecraft EULA в браузере': 'Open the Minecraft EULA in a browser',
  'Открыть «{name}»': 'Open “{name}”',
  'Открыть папку сервера': 'Open server folder',
  'Открыть текст EULA': 'Open EULA text',
  'Отмена': 'Cancel',
  'Отправить': 'Send',
  'Отправить stop и запустить сервер снова': 'Send stop and start the server again',
  'Отправка команды stop…': 'Sending the stop command…',
  'Официальное лицензионное соглашение Mojang, обязательное для запуска сервера.':
    'The official Mojang license agreement required to start the server.',

  'Официальное ядро Mojang не загружает сторонний контент. Создайте сервер на Fabric, Forge, NeoForge, Paper или гибридном ядре — и менеджер модов станет доступен.':
    'The official Mojang core does not download third-party content. Create a server on Fabric, Forge, NeoForge, Paper, or a hybrid core — and the mod manager will become available.',
  'Официальный файл конфигурации Minecraft. Перезапустите сервер, чтобы применить изменения.':
    'The official Minecraft configuration file. Restart the server to apply changes.',
  'Очистить': 'Clear',
  'Ошибка': 'Error',
  'Ошибка инициализации: {error}': 'Initialization error: {error}',
  'Ошибка процесса: {error}': 'Process error: {error}',
  'Ошибка: {message}': 'Error: {message}',
  'Память и сеть': 'Memory and network',
  'Память по умолчанию': 'Default memory',
  'Папка': 'Folder',
  'Папка мира': 'World folder',
  'Папка сервера': 'Server folder',
  'Параметр «{key}» уже существует': 'Property “{key}” already exists',
  'Параметры генерации и дальности прогрузки.':
    'World generation and view distance options.',
  'Пароль RCON': 'RCON password',
  'Перед запуском «{name}» нужно принять EULA Mojang.':
    'You must accept the Mojang EULA before starting “{name}”.',
  'Перезапуск сервера…': 'Restarting the server…',
  'Перезапустите сервер, чтобы применить настройку':
    'Restart the server to apply the setting',
  'Перезапустить': 'Restart',
  'Переопределить установленные Java': 'Override installed Java',
  'Перечитать': 'Reload',
  'Пиратские клиенты не смогут подключиться к серверу.':
    'Pirated clients will not be able to connect to the server.',
  'Плагины, пароли, договорённости с игроками…': 'Plugins, passwords, agreements with players…',
  'Платформа': 'Platform',
  'По умолчанию выбирается последняя стабильная сборка.':
    'The latest stable build is selected by default.',
  'Повреждённый файл конфигурации сервера: {id}': 'Corrupted server configuration file: {id}',
  'Повторить': 'Retry',
  'Подготовка Java {major}…': 'Preparing Java {major}…',
  'Подготовка «{name}» {version}…': 'Preparing “{name}” {version}…',
  'Подготовка «{name}»…': 'Preparing “{name}”…',
  'Подготовка сервера «{name}»…': 'Preparing server “{name}”…',
  'Подставляется автоматически по ядру и версии. Можно изменить — кириллица поддерживается.':
    'Filled in automatically based on the core and version. You can change it — Cyrillic is supported.',
  'Подтвердите согласие — ClientCraft запишет': 'Confirm your acceptance — ClientCraft will write',
  'Подходящая Java не найдена — ClientCraft скачает её автоматически при запуске.':
    'No suitable Java found — ClientCraft will download it automatically on start.',
  'Подходящая Java не найдена — она будет скачана автоматически.':
    'No suitable Java found — it will be downloaded automatically.',
  'Подходящая Java не найдена, а автозагрузка отключена. Установите её ниже.':
    'No suitable Java found, and auto-download is disabled. Install it below.',
  'Подходящая Java не найдена. Включите автозагрузку в настройках приложения.':
    'No suitable Java found. Enable auto-download in the app settings.',
  'Поиск Eclipse Temurin JDK {major}…': 'Searching for Eclipse Temurin JDK {major}…',
  'Поиск модов…': 'Searching for mods…',
  'Поиск плагинов…': 'Searching for plugins…',
  'Поиск сборки ArcLight…': 'Searching for an ArcLight build…',
  'Поиск серверов…': 'Searching servers…',
  'Пока нет серверов. Создайте первый — это займёт пару минут.':
    'No servers yet. Create your first one — it takes a couple of minutes.',
  'Пока ничего не установлено.': 'Nothing installed yet.',
  'Показаны только файлы, у которых совпадают версия Minecraft и загрузчик. Попробуйте другой источник, ядро или версию сервера.':
    'Only files matching the Minecraft version and loader are shown. Try another source, core, or server version.',
  'Показать ({count})': 'Show ({count})',
  'Показать ключ': 'Show key',
  'Ползунок ограничен {memory}: минимум 1/8 ОЗУ ({total}) всегда остаётся системе.':
    'The slider is capped at {memory}: at least 1/8 of RAM ({total}) always stays for the system.',
  'Получить ключ': 'Get key',
  'Порог сжатия сети': 'Network compression threshold',
  'Порт': 'Port',
  'Порт RCON': 'RCON port',
  'Порт {port} уже занят другим сервером ClientCraft':
    'Port {port} is already in use by another ClientCraft server',
  'Порт должен быть в диапазоне 1–65535': 'Port must be in the range 1–65535',
  'Порт должен быть целым числом от 1 до 65535':
    'Port must be an integer from 1 to 65535',
  'Порт сервера': 'Server port',
  'Порт, MOTD и параметры подключения игроков.':
    'Port, MOTD, and player connection options.',
  'После этого сервер можно запускать без дополнительных подтверждений.':
    'After that, the server can be started without additional confirmations.',
  'Последняя сборка': 'Latest build',
  'При выходе все Java-процессы будут принудительно завершены. Несохранённый прогресс мира может быть потерян.':
    'On exit, all Java processes will be forcibly terminated. Unsaved world progress may be lost.',
  'Привязать к IP': 'Bind to IP',
  'Применяется после сохранения и сразу переключает весь интерфейс.':
    'Applies after saving and switches the entire interface immediately.',
  'Применяется сразу и сохраняется в настройках приложения.':
    'Applies immediately and is saved in the app settings.',
  'Принудительный режим': 'Forced mode',
  'Принять EULA': 'Accept EULA',
  'Принять и запустить': 'Accept and start',
  'Проект': 'Project',
  'Проверить обновления': 'Check for updates',
  'Проверка лицензии Mojang. Отключайте только для пиратских клиентов.':
    'Mojang license verification. Disable only for pirated clients.',
  'Проверка лицензии Mojang. Отключение опасно для публичного сервера.':
    'Mojang license verification. Disabling is dangerous for a public server.',
  'Проверять лицензию игроков': 'Verify player licenses',
  'Прокси не использует server.properties': 'The proxy does not use server.properties',
  'Прокси не проверяет лицензию игроков — этот параметр задаётся на backend-серверах сети.':
    'The proxy does not verify player licenses — this setting is configured on the network\'s backend servers.',
  'Прокси не проверяет лицензию игроков: online-mode настраивается на backend-серверах сети, а не на прокси.':
    'The proxy does not verify player licenses: online-mode is configured on the network\'s backend servers, not on the proxy.',
  'Процесс завершился с кодом {code}': 'The process exited with code {code}',
  'Прочитайте текст лицензии на официальном сайте Mojang.':
    'Read the license text on the official Mojang website.',
  'Пустые значения записываются как есть — проверяйте синтаксис.':
    'Empty values are written as-is — check the syntax.',
  'Пути данных': 'Data paths',
  'Пути данных, Java, память по умолчанию и интеграции.':
    'Data paths, Java, default memory, and integrations.',
  'Путь не существует': 'Path does not exist',
  'Разработчик': 'Developer',
  'Разработчик: Kurw1k': 'Developer: Kurw1k',
  'Разрешает вход только игрокам из whitelist.json.':
    'Allows only players from whitelist.json to join.',
  'Разрешены только http(s)-ссылки': 'Only http(s) links are allowed',
  'Разрешить Нижний мир': 'Allow the Nether',
  'Разрешить полёт': 'Allow flight',
  'Распаковка архива…': 'Extracting the archive…',
  'Рекомендуется {memory} — 25% от {total} ОЗУ.':
    'Recommended: {memory} — 25% of {total} RAM.',
  'Режим игры': 'Game mode',
  'Режим игры, сложность и правила выживания.':
    'Game mode, difficulty, and survival rules.',
  'Релиз: {date}': 'Release: {date}',
  'Сборка {label} {version} не найдена': 'Build {label} {version} not found',
  'Сборка ядра': 'Core build',
  'Сбросить': 'Reset',
  'Свернуть': 'Collapse',
  'Сервер Minecraft распространяется по лицензии Mojang. Приняв соглашение, вы подтверждаете, что ознакомились с его условиями и согласны с ними.':
    'Minecraft server software is distributed under the Mojang license. By accepting the agreement, you confirm that you have read its terms and agree to them.',
  'Сервер «{name}» готов': 'Server “{name}” is ready',
  'Сервер «{name}» запущен': 'Server “{name}” started',
  'Сервер «{name}» удалён': 'Server “{name}” deleted',
  'Сервер аварийно завершился{suffix}': 'The server crashed{suffix}',
  'Сервер готов к запуску': 'The server is ready to start',
  'Сервер запущен. Большинство параметров server.properties применяются только после перезапуска.':
    'The server is running. Most server.properties settings apply only after a restart.',
  'Сервер не выбран': 'No server selected',
  'Сервер не запущен': 'The server is not running',
  'Сервер не остановился за 20 секунд — принудительное завершение':
    'The server did not stop within 20 seconds — forced termination',
  'Сервер останавливается…': 'The server is stopping…',
  'Сервер остановлен — запустите его': 'The server is stopped — start it',
  'Сервер остановлен{suffix}': 'The server has stopped{suffix}',
  'Сервер перезапустится сразу после запуска…':
    'The server will restart right after startup…',
  'Сервер принимает клиенты без лицензии. Любой игрок может выдать себя за другого.':
    'The server accepts clients without a license. Any player can impersonate another.',
  'Сервер удалён': 'Server deleted',
  'Серверы': 'Servers',
  'Серверы · {count}': 'Servers · {count}',
  'Сеть и доступ': 'Network and access',
  'Сид мира': 'World seed',
  'Сильнее всего влияет на нагрузку и трафик.': 'Affects load and traffic the most.',
  'Скачанная Java не запускается — проверьте архив или права доступа':
    'The downloaded Java does not start — check the archive or access permissions',
  'Скачивание ArcLight {version}': 'Downloading ArcLight {version}',
  'Скачивание Canvas #{build} ({version})': 'Downloading Canvas #{build} ({version})',
  'Скачивание Fabric {version}': 'Downloading Fabric {version}',
  'Скачивание Forge {version}': 'Downloading Forge {version}',
  'Скачивание Forge {version}…': 'Downloading Forge {version}…',
  'Скачивание Magma {version}': 'Downloading Magma {version}',
  'Скачивание NeoForge {version}': 'Downloading NeoForge {version}',
  'Скачивание Pufferfish #{build} ({version})':
    'Downloading Pufferfish #{build} ({version})',
  'Скачивание Purpur {build}': 'Downloading Purpur {build}',
  'Скачивание SpongeForge {version}': 'Downloading SpongeForge {version}',
  'Скачивание SpongeVanilla {version}': 'Downloading SpongeVanilla {version}',
  'Скачивание Vanilla server.jar': 'Downloading Vanilla server.jar',
  'Скачивание Youer #{build}{neoforge}': 'Downloading Youer #{build}{neoforge}',
  'Скачивание {file}: {size} МБ': 'Downloading {file}: {size} MB',
  'Скачивание {file}…': 'Downloading {file}…',
  'Скачивание {label} #{build}': 'Downloading {label} #{build}',
  'Скачивание {label} {version}': 'Downloading {label} {version}',
  'Скачивание последней сборки BungeeCord': 'Downloading the latest BungeeCord build',
  'Скачивать Java автоматически': 'Download Java automatically',
  'Скрыто ключей: {count}. Разверните, чтобы редактировать любые параметры вручную.':
    'Hidden keys: {count}. Expand to edit any properties manually.',
  'Скрыть ключ': 'Hide key',
  'Сложность': 'Difficulty',
  'Снять процесс': 'Kill process',
  'Соберите свой Minecraft-сервер': 'Build your own Minecraft server',
  'Совместимых версий для {loader} {version} не найдено':
    'No compatible versions found for {loader} {version}',
  'Совместимых версий: {count} · показаны только файлы для {loader} {version}':
    'Compatible versions: {count} · only files for {loader} {version} are shown',
  'Совместимых файлов нет': 'No compatible files',
  'Создание «{name}» · {loader} {version}…': 'Creating “{name}” · {loader} {version}…',
  'Создать сервер': 'Create server',
  'Сохранение…': 'Saving…',
  'Сохранить': 'Save',
  'Сохранить настройки': 'Save settings',
  'Сохранить файл': 'Save file',
  'Спавн NPC': 'NPC spawning',
  'Спавн животных': 'Animal spawning',
  'Спавн монстров': 'Monster spawning',
  'Список загружен из официальных API · {count} версий':
    'List loaded from official APIs · {count} versions',
  'Список сборок загрузится после выбора версии.':
    'The build list will load after you select a version.',
  'Среда выполнения': 'Runtime',
  'Среда выполнения Java': 'Java runtime',
  'Среда выполнения для серверного ядра.': 'Runtime for the server core.',
  'Строгий whitelist': 'Strict whitelist',
  'Структуры': 'Structures',
  'Текущая версия': 'Current version',
  'Текущий · {path}': 'Current · {path}',
  'Текущий путь · {path}': 'Current path · {path}',
  'Тип мира': 'World type',
  'Только релизы': 'Releases only',
  'У выбранной версии нет доступного файла для скачивания':
    'The selected version has no file available for download',
  'У проекта нет доступного файла для скачивания':
    'The project has no file available for download',
  'Удаление стирает папку сервера: мир, конфигурации, моды и логи ClientCraft для этого сервера.':
    'Deletion erases the server folder: the world, configs, mods, and ClientCraft logs for this server.',
  'Удалить': 'Delete',
  'Удалить «{name}» навсегда?': 'Delete “{name}” permanently?',
  'Удалить сервер': 'Delete server',
  'Удалить файл': 'Delete file',
  'Укажите название сервера': 'Enter the server name',
  'Устанавливаем…': 'Installing…',
  'Установите Java {major} через настройки приложения или разрешите автозагрузку. Иначе создание сервера завершится ошибкой JAVA_REQUIRED.':
    'Install Java {major} via the app settings or enable auto-download. Otherwise server creation will fail with error JAVA_REQUIRED.',
  'Установить': 'Install',
  'Установить Temurin JDK': 'Install Temurin JDK',
  'Установить выбранную': 'Install selected',
  'Установить заново': 'Reinstall',
  'Установка Forge (может занять несколько минут)…':
    'Installing Forge (may take a few minutes)…',
  'Установка NeoForge (может занять несколько минут)…':
    'Installing NeoForge (may take a few minutes)…',
  'Установка…': 'Installing…',
  'Установленные файлы появятся здесь для Fabric, Forge, NeoForge, Paper, гибридных ядер и прокси. Для Vanilla сторонний контент не загружается.':
    'Installed files will appear here for Fabric, Forge, NeoForge, Paper, hybrid cores, and proxies. Vanilla does not download third-party content.',
  'Установлено': 'Installed',
  'Установлено: «{name}» {version} ({file})':
    'Installed: “{name}” {version} ({file})',
  'Установщик завершился с кодом {code}.\n{tail}':
    'The installer exited with code {code}.\n{tail}',
  'Файл {file} включён': 'File {file} enabled',
  'Файл {file} не найден': 'File {file} not found',
  'Файл {file} отключён — сервер не будет его загружать':
    'File {file} disabled — the server will not load it',
  'Файл {file} удалён': 'File {file} deleted',
  'Файл {file} уже существует': 'File {file} already exists',
  'Файл {file} уже существует — удалите дубликат':
    'File {file} already exists — delete the duplicate',
  'Файл добавлен вручную — нет данных об источнике':
    'File added manually — no source data',
  'Файл запуска не найден: {file}. Переустановите ядро сервера.':
    'Launch file not found: {file}. Reinstall the server core.',
  'Файл конфигурации сервера не найден: {id}':
    'Server configuration file not found: {id}',
  'Файлы скачиваются с Modrinth и сразу попадают в папку сервера.':
    'Files are downloaded from Modrinth and go straight into the server folder.',
  'Флаги -Xms и -Xmx для JVM. Не выделяйте больше, чем позволяет свободная RAM.':
    '-Xms and -Xmx flags for the JVM. Do not allocate more than free RAM allows.',
  'Чтение server.properties…': 'Reading server.properties…',
  'Чтение {folders}…': 'Reading {folders}…',
  'Это ядро не поддерживает моды и плагины':
    'This core does not support mods and plugins',
  'Я прочитал(а) и принимаю Minecraft End User License Agreement, а также подтверждаю, что несу ответственность за работу этого сервера.':
    'I have read and accept the Minecraft End User License Agreement, and I confirm that I am responsible for running this server.',
  'Ядро сервера': 'Server core',
  'Язык': 'Language',
  'Язык интерфейса': 'Interface language',
  'авто': 'auto',
  'без модов': 'without mods',
  'без ограничений': 'unlimited',
  'в eula.txt.': 'in eula.txt.',
  'в server.properties каждого сервера, к которому подключается прокси.':
    'in each server\'s server.properties that the proxy connects to.',
  'версия неизвестна': 'version unknown',
  'выбрана Java {major}': 'Java {major} selected',
  'дата неизвестна': 'date unknown',
  'доступна v{version}': 'v{version} available',
  'другая версия': 'another version',
  'другие версии': 'other versions',
  'значение': 'value',
  'ключ': 'key',
  'моды + плагины': 'mods + plugins',
  'не для текущего сервера': 'not for the current server',
  'не принят': 'not accepted',
  'не сохранено': 'not saved',
  'недоступно': 'unavailable',
  'нужна Java {major}': 'requires Java {major}',
  'порт :{port}': 'port :{port}',
  'принят': 'accepted',
  'секрет': 'secret',
  'синхронизировано': 'synced',
  'система': 'system',
  'случайный': 'random',
  'создан {date}': 'created {date}',
  'уже установлено': 'already installed',
  'файл не указан': 'file not specified',
  '— пиратские клиенты смогут подключиться.':
    '— pirated clients will be able to connect.',
  '— подключаются только лицензионные клиенты.':
    '— only licensed clients can connect.'
}

/** Строки клиентского лаунчера (ClientCraft). */
const EN_EXTRA: Record<string, string> = {
  // Ядра и статусы
  'Официальная версия Minecraft от Mojang. Максимальная совместимость.':
    'Official Minecraft version by Mojang. Maximum compatibility.',
  'Не запущена': 'Stopped',
  'Запускается': 'Starting',
  'Запущена': 'Running',
  'Останавливается': 'Stopping',
  'Завершилась с ошибкой': 'Crashed',
  // Сайдбар и главный экран
  'Новая сборка': 'New instance',
  'Поиск сборок…': 'Search instances…',
  'Сборки · {count}': 'Instances · {count}',
  'Пока нет сборок. Создайте первую — это займёт пару минут.':
    'No instances yet. Create your first one — it takes a couple of minutes.',
  'Открыть папку сборки': 'Open instance folder',
  'Войти в аккаунт': 'Sign in',
  'Офлайн-аккаунт': 'Offline account',
  'Microsoft или офлайн-ник': 'Microsoft or offline nickname',
  'Соберите свою сборку Minecraft': 'Set up your Minecraft instance',
  'Сборка не выбрана': 'No instance selected',
  'Vanilla, Fabric, Forge или NeoForge — выберите версию и загрузчик, а ClientCraft скачает клиент, библиотеки и ресурсы сам. Аккаунт — Microsoft или офлайн-ник.':
    'Vanilla, Fabric, Forge or NeoForge — pick a version and loader, and ClientCraft will download the client, libraries and assets for you. Account — Microsoft or offline nickname.',
  'Выберите сборку в списке слева или создайте новую.':
    'Pick an instance on the left or create a new one.',
  'Создать сборку': 'Create instance',
  'Microsoft и офлайн-аккаунты': 'Microsoft and offline accounts',
  'Сборка «{name}» готова': 'Instance "{name}" is ready',
  'Сборка удалена': 'Instance deleted',
  'Не удалось загрузить список сборок: {error}': 'Failed to load instances: {error}',
  'Не удалось загрузить аккаунты: {error}': 'Failed to load accounts: {error}',
  'Открыть «{name}»': 'Open "{name}"',
  'Данные: {path}': 'Data: {path}',
  'Загрузка ClientCraft…': 'Loading ClientCraft…',
  'Настройки приложения': 'App settings',
  // InstanceView / консоль / метрики
  'Папка сборки': 'Instance folder',
  'Играть': 'Play',
  'Остановить': 'Stop',
  'Останавливается…': 'Stopping…',
  'Снять процесс': 'Kill process',
  'Аварийно завершить процесс игры (Force Kill)': 'Force kill the game process',
  'Аккаунт не выбран. Добавьте Microsoft-аккаунт или офлайн-ник, чтобы запустить игру.':
    'No account selected. Add a Microsoft account or an offline nickname to launch the game.',
  'Выбрать аккаунт': 'Choose account',
  'Подготовка к запуску…': 'Preparing to launch…',
  'Подготовка сборки «{name}»…': 'Preparing instance "{name}"…',
  'Игра закрыта{suffix}': 'Game closed{suffix}',
  'Игра аварийно завершилась{suffix}': 'Game crashed{suffix}',
  'Остановка игры…': 'Stopping the game…',
  'Игра запущена': 'Game is running',
  'Подготовка и запуск…': 'Preparing and launching…',
  'Остановка…': 'Stopping…',
  'Игра не запущена': 'Game is not running',
  'Логи игры (stdout/stderr). Игра выводит сюда журнал запуска и сообщения клиента.':
    'Game logs (stdout/stderr). Launch logs and client messages appear here.',
  'Java / версия': 'Java / version',
  'Аптайм': 'Uptime',
  'CPU процесса': 'Process CPU',
  'Оперативная память': 'Memory',
  '100% = 1 ядро': '100% = 1 core',
  '{percent}% от Xmx': '{percent}% of Xmx',
  'Java авто': 'Java auto',
  // Создание сборки
  'Введите название сборки': 'Enter an instance name',
  'Название сборки': 'Instance name',
  'Подставляется автоматически по загрузчику и версии. Можно изменить — кириллица поддерживается.':
    'Filled automatically from loader and version. You can edit it.',
  'Например, Дружеский ванильный': 'e.g. Vanilla with friends',
  'Загрузчик': 'Loader',
  'без модов': 'no mods',
  'моды': 'mods',
  'Версия Minecraft': 'Minecraft version',
  'Список загружен из официальных API · {count} версий':
    'Loaded from official APIs · {count} versions',
  'Только релизы': 'Releases only',
  'Загрузка версий {loader}…': 'Loading {loader} versions…',
  'Версии не найдены.': 'No versions found.',
  'Релиз: {date}': 'Release: {date}',
  'Java и загрузчик': 'Java and loader',
  'Версия загрузчика': 'Loader version',
  'По умолчанию выбирается последняя стабильная версия.':
    'The latest stable version is selected by default.',
  'Список версий загрузится после выбора Minecraft.':
    'Versions will load after selecting Minecraft.',
  'Для Vanilla загрузчик не требуется — используется официальный клиент Mojang.':
    'Vanilla needs no loader — the official Mojang client is used.',
  'Среда выполнения Java': 'Java runtime',
  'Подходящая Java не найдена — она будет скачана автоматически.':
    'No suitable Java found — it will be downloaded automatically.',
  'Подходящая Java не найдена. Включите автозагрузку в настройках приложения.':
    'No suitable Java found. Enable auto-download in app settings.',
  'Авто · подобрать по версии Minecraft': 'Auto · pick by Minecraft version',
  'нужна Java {major}': 'requires Java {major}',
  'Java не определена': 'Java not detected',
  'выбрана Java {major}': 'Java {major} selected',
  'Установите Java {major} через настройки приложения или разрешите автозагрузку. Иначе создание сборки завершится ошибкой JAVA_REQUIRED.':
    'Install Java {major} in app settings or allow auto-download. Otherwise creation fails with JAVA_REQUIRED.',
  'Доступно {count} Java: {versions}': 'Available Java: {count} ({versions})',
  'другие версии': 'other versions',
  'Память': 'Memory',
  'Максимум · -Xmx': 'Maximum · -Xmx',
  'Минимум · -Xms': 'Minimum · -Xms',
  'Ползунок ограничен {memory}: минимум 1/8 ОЗУ ({total}) всегда остаётся системе.':
    'Slider is limited to {memory}: at least 1/8 of RAM ({total}) is always left for the system.',
  'Журнал установки': 'Install log',
  'Ожидание…': 'Waiting…',
  'Ошибка: {message}': 'Error: {message}',
  'Готово — сборка установлена': 'Done — instance installed',
  'Создание «{name}» · {loader} {version}…': 'Creating "{name}" · {loader} {version}…',
  'Выберите версию Minecraft': 'Choose a Minecraft version',
  'Сборка готова к запуску': 'Instance is ready to launch',
  'Укажите название сборки': 'Enter an instance name',
  'Название сборки не должно превышать 64 символа': 'Instance name must not exceed 64 characters',
  'Некорректная версия Minecraft': 'Invalid Minecraft version',
  'Неизвестный загрузчик: {loader}': 'Unknown loader: {loader}',
  'Не удалось создать уникальный идентификатор сборки': 'Failed to create a unique instance id',
  'Файл конфигурации сборки не найден: {id}': 'Instance config not found: {id}',
  'Повреждённый файл конфигурации сборки: {id}': 'Corrupted instance config: {id}',
  'Некорректный идентификатор сборки': 'Invalid instance id',
  'Название сборки не может быть пустым': 'Instance name cannot be empty',
  // Настройки сборки
  'Основное': 'General',
  'Название и заметки — хранятся в clientcraft.json внутри папки сборки.':
    'Name and notes are stored in clientcraft.json inside the instance folder.',
  'Заметки': 'Notes',
  'Например, список модов или настройки сервера.':
    'For example, a mod list or server address.',
  'Необязательно': 'Optional',
  'Java и память': 'Java and memory',
  'Параметры запуска применяются при следующем старте игры.':
    'Launch options apply on the next game start.',
  'Подходящая Java {major} не найдена — она будет скачана автоматически при запуске (если разрешено в настройках).':
    'Suitable Java {major} not found — it will be downloaded automatically on launch (if allowed in settings).',
  'Дополнительные аргументы JVM': 'Extra JVM arguments',
  'Например: -Dsun.java2d.opengl=true или -XX:+UseZGC':
    'For example: -Dsun.java2d.opengl=true or -XX:+UseZGC',
  'Мир, скриншоты, настройки игры и моды лежат в папке этой сборки.':
    'Worlds, screenshots, game settings and mods live in this instance folder.',
  'Удалить сборку': 'Delete instance',
  'Удалить сборку «{name}» вместе с мирами, модами и настройками?':
    'Delete instance "{name}" along with worlds, mods and settings?',
  'Настройки сборки сохранены': 'Instance settings saved',
  'Минимальный объём памяти не может превышать максимальный':
    'Minimum memory cannot exceed maximum memory',
  // Моды
  'Не удалось прочитать папку модов: {error}': 'Failed to read mods folder: {error}',
  'Подготовка «{name}»…': 'Preparing "{name}"…',
  '«{name}» установлен: {file}': '"{name}" installed: {file}',
  '«{name}» удалён ({count} файла)': '"{name}" removed ({count} files)',
  '«{name}» удалён': '"{name}" removed',
  'Поиск модов…': 'Search mods…',
  'Папка': 'Folder',
  'CurseForge требует API-ключ — добавьте его в настройках приложения.':
    'CurseForge requires an API key — add it in app settings.',
  'Файлы скачиваются с Modrinth и сразу попадают в папку сборки.':
    'Files are downloaded from Modrinth directly into the instance folder.',
  'Загрузка каталога {source}…': 'Loading {source} catalog…',
  'Ничего не найдено. Попробуйте изменить запрос или источник.':
    'Nothing found. Try changing the query or source.',
  'Без описания': 'No description',
  'В папке': 'Installed',
  'Версии': 'Versions',
  'Установить': 'Install',
  'Установка…': 'Installing…',
  'Удалить': 'Delete',
  'Выбрать другую версию файла': 'Choose another file version',
  'Обновить': 'Refresh',
  'Установленные моды': 'Installed mods',
  '{count} файлов в папке mods/': '{count} files in mods/',
  'Обновить все · {count}': 'Update all · {count}',
  'Проверить обновления': 'Check for updates',
  'Чтение папки модов…': 'Reading mods folder…',
  'Модов пока нет. Откройте вкладку «Моды» и установите что-нибудь из Modrinth или CurseForge.':
    'No mods yet. Open the "Mods" tab and install something from Modrinth or CurseForge.',
  'Вручную': 'Manual',
  'Отключён': 'Disabled',
  'Доступно обновление': 'Update available',
  'Отключить': 'Disable',
  'Включить': 'Enable',
  'Мод обновлён: {file}': 'Mod updated: {file}',
  'Удалить «{name}» из папки модов?': 'Remove "{name}" from the mods folder?',
  'Версии «{name}»': 'Versions of "{name}"',
  'Показаны только версии, совместимые с Minecraft {version} и {loader}.':
    'Only versions compatible with Minecraft {version} and {loader} are shown.',
  'Закрыть': 'Close',
  'Сейчас установлено: {version}': 'Currently installed: {version}',
  'Мод ещё не установлен': 'Mod is not installed yet',
  'Загрузка версий…': 'Loading versions…',
  'Нет совместимых версий для этой сборки.': 'No compatible versions for this instance.',
  'Установлена': 'Installed',
  'Переустановить': 'Reinstall',
  'Автор запретил стороннее скачивание': 'The author disabled third-party downloads',
  // Аккаунты
  'Аккаунты': 'Accounts',
  'Microsoft-аккаунт — для лицензионной игры, офлайн-ник — для локальных сборок.':
    'A Microsoft account is for licensed play; an offline nickname is for local instances.',
  'Сохранённые аккаунты': 'Saved accounts',
  'Аккаунтов пока нет. Добавьте Microsoft-аккаунт или офлайн-ник ниже.':
    'No accounts yet. Add a Microsoft account or an offline nickname below.',
  'Офлайн': 'Offline',
  'Активный': 'Active',
  'Выбрать': 'Select',
  'Удалить аккаунт': 'Delete account',
  'Удалить аккаунт «{name}»?': 'Delete account "{name}"?',
  'Активный аккаунт: {name}': 'Active account: {name}',
  'Аккаунт удалён': 'Account deleted',
  'Офлайн-аккаунт «{name}» добавлен': 'Offline account "{name}" added',
  'Вход через Microsoft выполнен': 'Signed in with Microsoft',
  'Вход через Microsoft': 'Sign in with Microsoft',
  'Используется device-code flow: откроется страница Microsoft, где нужно ввести код. Токены хранятся локально в accounts.json.':
    'Device-code flow is used: a Microsoft page opens where you enter the code. Tokens are stored locally in accounts.json.',
  'Укажите Azure Application (client) ID в настройках приложения — без него Microsoft-вход недоступен.':
    'Set the Azure Application (client) ID in app settings — Microsoft sign-in is unavailable without it.',
  'Открыть настройки': 'Open settings',
  'Откройте страницу и введите код:': 'Open the page and enter the code:',
  'Скопировано': 'Copied',
  'Копировать': 'Copy',
  'Открыть страницу Microsoft': 'Open Microsoft page',
  'Ожидание подтверждения… Код действует {minutes} мин.':
    'Waiting for confirmation… The code is valid for {minutes} min.',
  'Отменить вход': 'Cancel sign-in',
  'Ожидание входа в браузере…': 'Waiting for browser sign-in…',
  'Запрос кода…': 'Requesting code…',
  'Войти через Microsoft': 'Sign in with Microsoft',
  'Подходит для одиночной игры и серверов с online-mode=false. 3–16 символов: латиница, цифры, _.':
    'Works for singleplayer and servers with online-mode=false. 3–16 characters: letters, digits, _.',
  'Ник': 'Nickname',
  'Добавить': 'Add',
  'Введите ник': 'Enter a nickname',
  'Ник должен содержать 3–16 символов: латиница, цифры и подчёркивание':
    'Nickname must be 3–16 characters: letters, digits and underscore',
  // Ошибки аккаунтов
  'NO_ACCOUNT:Сначала добавьте аккаунт — нажмите на блок аккаунта в сайдбаре':
    'NO_ACCOUNT:Add an account first — click the account block in the sidebar',
  'NO_ACCOUNT:Аккаунт не найден — выберите или добавьте аккаунт':
    'NO_ACCOUNT:Account not found — select or add an account',
  'SESSION_EXPIRED:Сессия Microsoft истекла — войдите в аккаунт заново':
    'SESSION_EXPIRED:Microsoft session expired — sign in again',
  'SESSION_EXPIRED:Войдите в аккаунт заново': 'SESSION_EXPIRED:Sign in again',
  'SESSION_EXPIRED:{error}': 'SESSION_EXPIRED:{error}',
  'MICROSOFT_CLIENT_ID_REQUIRED:Укажите Azure Client ID в настройках приложения — без него вход через Microsoft невозможен.':
    'MICROSOFT_CLIENT_ID_REQUIRED:Set the Azure Client ID in app settings — Microsoft sign-in is impossible without it.',
  'Не удалось начать вход Microsoft: {error}': 'Failed to start Microsoft sign-in: {error}',
  'Вход через Microsoft отменён': 'Microsoft sign-in cancelled',
  'Вход отклонён в браузере': 'Sign-in was declined in the browser',
  'Код входа истёк — попробуйте снова': 'The sign-in code expired — try again',
  'Ошибка входа Microsoft: {error}': 'Microsoft sign-in error: {error}',
  'Время ожидания входа истекло': 'Sign-in timed out',
  'Не удалось авторизоваться в Xbox Live (код {status})':
    'Failed to authenticate with Xbox Live (code {status})',
  'У этого аккаунта Microsoft нет профиля Xbox — создайте его на minecraft.net':
    'This Microsoft account has no Xbox profile — create it at minecraft.net',
  'Детский аккаунт Microsoft требует добавления в семейную группу':
    'A child Microsoft account must be added to a family group',
  'Не удалось получить токен XSTS (код {code})': 'Failed to get XSTS token (code {code})',
  'Не удалось войти в Minecraft Services (код {status})':
    'Failed to sign in to Minecraft Services (code {status})',
  'У аккаунта Microsoft нет профиля Minecraft — игра не куплена или профиль не создан':
    'This Microsoft account has no Minecraft profile — the game is not owned or profile not created',
  'Не удалось получить профиль Minecraft (код {status})':
    'Failed to fetch Minecraft profile (code {status})',
  // Игровые ошибки и установка
  'Циклическая зависимость версий: {id}': 'Circular version dependency: {id}',
  'Подготовка версии Minecraft {version}…': 'Preparing Minecraft {version}…',
  'Mojang не публикует клиент для версии {version}': 'Mojang does not publish a client for {version}',
  'Скачивание клиента Minecraft {version}…': 'Downloading Minecraft {version} client…',
  'Скачивание библиотек…': 'Downloading libraries…',
  'Библиотеки {done} / {total}': 'Libraries {done} / {total}',
  'Проверка ресурсов Minecraft…': 'Checking Minecraft assets…',
  'Скачивание ресурсов… {percent}%': 'Downloading assets… {percent}%',
  'Версия {version} установлена': 'Version {version} installed',
  'Fabric не поддерживает Minecraft {version}': 'Fabric does not support Minecraft {version}',
  'Получение профиля Fabric…': 'Fetching Fabric profile…',
  'Библиотеки Fabric {done} / {total}': 'Fabric libraries {done} / {total}',
  '{loader} не поддерживает Minecraft {version}': '{loader} does not support Minecraft {version}',
  'Скачивание установщика {loader} {version}…': 'Downloading {loader} {version} installer…',
  'Установка {loader} (может занять несколько минут)…':
    'Installing {loader} (may take a few minutes)…',
  '{loader} установлен, но не удалось найти установленную версию в папке versions.':
    '{loader} installed, but the installed version was not found in the versions folder.',
  '{loader} {version} установлен': '{loader} {version} installed',
  'Установщик завершился с кодом {code}.\n{tail}': 'Installer exited with code {code}.\n{tail}',
  'Не найден client.jar для {version}. Пересоздайте сборку или проверьте установку.':
    'client.jar for {version} not found. Recreate the instance or check the installation.',
  'Проверка библиотек {done} / {total}': 'Checking libraries {done} / {total}',
  'Проверка ресурсов… {percent}%': 'Checking assets… {percent}%',
  'Запуск Minecraft…': 'Launching Minecraft…',
  'В версии {version} не указан mainClass': 'Version {version} has no mainClass',
  'Не удалось запустить Java: {error}': 'Failed to start Java: {error}',
  'Запуск: {loader} {version}, память {min}–{max} МБ':
    'Launch: {loader} {version}, memory {min}–{max} MB',
  'Ошибка процесса: {error}': 'Process error: {error}',
  'Процесс завершился с кодом {code}': 'Process exited with code {code}',
  '(сигнал {signal})': '(signal {signal})',
  '(код {code})': '(code {code})',
  // Настройки приложения
  'Общие параметры ClientCraft: язык, аккаунт Microsoft, Java, память и источники модов.':
    'General ClientCraft options: language, Microsoft account, Java, memory and mod sources.',
  'Интерфейс': 'Interface',
  'Язык интерфейса': 'Interface language',
  'По умолчанию определяется по локали системы.': 'Detected from the system locale by default.',
  'Аккаунт Microsoft': 'Microsoft account',
  'Создайте приложение в Azure Portal (Microsoft Entra ID → App registrations), включите «Allow public client flows» и вставьте Application (client) ID сюда. Redirect URI для device-code flow не требуется.':
    'Create an app in Azure Portal (Microsoft Entra ID → App registrations), enable "Allow public client flows" and paste the Application (client) ID here. No redirect URI is required for device-code flow.',
  'Формат: 00000000-0000-0000-0000-000000000000':
    'Format: 00000000-0000-0000-0000-000000000000',
  'Моды и загрузки': 'Mods and downloads',
  'Каналы версий влияют на поиск, список версий и проверку обновлений.':
    'Release channels affect search, version lists and update checks.',
  'CurseForge API-ключ': 'CurseForge API key',
  'Получите на console.curseforge.com — нужен для поиска и загрузки с CurseForge.':
    'Get one at console.curseforge.com — required for CurseForge search and downloads.',
  'Каналы обновлений': 'Update channels',
  'Релизы': 'Releases',
  'Беты': 'Betas',
  'Альфы': 'Alphas',
  'Стабильные версии модов.': 'Stable mod versions.',
  'Публичные тестовые сборки.': 'Public test builds.',
  'Ранние сборки, могут быть нестабильны.': 'Early builds, may be unstable.',
  'Память по умолчанию': 'Default memory',
  'Используется при создании новой сборки. Для каждой сборки можно задать своё значение.':
    'Used when creating a new instance. Each instance can override it.',
  'ClientCraft находит установленные JVM и может скачать Eclipse Temurin JDK в папку runtimes/.':
    'ClientCraft finds installed JVMs and can download Eclipse Temurin JDK into runtimes/.',
  'Java по умолчанию': 'Default Java',
  'Скачивать Java автоматически': 'Download Java automatically',
  'Скачивать Java автоматически, если нужной версии нет':
    'Download Java automatically when the required version is missing',
  'Пересканировать': 'Rescan',
  'Скачать Eclipse Temurin JDK {major}': 'Download Eclipse Temurin JDK {major}',
  'Подготовка Java…': 'Preparing Java…',
  'Java не найдена — ClientCraft скачает нужную версию автоматически при создании сборки.':
    'Java not found — ClientCraft will download the required version when creating an instance.',
  'Данные приложения': 'App data',
  'Настройки, аккаунты, версии, библиотеки, ресурсы и сборки хранятся в папке данных.':
    'Settings, accounts, versions, libraries, assets and instances are stored in the data folder.',
  'Открыть папку данных': 'Open data folder',
  'Настройки сохранены': 'Settings saved',
  'Проверка зависимостей…': 'Checking dependencies…',
  'Зависимости модов': 'Mod dependencies',
  'Для «{name}» требуются дополнительные моды.': '"{name}" requires additional mods.',
  'Для обновления «{name}» требуются дополнительные моды.':
    'Updating "{name}" requires additional mods.',
  'Для обновления выбранных модов требуются дополнительные моды.':
    'Updating the selected mods requires additional mods.',
  'ClientCraft может установить обязательные зависимости автоматически. Вы вправе отказаться — тогда будет установлен только сам мод, и он может не запуститься.':
    'ClientCraft can install required dependencies automatically. You may decline — only the mod itself will then be installed, and it may not launch.',
  'Установить зависимости ({count})': 'Install dependencies ({count})',
  'Установить без зависимостей': 'Install without dependencies',
  'Обновить с зависимостями ({count})': 'Update with dependencies ({count})',
  'Обновить все с зависимостями ({count})': 'Update all with dependencies ({count})',
  'Обновить без зависимостей': 'Update without dependencies',
  'Уже установленные зависимости в список не попадают.':
    'Already installed dependencies are not listed.',
  'Установка зависимости: {name}…': 'Installing dependency: {name}…',
  'Не удалось разрешить зависимость {id}: {error}':
    'Failed to resolve dependency {id}: {error}',
  '{count} модов': '{count} mods',
  'Неизвестно': 'Unknown',
  'Неизвестная ошибка': 'Unknown error'
}

const EN: Record<string, string> = { ...EN_BASE, ...EN_EXTRA }

/** Английские переводы для проверки покрытия (используется в тестах/скриптах). */
export const ENGLISH_DICTIONARY: Readonly<Record<string, string>> = EN

export function translate(
  language: Language,
  message: string,
  params?: Record<string, string | number>
): string {
  const template = language === 'ru' ? message : EN[message] ?? message
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match
  )
}
