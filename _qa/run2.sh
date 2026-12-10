cd /c/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/agent-ae18073f807d75715
W='C:\Users\abuis\GIT\GDE-Groningen\.claude\worktrees\agent-ae18073f807d75715'
export GDE_STAD_CACHE_DIR='C:\Users\abuis\gde-cache\stad'
export ELECTRON_EXE='C:\Users\abuis\GIT\GDE-Groningen\desktop\node_modules\electron\dist\electron.exe'
G='C:\Users\abuis\gde-qa\hertest-24-11\stage\game'
r() { naam="$1"; shift; node _qa/wacht.mjs; node scripts/qa/hertest_lijst.mjs --out="$W\\_qa\\h2-$naam" --game-dir="$G" "$@" > "_qa/h2-$naam.out" 2>&1; echo "$naam exit $?"; }
r menu --modus=lijst --lijst=scripts/qa/hertest_lijst_24-11.json --groep=menu --ontgrendel --limiet-min=20
r wereld --modus=lijst --lijst=scripts/qa/hertest_lijst_24-11.json --groep=wereld --limiet-min=25
r scenesA --modus=scenes --only=990,996,999,1001,1081,1110,1122,1173 --limiet-min=20
r scenesB --modus=scenes --only=917,919,953,981,1030,1057,1077 --limiet-min=30
r scenesC --modus=scenes --only=1171 --limiet-min=10
r sd --modus=scenes --only=1079,1141 --formaat=1280x720 --limiet-min=10
r cutscene --modus=cutscene --only=M04.outro,M14.outro --limiet-min=15
echo ALLES KLAAR
