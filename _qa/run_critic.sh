W='C:\Users\abuis\GIT\GDE-Groningen\.claude\worktrees\agent-ae18073f807d75715'
export TEMP="$W\_qa\tmp" TMP="$W\_qa\tmp"
node scripts/ui_critic/render.mjs --out="$W\_qa\uikritiek2" "$@"
