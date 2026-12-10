# blad.sh <map> <uit.jpg> [kol] [breedte]: contactblad van alle png/jpg in een map
d="$1"; uit="$2"; kol="${3:-3}"; br="${4:-640}"; tmp="$d/_blad"; mkdir -p "$tmp"; i=0
for f in "$d"/*.png "$d"/*.jpg; do [ -f "$f" ] || continue; cp "$f" "$tmp/$(printf %03d $i).${f##*.}"; i=$((i+1)); done
ext=png; ls "$tmp"/000.jpg >/dev/null 2>&1 && ext=jpg
rij=$(( (i + kol - 1) / kol ))
ffmpeg -loglevel error -y -i "$tmp/%03d.$ext" -vf "scale=$br:-1,tile=${kol}x${rij}" -frames:v 1 -q:v 4 "$uit"
rm -r "$tmp"
