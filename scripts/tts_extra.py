# Generic TTS runner for extra voice lines. Uses gemini_tts.py to voice lines
# from a JSON file into an output directory. Reuses the same logic as tts_sidejobs.py.
#
# Usage:
#   TTS_JSON=scripts/tts_dayroutine.json TTS_OUT=dayroutine TTS_PROVIDER=openrouter python3 scripts/tts_extra.py
#
# Environment variables:
#   TTS_JSON: Path to JSON file with voice lines (required)
#   TTS_OUT: Subdirectory under game/audio/voicelines/ (default: 'jobs')
#   TTS_PROVIDER: Provider to use: 'litellm' (default) or 'openrouter' (#1370, 29-11)
#   TTS_CONCURRENCY: Number of concurrent threads (default: 8)
#   GDE_ENV: Path to .env file with API key (optional, for local development)

import json, os, sys, subprocess, urllib.error, wave, time
from concurrent.futures import ThreadPoolExecutor
from gemini_tts import usage, speak, tries, check, current, load_log, save_log, logged, say_of, SAMPLE_RATE, LANG, configure

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
TTS_JSON = os.environ.get('TTS_JSON')
TTS_OUT_SUBDIR = os.environ.get('TTS_OUT', 'jobs')
TTS_PROVIDER = os.environ.get('TTS_PROVIDER', 'litellm')
TTS_CONCURRENCY = int(os.environ.get('TTS_CONCURRENCY', '8'))

if not TTS_JSON:
    print('ERROR: TTS_JSON environment variable required')
    print('Usage: TTS_JSON=scripts/tts_file.json TTS_OUT=subdir TTS_PROVIDER=openrouter python3 scripts/tts_extra.py')
    sys.exit(1)

# Configure gemini_tts provider
configure(provider=TTS_PROVIDER)

if not os.path.exists(TTS_JSON):
    print(f'ERROR: TTS_JSON file not found: {TTS_JSON}')
    sys.exit(1)

OUT = os.path.join(REPO, 'game', 'audio', 'voicelines', TTS_OUT_SUBDIR)
os.makedirs(OUT, exist_ok=True)

TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=stop_periods=-1:stop_duration=0.28:stop_threshold=-45dB,adelay=40,apad=pad_dur=0.12,asetnsamples=n=1152:p=0'
RADIO = 'highpass=f=320,lowpass=f=3400,acompressor=threshold=-18dB:ratio=4,volume=1.6,alimiter=limit=0.85,'


def post(l):
    return f"ffmpeg -af {(RADIO if l.get('radio') else '') + TRIM} -ac 1 -ar 24000 -b:a 48k mp3"


def job(l):
    # Generate filename from speaker|text hash if not provided
    if not l.get('file'):
        import hashlib
        h = hashlib.md5(f"{l['speaker']}|{l['text']}".encode()).hexdigest()[:8]
        l['file'] = f"{l['speaker'].replace(' ', '_')}_{h}.mp3"

    dst = f"{OUT}/{l['file']}"
    # the language is part of "current": a Tessa take made in Gronings is re-recorded in Dutch (#924)
    if current(log, f"{l['speaker']}|{l['text']}", dst, l.get('lang', LANG)):
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst], capture_output=True, text=True).stdout)
        return l, 'skip', dur, None
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    err = None
    for attempt, style in enumerate(tries(l)):
        try:
            wav = dst[:-4] + '.tmp.wav'
            say = say_of(l)
            pcm = speak(l['voice'], say, style)
            check(pcm, say, 1.2)
            with wave.open(wav, 'wb') as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(SAMPLE_RATE); w.writeframes(pcm)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-af', (RADIO if l.get('radio') else '') + TRIM, '-ac', '1', '-ar', '24000', '-b:a', '48k', dst], check=True)
            os.remove(wav)
            dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst], capture_output=True, text=True).stdout)
            return l, 'ok' if attempt == 0 else 'ok-fallback', dur, style
        except urllib.error.HTTPError as e:
            err = f'HTTP {e.code} {e.read()[:160]!r}'
        except Exception as e:
            err = repr(e)[:160]
        time.sleep(1)
    return l, 'FAIL ' + err, None, None


print(f'Loading lines from {TTS_JSON}')
print(f'Output directory: {OUT}')
print(f'Concurrency: {TTS_CONCURRENCY}')
print('')

with open(TTS_JSON, encoding='utf-8') as f:
    data = json.load(f)
    # Support both array format and {jobs: [...]} format
    lines = data if isinstance(data, list) else data.get('jobs', [])

if not lines:
    print('ERROR: No lines found in JSON')
    sys.exit(1)

print(f'Found {len(lines)} lines to process')

man_path = f'{OUT}/manifest.json'
man = json.load(open(man_path, encoding='utf-8')) if os.path.exists(man_path) else {}
log = load_log(OUT)
u0 = usage()
res = []

with ThreadPoolExecutor(TTS_CONCURRENCY) as ex:
    for l, st, dur, style in ex.map(job, lines):
        print(st, l.get('file', '?'), f'{dur:.2f}s' if dur else '')
        res.append((l, st, dur, style))

u1 = usage()
spent = u1 - u0
print('')
print(f'=== SUMMARY ===')
print(f'Total lines: {len(lines)}')
print(f'OK: {sum(1 for _, st, _, _ in res if st.startswith("ok"))}')
print(f'Skip: {sum(1 for _, st, _, _ in res if st == "skip")}')
print(f'FAIL: {sum(1 for _, st, _, _ in res if st.startswith("FAIL"))}')
print(f'Spent: ${spent:.4f}')
print('')

for l, st, dur, style in res:
    if dur:
        man[f"{l['speaker']}|{l['text']}"] = {'src': l['file'], 'dur': round(dur, 2)}
    if style is not None:
        log[f"{l['speaker']}|{l['text']}"] = logged(l, l['file'], style, post(l))

json.dump(man, open(man_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
save_log(OUT, log)

failed = [(l, st) for l, st, d, _ in res if not d]
if failed:
    print('MISSING clips:')
    for l, st in failed:
        print(f'  {st}: {l.get("file", "?")} | {l["speaker"]} | {l["text"][:50]}')
