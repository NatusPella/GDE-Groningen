cd /c/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/agent-ae18073f807d75715
until grep -q "klaar: exit" _qa/hl-scenesB/run.log; do sleep 5; done
bash _qa/hl.sh wereld --modus=lijst --lijst=scripts/qa/hertest_lijst_23-11.json --groep=wereld,reis --limiet-min=30 > _qa/wereld.out 2>&1
bash _qa/hl.sh scenesC --modus=scenes --only=1171,1019 --limiet-min=15 > _qa/scenesC.out 2>&1
bash _qa/hl.sh sd --modus=scenes --only=952,1075,1079,1141,1053 --formaat=1280x720 --limiet-min=15 > _qa/sd.out 2>&1
bash _qa/hl.sh cutscene --modus=cutscene --only=M04.outro,M05.intro,M06.0,M14.intro,M14.outro,M15.outro,M19.intro,M23.intro,M26.intro --limiet-min=30 > _qa/cutscene.out 2>&1
echo ALLES KLAAR
