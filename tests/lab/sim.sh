# Safari in Apple's own simulator, and how much memory its page and its graphics keep, as iOS counts it, at every step of the way; then its page is killed, as a full phone does, and what comes back is looked at
t() { perl -e 'alarm shift; exec @ARGV' "$@"; }
id=$(xcrun simctl list devices available | grep "$1" | head -1 | grep -oE "[0-9A-F-]{36}"); xcrun simctl list devices available | grep "$id"
xcrun simctl boot "$id"; t 400 xcrun simctl bootstatus "$id" -b > /dev/null 2>&1; echo none > out/stage
for n in 1 2 3; do t 60 xcrun simctl openurl "$id" "http://127.0.0.1:3901/arcade/draft-game"; for i in $(seq 60); do grep -q loaded out/says.log && break 2; sleep 1; done; done
mb() { t 20 sudo footprint -p "$1" 2>/dev/null | awk '/phys_footprint:/ {v=$2} /phys_footprint_peak:/ {p=$2} END {printf "%s most %s", v, p}'; }
page() { ps -axo pid,rss,command | grep "com.apple.WebKit.WebContent" | grep -v grep | sort -k2 -n | tail -1 | awk '{print $1}'; }
chip() { pgrep -f "com.apple.WebKit.GPU" | head -1; }
was=""; for i in $(seq 600); do
  st=$(cat out/stage)
  if [ "$st" != "$was" ]; then
    echo "MB $st | page $(mb $(page)) | graphics $(mb $(chip))"
    case "$st" in lobby40|battle1b|all_tried|battle_last) { echo "##### $st"; t 20 sudo footprint -p $(page) 2>&1 | head -20; } >> out/detail.txt; t 20 xcrun simctl io "$id" screenshot "out/$st.png" 2>/dev/null;; esac
    was="$st"; [ "$st" = over ] && break
  fi; sleep 1; done
echo "== what the page said"; grep -vE "stage \|" out/says.log | cut -c1-300 | head -20
for n in 1 2 3; do
  b=$(grep -c loaded out/says.log); sleep 5; p=$(page); echo "== killed the page ($p), time $n"; sudo kill -9 $p; for i in $(seq 40); do [ $(grep -c loaded out/says.log) -gt $b ] && break; sleep 1; done
  [ $(grep -c loaded out/says.log) -gt $b ] && echo "came back by itself" || { echo "did not come back; opened again"; t 60 xcrun simctl openurl "$id" "http://127.0.0.1:3901/arcade/draft-game"; }
  sleep 45; echo "MB lobby after | page $(mb $(page)) | graphics $(mb $(chip))"; t 20 xcrun simctl io "$id" screenshot "out/after$n.png" 2>/dev/null
done
echo "== the record"; curl -s http://127.0.0.1:3901/arcade/draft-game/phone | head -c 3000
