#!/bin/zsh -il
# Двойной щелчок в Finder: ключ Fish Audio для диктора в играх. Ключ остаётся на этом компьютере.
cd "${0:A:h}" || exit 1
stay() { echo; read -sk 1 "?$1 Нажмите любую клавишу."; echo }
command -v node >/dev/null || { stay 'Нужен Node.js 22 или новее: https://nodejs.org.'; exit 1 }
node tools/voice.js || { stay 'Не получилось, причина выше.'; exit 1 }
stay 'Окно можно закрыть.'
