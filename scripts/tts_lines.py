# Voices the jobs in scripts/tts_lines.json (from tts_lines_list.mjs) with
# Gemini 3.8 Flash-Lite TTS (gemini_tts.py) into game/audio/voicelines/<out> +
# its manifest.json (out: lines, story, sms, hints), with what each clip was
# made from in that folder's tts.json. Needs ffmpeg. Clips that are current
# (logged with an accepted model, see gemini_tts.ACCEPTED) are skipped; clips are
# loudness-matched to the story lines (-18 LUFS). Stops once the run's spend
# nears the budget, metered by gemini_tts.usage() (#462).
# Flash is never used again (ADR 0019). All takes go through the owner's LiteLLM gateway (#689).
#   python3 scripts/tts_lines.py [max_jobs] [--budget 2.5]
#   python3 scripts/tts_lines.py --dry-run             (only show what a run would record)
#   python3 scripts/tts_lines.py 12 --out proef        (a listen, no manifest of the game)
import json, os, re, sys, subprocess, urllib.error, wave, time
from concurrent.futures import ThreadPoolExecutor
# the dry run prints whole story lines (with ... and accents): keep them readable on a Windows console
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
import array
import gemini_tts
import voice_tailfix
from gemini_tts import usage, speak, tries, check, current, load_log, save_log, logged, say_of, configure, LANG, SAMPLE_RATE
REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
VL = os.path.join(REPO, 'game', 'audio', 'voicelines')
TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=stop_periods=-1:stop_duration=0.28:stop_threshold=-45dB,adelay=40,apad=pad_dur=0.12'
LUFS, TP = -18, -1.5
BATCH = int(os.environ.get('TTS_BATCH', '24'))  # kleiner = vaker loggen en het manifest wegschrijven
# logged with every clip; the second loudnorm pass uses the first pass's measurements
POST = f'ffmpeg -af {TRIM},loudnorm=I={LUFS}:TP={TP}:LRA=11:linear=true (two-pass),asetnsamples=n=1152 -ac 1 -ar 24000 -b:a 48k mp3'

args = [a for a in sys.argv[1:]]
# a dry run shows the jobs, the skipped clips and the lines still missing their Gronings spoken
# text, without asking for a key, without network and without writing a clip or a manifest
DRY = any(a in ('--dry', '--dry-run') for a in args)
args = [a for a in args if a not in ('--dry', '--dry-run')]
budget, OUT_DIR, JOBS = 2.5, None, os.path.join(REPO, 'scripts', 'tts_lines.json')
for flag in ['--budget', '--model', '--rpm', '--out', '--jobs']:
    if flag in args:
        i = args.index(flag)
        if i + 1 >= len(args): raise SystemExit(f'{flag} needs a value')
        value = args[i + 1]; del args[i:i + 2]
        if flag == '--budget': budget = float(value)
        elif flag == '--model': configure(model=value)
        elif flag == '--rpm': configure(rpm=float(value))
        elif flag == '--out': OUT_DIR = value  # a scratch folder for a listen (a proef, not a manifest)
        else: JOBS = os.path.join(REPO, value)


def probe(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout)


def encode(wav, dst):
    trimmed = wav[:-4] + '.trim.wav'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-af', TRIM, trimmed], check=True)
    # two-pass loudnorm, linear gain so short barks are not pumped
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', trimmed, '-af', f'loudnorm=I={LUFS}:TP={TP}:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    m = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
    ln = f"loudnorm=I={LUFS}:TP={TP}:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', trimmed, '-af', ln + ',asetnsamples=n=1152:p=0', '-ac', '1', '-ar', '24000', '-b:a', '48k', dst], check=True)
    # de mp3-encoder schiet soms over de grens van loudnorm heen (G31: 3 van 24 Tammo-clips op -0,4 tot 0 dBTP):
    # boven -1 dBTP gaat de laatste stap opnieuw, met precies zoveel minder versterking
    tp = true_peak(dst)
    if tp > -1.0:
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', trimmed, '-af', ln + f',volume={-1.5 - tp:.2f}dB,asetnsamples=n=1152:p=0', '-ac', '1', '-ar', '24000', '-b:a', '48k', dst], check=True)
    os.remove(trimmed)


def true_peak(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    m = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', out)
    return float(m[-1]) if m and m[-1] != '-inf' else -99.0


def job(l):
    dst = f"{VL}/{l['out']}/{l['file']}"
    if current(logs[l['out']], l['key'], dst, l.get('lang', LANG)):
        return l, 'skip', probe(dst), None
    try:
        say = say_of(l)
    except KeyError:
        # without the Gronings spoken text the take would be Dutch: leave it for a later round
        return l, 'GEBLOKKEERD geen Groningse spreektekst', None, None
    os.makedirs(os.path.dirname(dst), exist_ok=True)

    def take(style):
        wav = dst[:-4] + '.tmp.wav'
        pcm = speak(l['voice'], say, style)
        check(pcm, say)
        # de TTS laat een plof aan het begin en een ruisstoot aan het einde staan (voice_tailfix.py): eraf voor het trimmen en loudnorm
        raw = array.array('h'); raw.frombytes(pcm[:len(pcm) // 2 * 2])
        pcm = voice_tailfix.fix_pcm(raw)[0].tobytes()
        with wave.open(wav, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SAMPLE_RATE); w.writeframes(pcm)
        encode(wav, dst)
        os.remove(wav)

    err = None
    for attempt, style in enumerate(tries(l)):
        try:
            take(style)
            return l, 'ok' if attempt == 0 else 'ok-fallback', probe(dst), style
        except urllib.error.HTTPError as e:
            body = e.read()
            err = f'HTTP {e.code} {body[:160]!r}'
            # de gateway zegt hoe lang de cooldown duurt ("Try again in 300 seconds"): wacht die tijd plus 10 s
            cool = re.search(rb'in (\d+) seconds', body)
            # a rate limit is not a reason to change the style: wait and ask again
            for wait in (([int(cool.group(1)) + 10] * 2 if cool else [15, 30, 60, 90]) if e.code == 429 else []):
                time.sleep(wait)
                try:
                    take(style)
                    return l, 'ok-retry', probe(dst), style
                except gemini_tts.QuotaExhausted:
                    raise
                except Exception as again:
                    err = repr(again)[:160]
        except gemini_tts.QuotaExhausted:
            raise  # the daily limit is gone: the run stops, see the batch loop
        except Exception as e:
            err = repr(e)[:160]
        time.sleep(1)
    return l, 'FAIL ' + err, None, None


lines = json.load(open(JOBS, encoding='utf-8'))
if OUT_DIR:
    # a proef writes its clips to a scratch folder: no manifest of the game is touched
    for l in lines: l['out'] = OUT_DIR
if args:
    lines = lines[:int(args[0])]
mans, logs, ordered = {}, {}, set()
for out in sorted({l['out'] for l in lines}):
    p = f'{VL}/{out}/manifest.json'
    if not DRY:
        os.makedirs(os.path.dirname(p), exist_ok=True)
    mans[out] = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    logs[out] = load_log(os.path.dirname(p))
    # story/ keeps its hand-made mission order; the generated ones stay sorted
    if list(mans[out]) == sorted(mans[out]):
        ordered.add(out)
if DRY:
    # a dry run touches nothing: no key, no network, no clip, no manifest. It shows what a real run
    # would record, what it would skip (already recorded) and which lines still miss their Gronings
    # spoken text, with a rough estimate of the audio length and the price (#462).
    todo, skipped, blocked = [], 0, []
    for l in lines:
        dst = f"{VL}/{l['out']}/{l['file']}"
        if current(logs[l['out']], l['key'], dst, l.get('lang', LANG)):
            skipped += 1
            continue
        try:
            say_of(l)
        except KeyError:
            blocked.append(l)
            continue
        todo.append(l)
    base = gemini_tts.CURRENT.split('/')[-1]
    rate = gemini_tts.AUDIO_TPS * gemini_tts.PRICE.get(base, 6.0) / 1e6
    secs = sum(len(say_of(l)) / 14.0 + 0.6 for l in todo)
    print(f'droogloop: {len(todo)} opdrachten, {skipped} al ingesproken, {len(blocked)} zonder Groningse spreektekst')
    for l in todo:
        print(f"  [{l['out']}] {l['speaker']} ({l.get('voice', '?')}, {l.get('lang', LANG)}): {l['text']}")
    for l in blocked:
        print(f"  GEBLOKKEERD [{l['out']}] {l['speaker']}: {l['text']}")
    print(f'geschat: {secs:.0f} s audio, ${secs * rate:.3f} via {gemini_tts.PROVIDER} ({gemini_tts.CURRENT}), budget ${budget:.2f}')
    print('een echte run schrijft de clips naar game/audio/voicelines/ en werkt daar de manifesten en tts.json-logs bij.')
    print('niets opgenomen en niets geschreven; draai zonder --dry-run om echt op te nemen.')
    sys.exit(0)
u0 = usage()
print(f'{len(lines)} jobs via {gemini_tts.PROVIDER} ({gemini_tts.CURRENT}), budget ${budget:.2f}' + (f', out {OUT_DIR}' if OUT_DIR else ''))
failed = []
with ThreadPoolExecutor(max(1, int(os.environ.get('TTS_CONCURRENCY', '2')))) as ex:
    for b in range(0, len(lines), BATCH):
        spent = usage() - u0
        if spent > budget:
            print(f'budget reached (${spent:.4f}), stopping with {len(lines) - b} jobs left')
            break
        stop = ''
        try:
            for l, st, dur, style in ex.map(job, lines[b:b + BATCH]):
                print(st, l['file'], f'{dur:.2f}s' if dur else '')
                if dur:
                    mans[l['out']][l['key']] = {'src': l['file'], 'dur': round(dur, 2)}
                    if style is not None:
                        logs[l['out']][l['key']] = logged(l, l['file'], style, POST)
                else:
                    failed.append(l['file'])
        except gemini_tts.QuotaExhausted as e:
            stop = str(e)
        for out, man in mans.items():
            json.dump(dict(sorted(man.items())) if out in ordered else man, open(f'{VL}/{out}/manifest.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
            save_log(f'{VL}/{out}', logs[out])
        if stop:
            print('gestopt: ' + stop)
            print(f'{len(lines) - b} regels blijven liggen; de teller van AI Studio reset vanzelf.')
            break
time.sleep(3)
print(f'spent ${usage() - u0:.4f} via {gemini_tts.PROVIDER}')
for f in failed:
    print('missing:', f)

