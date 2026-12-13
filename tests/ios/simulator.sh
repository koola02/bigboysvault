# the real Safari of iPhones and iPads, in Apple's own simulators
xcrun simctl list devices available | grep -E "iPhone|iPad" | head -30
for want in "iPhone" "iPad"; do
  id=$(xcrun simctl list devices available | grep "$want" | head -1 | grep -oE "[0-9A-F-]{36}"); [ -z "$id" ] && continue
  echo "== simulator $want $id"; xcrun simctl boot "$id"; xcrun simctl bootstatus "$id" -b > /dev/null 2>&1; xcrun simctl openurl "$id" "http://127.0.0.1:3901/arcade/draft-game"; sleep 100; xcrun simctl io "$id" screenshot "out/sim_$want.png"; xcrun simctl openurl "$id" "http://127.0.0.1:3901/arcade/draft-game?field"; sleep 90; xcrun simctl io "$id" screenshot "out/sim_${want}_field.png"; xcrun simctl shutdown "$id"
done
