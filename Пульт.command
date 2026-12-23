#!/bin/zsh -il
# Двойной щелчок в Finder включает «Пульт». Закроете это окно, и он выключится.
cd "${0:A:h}" || exit 1
stay() { echo; read -k 1 "?$1 Нажмите любую клавишу."; exit 1 }
command -v node >/dev/null || stay 'Нужен Node.js 22 или новее: https://nodejs.org.'
[[ -d node_modules ]] || npm install || stay 'Не получилось скачать то, что нужно «Пульту». Проверьте интернет.'
npm start -- "$@" || stay '«Пульт» не запустился, причина выше.'
