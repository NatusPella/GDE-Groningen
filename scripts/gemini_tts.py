# Shared Gemini 3.8 TTS call for the tts_*.py voice scripts, on two transports:
#  - 'openrouter' (#1370): Gemini Flash-Lite-TTS via OpenRouter (since 29-11-2026), paid from the
#    OpenRouter balance; if lite hits rate limit (429), falls back to Flash-TTS (owner's decision 29-11)
#  - 'litellm' (default): via the owner's LiteLLM gateway (https://litellm.natuspella.nl, #689)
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
import datetime, io, json, os, sys, threading, time, urllib.error, urllib.request

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# GDE_ENV points at a .env outside this checkout (an agent works in a worktree, the key lives in the
# main clone); the file is read, never printed.
ENV = os.environ.get('GDE_ENV') or next((p for p in [os.path.join(REPO, '.env'), os.path.join(REPO, '..', '..', '..', '.env')] if os.path.exists(p)), None)
# The owner's LiteLLM gateway (#689): one entrance for AI traffic; the Google key lives there.
GATEWAY = (os.environ.get('LITELLM_BASE_URL') or 'https://litellm.natuspella.nl').rstrip('/')
ENDPOINT = GATEWAY + '/v1beta/interactions'
# LiteLLM's OpenAI-compatible TTS-route; de Gemini-TTS-modellen werken hier met response_format=pcm.
SPEECH_ENDPOINT = GATEWAY + '/v1/audio/speech'
MODELS_ENDPOINT = GATEWAY + '/v1/models'
# OpenRouter endpoint (#1370, 29-11-2026): alternative transport when owner's balance allows
OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/audio/speech'
PROVIDERS = ('litellm', 'openrouter')
# OpenRouter only ever gets these two model ids (owner 29-11): Lite, and Flash as the 429 fallback
OPENROUTER_MODELS = ('google/gemini-3.8-flash-lite-tts', 'google/gemini-3.8-flash-tts')
# TTS_PROVIDER=openrouter picks the direct route for every tts_*.py script (no gateway cooldown, #1370)
PROVIDER = os.environ.get('TTS_PROVIDER', 'litellm')
if PROVIDER not in PROVIDERS:
    raise SystemExit(f'TTS_PROVIDER {PROVIDER!r} not in {PROVIDERS}')
# the model alias on the gateway; the price list through 31-12-2026 is only a fallback when the
# gateway does not report a cost per clip (`x-litellm-response-cost`)
MODEL = 'google/gemini-3.8-flash-lite-tts'
# the models a recording may have been made with: a clip with one of these is never re-recorded, so
# the 3011 clips of the Flash era stay as they are (OpenRouter ids are history, not a route back)
ACCEPTED = (MODEL, 'google/gemini-3.8-flash-lite-tts', 'google/gemini-3.8-flash-tts', 'gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts')
# never record with these again; the owner said so on 25-10 (ADR 0019)
FLASH = ('google/gemini-3.8-flash-tts', 'gemini-3.8-flash-tts')
# gemini-3.8 tts: 25 audio tokens per second; output price per 1M tokens through 31-12-2026
# (ai.google.dev/gemini-api/docs/pricing). Input text is a rounding error next to the audio.
AUDIO_TPS, PRICE = 25, {'gemini-3.8-flash-tts': 9.0, 'gemini-3.8-flash-lite-tts': 6.0}
# #775: de gateway levert 16-bit mono PCM en meldt de sample-rate niet in de response. Deze ene
# aanname is de bron voor de kosten-terugval hier en voor de golf-header in de tts_*.py-scripts
# (die `SAMPLE_RATE` hieruit horen te halen). Klopt de rate ooit niet, pas hem dan hier aan.
SAMPLE_RATE = 24000
BYTES_PER_SECOND = SAMPLE_RATE * 2  # 16-bit mono
CURRENT = MODEL
# the model that really voiced the last clip of this thread: a Flash fallback on a 429 is for that clip only and must not change CURRENT (ADR 0019)
_USED = threading.local()
# same as tts_cast.mjs TTS_LANG; a clip logged with another lang is re-recorded
LANG = 'gro'
# The gateway does its own rate limiting; 0 turns the local pause off.
RPM = 0
_RATE_LOCK, _LAST_CALL = threading.Lock(), [0.0]
_SPENT = 0.0  # dollars spent in this run; only the google transport can meter itself
_KEYS = {}
_SPOKEN = None


def configure(model=None, rpm=None, provider=None):
    """Picks the model, provider and the request rate for new clips (one run, one model).

    Flash is allowed ONLY via OpenRouter as fallback when Lite hits rate limit (owner 29-11).
    """
    global CURRENT, RPM, PROVIDER
    CURRENT = model or MODEL
    if provider:
        if provider not in PROVIDERS:
            raise SystemExit(f'provider {provider!r} not in PROVIDERS: {PROVIDERS}')
        PROVIDER = provider
    # Flash is only allowed via OpenRouter as fallback, never as primary choice
    if CURRENT in FLASH and PROVIDER != 'openrouter':
        raise SystemExit(f'{CURRENT} is Flash: de eigenaar wil sinds 25-10 geen Flash meer (ADR 0019, #462). '
                         f'Flash is alleen toegestaan via OpenRouter als terugval bij rate limit van Lite.')
    if PROVIDER == 'openrouter' and CURRENT not in OPENROUTER_MODELS:
        raise SystemExit(f'model {CURRENT!r} is not allowed via OpenRouter: only {OPENROUTER_MODELS}')
    if CURRENT not in ACCEPTED:
        raise SystemExit(f'model {CURRENT!r} is not in ACCEPTED: add it to gemini_tts.ACCEPTED and tts_cast.mjs first')
    if rpm is not None:
        RPM = float(rpm)


class QuotaExhausted(RuntimeError):
    """The model's request limit is gone for hours (AI Studio: 100 requests per day on Tier 1).

    Waiting out the retry window is the only fix, so a run stops instead of retrying every clip.
    """


def throttle():
    """Spaces the google requests so the per-minute limit is not hit by four threads at once."""
    if not RPM:
        return
    with _RATE_LOCK:
        wait = _LAST_CALL[0] + 60.0 / RPM - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        _LAST_CALL[0] = time.monotonic()


def api_key():
    """The API key of the active transport, read from .env without ever printing it."""
    if PROVIDER not in _KEYS:
        name = 'OPENROUTER_API_KEY' if PROVIDER == 'openrouter' else 'LITELLM_API_KEY'
        if not ENV:
            raise SystemExit(f'no .env found for {name} (set GDE_ENV to point at one)')
        lines = open(ENV, encoding='utf-8').read().splitlines()
        found = [l.split('=', 1)[1].strip().strip('"\'') for l in lines if l.startswith(name + '=')]
        if not found:
            raise SystemExit(f'{name} is not in .env')
        _KEYS[PROVIDER] = found[0]
    return _KEYS[PROVIDER]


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
    """Dollars spent so far in this run: the gateway's cost per clip, or the audio-length fallback."""
    return _SPENT


def speak(voice, text, style):
    """16-bit mono PCM via LiteLLM gateway or OpenRouter.

    Via LiteLLM: de gateway's OpenAI-compatibele /v1/audio/speech-route levert PCM
    (response_format=pcm); de stijl gaat als `instructions` mee. De sample-rate staat in SAMPLE_RATE.

    Via OpenRouter (#1370, 29-11): tries flash-lite-tts first; on HTTP 429 from lite, falls back
    to flash-tts (owner's decision 29-11). The fallback model is logged in tts.json provenance.
    """
    if PROVIDER == 'openrouter':
        return _speak_openrouter(voice, text, style)
    body = {
        'model': CURRENT,
        'input': text,
        'voice': voice,
        'response_format': 'pcm',
    }
    if style:
        body['instructions'] = style
    req = urllib.request.Request(SPEECH_ENDPOINT, data=json.dumps(body).encode(),
                                 headers={'Authorization': f'Bearer {api_key()}', 'Content-Type': 'application/json'})
    throttle()
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            pcm = r.read()
            cost = r.headers.get('x-litellm-response-cost')
    except urllib.error.HTTPError as e:
        err = e.read().decode('utf-8', 'replace')
        # a daily limit is not worth retrying: the run stops with the message the gateway gives
        if e.code == 429 and ('per day' in err or 'budget' in err.lower()):
            raise QuotaExhausted(err[:300])
        raise urllib.error.HTTPError(e.url, e.code, e.msg, e.headers, io.BytesIO(err.encode()))
    if not pcm:
        raise ValueError('no audio in the speech response')
    global _SPENT
    if cost is not None:
        try:
            _SPENT += float(cost)
            return pcm
        except ValueError:
            pass
    _SPENT += len(pcm) / BYTES_PER_SECOND * AUDIO_TPS / 1e6 * PRICE.get(CURRENT.replace('google/', ''), 6.0)
    return pcm


def _speak_openrouter(voice, text, style):
    """OpenRouter route with Lite→Flash fallback on 429 (owner's decision 29-11)."""
    global CURRENT, _SPENT
    _USED.model = None
    # Try lite first
    lite_model = 'google/gemini-3.8-flash-lite-tts'
    flash_model = 'google/gemini-3.8-flash-tts'
    models_to_try = [lite_model, flash_model] if CURRENT == lite_model else [CURRENT]
    for m in models_to_try:
        if m not in OPENROUTER_MODELS:
            raise SystemExit(f'model {m!r} is not allowed via OpenRouter: only {OPENROUTER_MODELS}')

    last_error = None
    for model in models_to_try:
        body = {'model': model, 'input': text, 'voice': voice, 'response_format': 'pcm'}
        if style:
            body['provider'] = {'options': {'google-ai-studio': {'speech_metadata': {'style': style}}}}
        req = urllib.request.Request(OPENROUTER_ENDPOINT, data=json.dumps(body).encode(),
                                     headers={'Authorization': f'Bearer {api_key()}', 'Content-Type': 'application/json'})
        throttle()
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                pcm = r.read()
                _USED.model = model  # this clip only; the next clip starts at Lite again
                # Estimate cost based on duration
                _SPENT += len(pcm) / BYTES_PER_SECOND * AUDIO_TPS / 1e6 * PRICE.get(model.replace('google/', ''), 6.0)
                return pcm
        except urllib.error.HTTPError as e:
            err = e.read().decode('utf-8', 'replace')
            last_error = e
            # If lite gave 429 and we have flash to try, continue to fallback
            if e.code == 429 and model == lite_model and flash_model in models_to_try[1:]:
                print(f'  429 from {model}, trying {flash_model}...', file=sys.stderr)
                continue
            # Other errors or no fallback available
            if e.code == 429 and ('per day' in err or 'budget' in err.lower()):
                raise QuotaExhausted(err[:300])
            raise urllib.error.HTTPError(e.url, e.code, e.msg, e.headers, io.BytesIO(err.encode()))

    # Should not reach here, but if we do, raise the last error
    if last_error:
        raise last_error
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

def gateway_info():
    """Shows the route without recording anything: gateway, key (never the value), path and whether
    the model is in the gateway's model list. Needs LITELLM_API_KEY in .env."""
    key = api_key()
    req = urllib.request.Request(MODELS_ENDPOINT, headers={'Authorization': f'Bearer {key}'})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read())
    ids = [m.get('id') for m in (data.get('data') or [])]
    print(f'gateway: {GATEWAY}')
    print('sleutel: aanwezig (waarde wordt nooit getoond)')
    print(f'pad: {ENDPOINT}')
    print(f'model: {CURRENT} - ' + ('aanwezig' if CURRENT in ids else 'NIET in de modellenlijst'))
    return CURRENT in ids


if __name__ == '__main__':
    if '--smoke' in sys.argv:
        pcm = speak('Geesje', 'Even testen.', 'warm, rustig')
        print(f'proefclip: {len(pcm) / BYTES_PER_SECOND:.2f} s PCM, via LiteLLM, model {CURRENT}')
        sys.exit(0)
    sys.exit(0 if gateway_info() else 1)
