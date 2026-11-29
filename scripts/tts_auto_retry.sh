#!/bin/bash
# Automatic TTS retry loop with intermediate commits
# Usage: TTS_JSON=path TTS_OUT=subdir TTS_TOTAL=N ./scripts/tts_auto_retry.sh

set -e

WORKTREE="C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/tts-nul-29-11"
cd "$WORKTREE"

export GDE_ENV=C:/Users/abuis/GIT/GDE-Groningen/.env
export TTS_CONCURRENCY=1
PYTHON=C:/Users/abuis/AppData/Local/hermes/hermes-agent/venv/Scripts/python.exe

if [ -z "$TTS_JSON" ] || [ -z "$TTS_OUT" ] || [ -z "$TTS_TOTAL" ]; then
  echo "ERROR: Set TTS_JSON, TTS_OUT, and TTS_TOTAL"
  exit 1
fi

MANIFEST="game/audio/voicelines/$TTS_OUT/manifest.json"
LAST_COMMIT=0

echo "=== TTS AUTO RETRY LOOP ==="
echo "JSON: $TTS_JSON"
echo "Output: $TTS_OUT"
echo "Target: $TTS_TOTAL clips"
echo ""

for RUN in {1..50}; do
  echo "=== RUN $RUN at $(date +%H:%M:%S) ==="

  # Run TTS
  $PYTHON scripts/tts_extra.py 2>&1 | tee /tmp/tts_run_${RUN}.log | grep -E "(^ok|^skip|^FAIL|Spent:)" | tail -10

  # Count done clips from this specific list
  DONE=$(node -e "
    try {
      const manifest = require('./$MANIFEST');
      const jobs = require('./$TTS_JSON');
      const jobsList = Array.isArray(jobs) ? jobs : (jobs.jobs || []);
      let done = 0;
      jobsList.forEach(job => {
        const key = job.speaker + '|' + job.text;
        if (manifest[key]) done++;
      });
      console.log(done);
    } catch(e) {
      console.log(0);
    }
  " 2>/dev/null || echo 0)

  echo "Progress: $DONE / $TTS_TOTAL clips"

  # Commit every 25 clips
  if [ $((DONE - LAST_COMMIT)) -ge 25 ]; then
    echo "Committing..."
    git add "game/audio/voicelines/$TTS_OUT"/*.mp3 "game/audio/voicelines/$TTS_OUT"/*.json 2>/dev/null || true
    git commit -m "TTS $TTS_OUT: $DONE van $TTS_TOTAL clips

Refs #1370
Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>" || true
    LAST_COMMIT=$DONE
  fi

  # Check if done
  if [ "$DONE" -ge "$TTS_TOTAL" ]; then
    echo "=== ALL DONE ==="
    git add "game/audio/voicelines/$TTS_OUT"/*.mp3 "game/audio/voicelines/$TTS_OUT"/*.json 2>/dev/null || true
    git commit -m "TTS $TTS_OUT: voltooid ($TTS_TOTAL clips)

Refs #1370
Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>" || true
    exit 0
  fi

  # Wait
  if [ $RUN -lt 50 ]; then
    sleep 120
  fi
done

echo "=== MAX RUNS ==="
echo "Final: $DONE / $TTS_TOTAL"
exit 1
