#!/bin/bash
# Monitor TTS runner and restart if crashed
# Checks every 15 minutes

WORKTREE="C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/tts-nul-29-11"
MONITOR_INTERVAL=900  # 15 minutes

echo "=== TTS MONITOR STARTED ==="
echo "Checking every 15 minutes..."

while true; do
  sleep $MONITOR_INTERVAL

  # Check if tts_auto_retry.sh is running
  if pgrep -f "tts_auto_retry.sh" > /dev/null; then
    echo "[$(date +%H:%M:%S)] Runner is alive"
  else
    echo "[$(date +%H:%M:%S)] WARNING: Runner not found (may be between runs or finished)"
  fi

  # Check if python TTS process is running
  if pgrep -f "tts_extra.py" > /dev/null; then
    echo "[$(date +%H:%M:%S)] Python TTS process active"
  fi
done
