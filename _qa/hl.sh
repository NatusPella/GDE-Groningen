W='C:\Users\abuis\GIT\GDE-Groningen\.claude\worktrees\agent-ae18073f807d75715'
export GDE_STAD_CACHE_DIR='C:\Users\abuis\gde-cache\stad'
export ELECTRON_EXE='C:\Users\abuis\GIT\GDE-Groningen\desktop\node_modules\electron\dist\electron.exe'
naam="$1"; shift
node scripts/qa/hertest_lijst.mjs --out="$W\_qa\hl-$naam" --game-dir='C:\Users\abuis\gde-qa\hertest-23-11\stage\game' "$@"
echo "exit $?"
