# Safari in Apple's own simulator, and how much memory its page and its graphics keep, as iOS counts it, at every step of the way
id=$(xcrun simctl list devices available | grep "$1" | head -1 | grep -oE "[0-9A-F-]{36}"); xcrun simctl list devices available | grep "$id"
xcrun simctl boot "$id"; xcrun simctl bootstatus "$id" -b > /dev/null 2>&1; echo none > out/stage
xcrun simctl openurl "$id" "http://127.0.0.1:3901/arcade/draft-game"
mb() { sudo footprint -p "$1" 2>/dev/null | awk '/phys_footprint:/ {v=$2; u=$3} /phys_footprint_peak:/ {p=$2; q=$3} END {printf "%s %s (most %s %s)", v, u, p, q}'; }
was=""; for i in $(seq 420); do
  st=$(cat out/stage)
  if [ "$st" != "$was" ]; then
    for k in WebContent GPU; do for p in $(pgrep -f "com.apple.WebKit.$k"); do echo "$(date +%T) $st $k $p $(mb $p)"; done; done
    if [[ "$st" =~ ^(lobby40|battle1b|back1b|battle3b|back3b)$ ]]; then for k in WebContent GPU; do for p in $(pgrep -f "com.apple.WebKit.$k"); do { echo "##### $st $k $p"; sudo footprint -p $p 2>&1 | head -45; } >> out/detail.txt; done; done; xcrun simctl io "$id" screenshot "out/$st.png" 2>/dev/null; fi
    was="$st"; [ "$st" = over ] && break
  fi; sleep 1; done
grep -vE "stage \|" out/says.log | head -20
