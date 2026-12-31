#!/bin/zsh -il
# Двойной щелчок в Finder включает «Пульт». Закроете это окно, и он выключится. Выключится «Пульт», и окно закроется само.
cd "${0:A:h}" || exit 1

# Закрывает только своё окно Терминала. Номер окна узнаём сейчас, а закрываем, когда оболочка в нём закончит работу:
# иначе Терминал спросит, прервать ли её. Запустили команду руками из своего окна, оболочка в нём живёт дальше, и окно остаётся.
bye() {
  (( said++ )) && return 0
  [[ $TERM_PROGRAM == Apple_Terminal && -n $TTY ]] || return 0
  local win=$(osascript - "$TTY" 2>/dev/null <<'END'
on run {mine}
  if application "Terminal" is not running then return ""
  with timeout of 5 seconds
    tell application "Terminal"
      repeat with w in windows
        try
          if (count of tabs of w) is 1 and tty of tab 1 of w is mine then return id of w
        end try
      end repeat
    end tell
  end timeout
  return ""
end run
END
)
  [[ $win == <-> ]] || return 0
  node -e '
    const { spawn } = require("child_process");
    const wait = "for i in {1..50}; do kill -0 $1 2>/dev/null || { sleep 0.3; exec osascript -e \"if application \\\"Terminal\\\" is running then tell application \\\"Terminal\\\" to close (every window whose id is $2)\"; }; sleep 0.1; done";
    spawn("/bin/zsh", ["-fc", wait, "pult-bye", ...process.argv.slice(1)], { detached: true, stdio: "ignore" }).unref();
  ' $PPID $win 2>/dev/null
  return 0
}
said=0
zshexit_functions+=(bye) # при exit внутри функции zsh это пропускает, поэтому stay зовёт bye сама

stay() { echo; read -k 1 "?$1 Нажмите любую клавишу."; bye; exit 1 }
command -v node >/dev/null || stay 'Нужен Node.js 22 или новее: https://nodejs.org.'
[[ -d node_modules ]] || npm install || stay 'Не получилось скачать то, что нужно «Пульту». Проверьте интернет.'
node server/index.js "$@"
code=$?
# Больше 128: «Пульт» завершили принудительно. Остальное значит, что он сломался сам, тогда причину надо прочитать.
(( code == 0 || code > 128 )) || stay '«Пульт» остановился из-за ошибки, причина выше.'
exit 0
