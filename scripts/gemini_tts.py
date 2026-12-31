# Shared Gemini 3.8 TTS call for the tts_*.py voice scripts. One transport: OpenRouter (owner 30-12,
# ADR 0019), paid from the OpenRouter balance. Gemini Flash-Lite-TTS; if lite hits a rate limit (429),
# that one clip falls back to Flash-TTS (owner's decision 29-11).
# New clips are recorded with gemini-3.8-flash-lite-tts. The owner decided on 25-10 that lite is good
# enough and that Flash is not used any more (ADR 0019, #462), updated 29-11: Flash is allowed as
# fallback when Lite hits rate limit. Clips of the Flash era stay accepted, so nothing is re-recorded.
# 3.8 reads `input` verbatim, so the delivery (character, emotion, accent) goes in
# speech_metadata.style; it is not billed. Inline vocal tags like <sigh> or <short pause> may stay in
# the text.
#
# What is spoken is Gronings: scripts/gronings_spoken.json maps each line as the
# game shows it (the key text) to its spoken Gronings spelling; the subtitles
# stay as they are. A job with lang 'own' (Frisian characters, foreign
# tourists) is spoken as written.
#
# Every voicelines folder keeps a tts.json next to its manifest.json, keyed
# the same ("<speaker>|<text>", the text as shown): exactly how each clip was
# made - file, model, voice, the input sent, the style, the post-processing
# and the date. The game never loads it.
import datetime, io, json, os, re, sys, threading, time, urllib.error, urllib.request

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# GDE_ENV points at a .env outside this checkout (an agent works in a worktree, the key lives in the
# main clone); the file is read, never printed.
ENV = os.environ.get('GDE_ENV') or next((p for p in [os.path.join(REPO, '.env'), os.path.join(REPO, '..', '..', '..', '.env')] if os.path.exists(p)), None)
ENDPOINT = 'https://openrouter.ai/api/v1/audio/speech'
PROVIDER = 'openrouter'   # logged with every clip as `via`; older clips may say litellm
# only these two model ids are ever sent (owner 29-11): Lite, and Flash as the 429 fallback
MODELS = ('google/gemini-3.8-flash-lite-tts', 'google/gemini-3.8-flash-tts')
MODEL = 'google/gemini-3.8-flash-lite-tts'
# the models a recording may have been made with: a clip with one of these is never re-recorded, so
# the 3011 clips of the Flash era stay as they are (OpenRouter ids are history, not a route back)
ACCEPTED = (MODEL, 'google/gemini-3.8-flash-lite-tts', 'google/gemini-3.8-flash-tts', 'gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts')
# never record with these again; the owner said so on 25-10 (ADR 0019)
FLASH = ('google/gemini-3.8-flash-tts', 'gemini-3.8-flash-tts')
# gemini-3.8 tts: 25 audio tokens per second; output price per 1M tokens through 31-12-2026
# (ai.google.dev/gemini-api/docs/pricing). Input text is a rounding error next to the audio.
AUDIO_TPS, PRICE = 25, {'gemini-3.8-flash-tts': 9.0, 'gemini-3.8-flash-lite-tts': 6.0}
# #775: de route levert 16-bit mono PCM en meldt de sample-rate niet in de response. Deze ene
# aanname is de bron voor de kosten-terugval hier en voor de golf-header in de tts_*.py-scripts
# (die `SAMPLE_RATE` hieruit horen te halen). Klopt de rate ooit niet, pas hem dan hier aan.
SAMPLE_RATE = 24000
BYTES_PER_SECOND = SAMPLE_RATE * 2  # 16-bit mono
CURRENT = MODEL
# the model that really voiced the last clip of this thread: a Flash fallback on a 429 is for that clip only and must not change CURRENT (ADR 0019)
_USED = threading.local()
# same as tts_cast.mjs TTS_LANG; a clip logged with another lang is re-recorded
LANG = 'gro'
# 0 turns the local pause off.
RPM = 0
_RATE_LOCK, _LAST_CALL = threading.Lock(), [0.0]
_SPENT = 0.0  # dollars spent in this run, estimated from the audio length
_KEY = []
_SPOKEN = None


def configure(model=None, rpm=None):
    """Picks the model and the request rate for new clips (one run, one model).

    Flash is never a first choice: it is only the fallback when Lite hits a rate limit (owner 29-11).
    """
    global CURRENT, RPM
    CURRENT = model or MODEL
    if CURRENT in FLASH:
        raise SystemExit(f'{CURRENT} is Flash: de eigenaar wil sinds 25-10 geen Flash meer (ADR 0019, #462). '
                         f'Flash is alleen de terugval bij een rate limit van Lite.')
    if CURRENT not in MODELS:
        raise SystemExit(f'model {CURRENT!r} is not allowed: only {MODEL}')
    if rpm is not None:
        RPM = float(rpm)


class QuotaExhausted(RuntimeError):
    """The model's request limit is gone for hours (AI Studio: 100 requests per day on Tier 1).

    Waiting out the retry window is the only fix, so a run stops instead of retrying every clip.
    """


def throttle():
    """Spaces the requests so a per-minute limit is not hit by four threads at once."""
    if not RPM:
        return
    with _RATE_LOCK:
        wait = _LAST_CALL[0] + 60.0 / RPM - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        _LAST_CALL[0] = time.monotonic()


def api_key():
    """The OpenRouter key, read from .env without ever printing it."""
    if not _KEY:
        if not ENV:
            raise SystemExit('no .env found for OPENROUTER_API_KEY (set GDE_ENV to point at one)')
        lines = open(ENV, encoding='utf-8').read().splitlines()
        found = [l.split('=', 1)[1].strip().strip('"\'') for l in lines if l.startswith('OPENROUTER_API_KEY=')]
        if not found:
            raise SystemExit('OPENROUTER_API_KEY is not in .env')
        _KEY.append(found[0])
    return _KEY[0]


def say_of(l):
    """The text a job is voiced with: its Gronings spoken version, or as written for lang 'own'/'nl'.

    Dialect fallback (29-11): when Gronings spoken text is missing, uses standard Dutch (original text)
    and marks the job for later dialect recording.
    """
    global _SPOKEN
    t = l.get('say', l['text'])
    lang = l.get('lang', LANG)
    # 'own' and 'nl' both mean: speak as written (no Gronings mapping)
    if lang in ('own', 'nl'):
        return t
    if _SPOKEN is None:
        _SPOKEN = json.load(open(os.path.join(REPO, 'scripts', 'gronings_spoken.json'), encoding='utf-8'))
    if t not in _SPOKEN:
        # Dialect fallback: use original text, will be logged as dialect-nog-te-doen in logged()
        l['_dialect_fallback'] = True
        return t
    return _SPOKEN[t]


def usage():
    """Dollars spent so far in this run, estimated from the length of the audio."""
    return _SPENT


def _send(req, waits=20):
    """One request. A 402 for too many requests in flight (a small balance) is waited out."""
    for attempt in range(waits + 1):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 402 and b'in_flight' in body and attempt < waits:
                time.sleep(2 + attempt % 4)
                continue
            raise urllib.error.HTTPError(e.url, e.code, e.msg, e.headers, io.BytesIO(body))


def spoken_hints(text):
    """How to say the words the voices tend to get wrong (scripts/tts_uitspraak.json); the text itself stays."""
    with open(os.path.join(REPO, 'scripts', 'tts_uitspraak.json'), encoding='utf-8') as f:
        words = json.load(f)
    return ''.join(f' {hint}' for word, hint in words.items() if re.search(rf'\b{re.escape(word)}\b', text, re.IGNORECASE))


def speak(voice, text, style):
    style += spoken_hints(text)
    """16-bit mono PCM via OpenRouter; the sample rate is SAMPLE_RATE.

    Tries flash-lite-tts first; on HTTP 429 from lite this one clip falls back to flash-tts (owner's
    decision 29-11). The model that voiced it is logged in the tts.json provenance.
    """
    global _SPENT
    _USED.model = None
    lite, flash = MODELS
    models = [lite, flash] if CURRENT == lite else [CURRENT]
    for model in models:
        if model not in MODELS:
            raise SystemExit(f'model {model!r} is not allowed: only {MODELS}')
        body = {'model': model, 'input': text, 'voice': voice, 'response_format': 'pcm'}
        if style:
            body['provider'] = {'options': {'google-ai-studio': {'speech_metadata': {'style': style}}}}
        req = urllib.request.Request(ENDPOINT, data=json.dumps(body).encode(),
                                     headers={'Authorization': f'Bearer {api_key()}', 'Content-Type': 'application/json'})
        throttle()
        try:
            pcm = _send(req)
        except urllib.error.HTTPError as e:
            err = e.read().decode('utf-8', 'replace')
            if e.code == 429 and model != models[-1]:
                print(f'  429 from {model}, trying {models[-1]}...', file=sys.stderr)
                continue
            # a daily limit or an empty balance is not worth retrying: the run stops
            if e.code == 402 or e.code == 429 and ('per day' in err or 'budget' in err.lower()):
                raise QuotaExhausted(err[:300])
            raise urllib.error.HTTPError(e.url, e.code, e.msg, e.headers, io.BytesIO(err.encode()))
        if not pcm:
            raise ValueError('no audio in the speech response')
        _USED.model = model  # this clip only; the next clip starts at Lite again
        _SPENT += len(pcm) / BYTES_PER_SECOND * AUDIO_TPS / 1e6 * PRICE.get(model.replace('google/', ''), 6.0)
        return pcm
    raise ValueError('no model succeeded')


def tries(l):
    # the provider sometimes refuses or returns nothing; a plainer style usually passes
    return [l['style'], l.get('tag', '')]


def check(pcm, text, slack=1.6):
    # a clip far longer than its words is a hallucinated or padded take
    if len(pcm) < 12000:
        raise ValueError(f'short audio {len(pcm)}')
    secs = len(pcm) / BYTES_PER_SECOND
    if secs > slack + len(text) / 7:
        raise ValueError(f'too long {secs:.1f}s')
    return secs


def load_log(folder):
    p = os.path.join(folder, 'tts.json')
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}


def save_log(folder, log):
    json.dump(dict(sorted(log.items())), open(os.path.join(folder, 'tts.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)


def logged(l, src, style, post):
    # a dialect fallback was voiced as written, so it is logged as 'nl' (not as Gronings): the clip stays visible as 'nog te doen' and is re-recorded
    spoken = say_of(l)   # first: this is what sets the fallback marker
    lang = 'nl' if l.get('_dialect_fallback') else l.get('lang', LANG)
    entry = {'src': src, 'model': getattr(_USED, 'model', None) or CURRENT, 'via': PROVIDER, 'lang': lang, 'voice': l['voice'], 'input': spoken, 'style': style, 'post': post, 'date': datetime.date.today().isoformat()}
    # Mark dialect fallback clips for later re-recording with proper Gronings
    if l.get('_dialect_fallback'):
        entry['dialect-nog-te-doen'] = 'standaard-Nederlands ingesproken'
    return entry


def current(log, key, dst, lang=LANG):
    # recorded with an accepted model and this language; an older or unlogged clip is re-recorded
    e = log.get(key, {})
    return os.path.exists(dst) and e.get('model') in ACCEPTED and e.get('lang') == lang


if __name__ == '__main__':
    # without arguments: show the route without any network; --smoke records one short trial clip
    if '--smoke' in sys.argv:
        pcm = speak('Kore', 'Even testen.', 'warm, rustig')
        print(f'proefclip: {len(pcm) / BYTES_PER_SECOND:.2f} s PCM, via OpenRouter, model {CURRENT}')
        sys.exit(0)
    api_key()
    print(f'pad: {ENDPOINT}')
    print('sleutel: aanwezig (waarde wordt nooit getoond)')
    print(f'model: {CURRENT}')
