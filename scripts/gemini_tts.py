# Shared Gemini 3.8 TTS call for the tts_*.py voice scripts, through the owner's LiteLLM gateway
# (https://litellm.natuspella.nl). LiteLLM's Google AI Studio pass-through sends the request on
# unchanged: replace https://generativelanguage.googleapis.com with <gateway>/gemini, so the
# Interactions body below (including speech_metadata.style) is exactly what Google sees. The gateway
# holds the Google key; this checkout only uses a LiteLLM virtual key, LITELLM_API_KEY in .env
# (never printed). LITELLM_BASE_URL points at another gateway, e.g. a test one.
# New clips are recorded with gemini-3.8-flash-lite-tts: the owner decided on 25-10 that lite is good
# enough and that Flash is not used any more (ADR 0019, #462). Clips of the Flash era stay accepted,
# so nothing is re-recorded by accident.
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
#
# Check the route without recording anything: python scripts/gemini_tts.py [--smoke]
#   prints the gateway, the key it found (never its value) and the models the gateway can reach;
#   --smoke records one two-word clip, reports its length and estimated cost, and writes nothing.
import base64, datetime, io, json, os, sys, threading, time, urllib.error, urllib.parse, urllib.request

REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# GDE_ENV points at a .env outside this checkout (an agent works in a worktree, the key lives in the
# main clone); the file is read, never printed.
ENV = os.environ.get('GDE_ENV') or next((p for p in [os.path.join(REPO, '.env'), os.path.join(REPO, '..', '..', '..', '.env')] if os.path.exists(p)), None)
BASE_URL = (os.environ.get('LITELLM_BASE_URL') or 'https://litellm.natuspella.nl').rstrip('/')
# LiteLLM pass-through: everything after /gemini goes to https://generativelanguage.googleapis.com
# unchanged, with the gateway's Google key instead of ours.
ENDPOINT = BASE_URL + '/gemini/v1beta/interactions'
MODELS_ENDPOINT = BASE_URL + '/gemini/v1beta/models'
PROVIDER = 'litellm'
# the model new clips are recorded with; the gateway needs no model alias, it forwards this id
MODEL = 'gemini-3.8-flash-lite-tts'
# the models a recording may have been made with: a clip with one of these is never re-recorded, so
# the 3011 clips of the Flash era and the Flash-Lite clips of the AI Studio era stay as they are
ACCEPTED = (MODEL, 'google/' + MODEL, 'gemini-3.8-flash-tts', 'google/gemini-3.8-flash-tts')
# never record with these again; the owner said so on 25-10 (ADR 0019)
FLASH = ('gemini-3.8-flash-tts', 'google/gemini-3.8-flash-tts')
# gemini-3.8 tts: 25 audio tokens per second; output price per 1M tokens through 31-12-2026
# (ai.google.dev/gemini-api/docs/pricing). Input text is a rounding error next to the audio.
AUDIO_TPS, PRICE = 25, {'gemini-3.8-flash-tts': 9.0, 'gemini-3.8-flash-lite-tts': 6.0}
CURRENT = MODEL
# same as tts_cast.mjs TTS_LANG; a clip logged with another lang is re-recorded
LANG = 'gro'
# AI Studio allows 10 requests per minute for this model on Tier 1 (a 454-line run otherwise spends
# its time on 429s); 0 turns the throttle off. The limit sits upstream, behind the gateway.
RPM = 10
_RATE_LOCK, _LAST_CALL = threading.Lock(), [0.0]
_SPENT = 0.0  # dollars this run is estimated to have spent
_KEYS = {}
_SPOKEN = None
_QUERY_KEY = False  # a 401 flips the key to LiteLLM's ?key= form once, for pass-through routes


def configure(model=None, rpm=None):
    """Picks the model and the request rate for new clips (one run, one model)."""
    global CURRENT, RPM
    CURRENT = model or CURRENT
    if CURRENT in FLASH:
        raise SystemExit(f'{CURRENT} is Flash: de eigenaar wil sinds 25-10 geen Flash meer (ADR 0019, #462). '
                         f'Gebruik {MODEL}, of vraag het eerst opnieuw.')
    if CURRENT not in PRICE:
        raise SystemExit(f'model {CURRENT!r} is not in gemini_tts.PRICE: de gateway stuurt de Google-modelnaam '
                         f'door, dus gebruik {MODEL} of zet het model eerst in PRICE')
    if rpm is not None:
        RPM = rpm


class QuotaExhausted(RuntimeError):
    """The model's request limit is gone for hours (AI Studio: 100 requests per day on Tier 1).

    Waiting out the retry window is the only fix, so a run stops instead of retrying every clip.
    The gateway passes Google's 429 on unchanged.
    """


def throttle():
    """Spaces the requests so the upstream per-minute limit is not hit by four threads at once."""
    if not RPM:
        return
    with _RATE_LOCK:
        wait = _LAST_CALL[0] + 60.0 / RPM - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        _LAST_CALL[0] = time.monotonic()


def api_key():
    """The LiteLLM virtual key from .env, read into memory and never printed."""
    if 'litellm' not in _KEYS:
        if not ENV:
            raise SystemExit('no .env found for LITELLM_API_KEY (set GDE_ENV to point at one)')
        lines = open(ENV, encoding='utf-8').read().splitlines()
        found = [l.split('=', 1)[1].strip().strip('"\'') for l in lines if l.startswith('LITELLM_API_KEY=')]
        if not found:
            raise SystemExit('LITELLM_API_KEY is not in .env (zet de LiteLLM-sleutel in .env; '
                             'zie docs/verhaal/nieuw/07-TTS-RAMING.md)')
        _KEYS['litellm'] = found[0]
    return _KEYS['litellm']


def _request(url, data=None, timeout=120):
    """A gateway request: the virtual key in Authorization, with a one-time fallback to ?key=.

    LiteLLM documents the query form for its pass-through routes; the header is the normal proxy
    form and works for the rest. A 401 means the route did not accept the header, so we flip once.
    """
    global _QUERY_KEY
    while True:
        target, headers = url, {'Content-Type': 'application/json'}
        if _QUERY_KEY:
            target += ('&' if '?' in target else '?') + 'key=' + urllib.parse.quote(api_key(), safe='')
        else:
            headers['Authorization'] = f'Bearer {api_key()}'
        req = urllib.request.Request(target, data=data, headers=headers, method='POST' if data is not None else 'GET')
        try:
            return urllib.request.urlopen(req, timeout=timeout)
        except urllib.error.HTTPError as e:
            if e.code == 401 and not _QUERY_KEY:
                e.read()
                _QUERY_KEY = True
                continue
            raise


def say_of(l):
    """The text a job is voiced with: its Gronings spoken version, or as written for lang 'own'."""
    global _SPOKEN
    t = l.get('say', l['text'])
    if l.get('lang', LANG) == 'own':
        return t
    if _SPOKEN is None:
        _SPOKEN = json.load(open(os.path.join(REPO, 'scripts', 'gronings_spoken.json'), encoding='utf-8'))
    if t not in _SPOKEN:
        raise KeyError('no Gronings spoken text in scripts/gronings_spoken.json for: ' + t)
    return _SPOKEN[t]


def usage():
    """Dollars this run has spent, as estimated below; LiteLLM does not price the pass-through
    Interactions route, so the gateway's spend total is not the guard. The --budget stop uses this."""
    return _SPENT


def speak(voice, text, style):
    """24 kHz mono 16-bit PCM, through the LiteLLM gateway."""
    part = {'type': 'text', 'text': text}
    if style:
        part['annotations'] = [{'type': 'speech_metadata', 'style': style}]
    body = {
        'model': CURRENT,
        'input': [{'type': 'user_input', 'content': [part]}],
        # raw PCM, so the wave wrapper and the length check below stay as they are: a unary 3.8 call
        # returns WAV (RIFF) by default
        'response_format': {'type': 'audio', 'mime_type': 'audio/l16', 'sample_rate': 24000},
        'generation_config': {'speech_config': [{'voice': voice}]},
    }
    throttle()
    try:
        with _request(ENDPOINT, json.dumps(body).encode(), timeout=180) as r:
            cost = r.headers.get('x-litellm-response-cost')
            data = json.loads(r.read())
    except urllib.error.HTTPError as e:
        raw = e.read().decode('utf-8', 'replace')
        # a daily limit is not worth retrying: the run stops with the message Google gives
        if e.code == 429 and 'per day' in raw:
            raise QuotaExhausted(raw[:300])
        raise urllib.error.HTTPError(e.url, e.code, e.msg, e.headers, io.BytesIO(raw.encode()))
    pcm = pcm_of(data)
    global _SPENT
    try:
        _SPENT += float(cost)  # when LiteLLM does price the call, trust it
    except (TypeError, ValueError):
        _SPENT += len(pcm) / 2 / 24000 * AUDIO_TPS / 1e6 * PRICE[CURRENT]
    return pcm


def pcm_of(data):
    """The audio bytes of an Interactions response (steps[].content[].data), as raw PCM."""
    for step in reversed(data.get('steps') or []):
        for c in step.get('content') or []:
            if c.get('type') == 'audio' and c.get('data'):
                return to_pcm(base64.b64decode(c['data']))
    for cand in data.get('candidates') or []:  # a generateContent-shaped answer
        for part in (cand.get('content') or {}).get('parts') or []:
            d = (part.get('inlineData') or part.get('inline_data') or {}).get('data')
            if d:
                return to_pcm(base64.b64decode(d))
    raise ValueError('no audio in the response: ' + str(sorted(data))[:160])


def to_pcm(raw):
    """A RIFF header would end up inside our own wave file."""
    if raw[:4] == b'RIFF':
        i = raw.find(b'data', 12)
        return raw[i + 8:] if i > 0 else raw[44:]
    return raw


def tries(l):
    # the provider sometimes refuses or returns nothing; a plainer style usually passes
    return [l['style'], l.get('tag', '')]


def check(pcm, text, slack=1.6):
    # a clip far longer than its words is a hallucinated or padded take
    if len(pcm) < 12000:
        raise ValueError(f'short audio {len(pcm)}')
    secs = len(pcm) / 48000
    if secs > slack + len(text) / 7:
        raise ValueError(f'too long {secs:.1f}s')
    return secs


def load_log(folder):
    p = os.path.join(folder, 'tts.json')
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}


def save_log(folder, log):
    json.dump(dict(sorted(log.items())), open(os.path.join(folder, 'tts.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)


def logged(l, src, style, post):
    return {'src': src, 'model': CURRENT, 'via': PROVIDER, 'lang': l.get('lang', LANG), 'voice': l['voice'], 'input': say_of(l), 'style': style, 'post': post, 'date': datetime.date.today().isoformat()}


def current(log, key, dst, lang=LANG):
    # recorded with an accepted model and this language; an older or unlogged clip is re-recorded
    e = log.get(key, {})
    return os.path.exists(dst) and e.get('model') in ACCEPTED and e.get('lang') == lang


def _get_json(url, timeout=60):
    with _request(url, timeout=timeout) as r:
        return json.loads(r.read())


def main(argv):
    """Shows what the gateway route sees; --smoke also records one short clip, writing nothing."""
    smoke = '--smoke' in argv
    print(f'gateway: {BASE_URL}')
    print('pad: /gemini/v1beta/interactions (Google AI Studio pass-through: het verzoek gaat ongewijzigd naar Google)')
    print(f'model: {CURRENT} via {PROVIDER}, {RPM:g} requests/min' if RPM else f'model: {CURRENT} via {PROVIDER}')
    try:
        key = api_key()
    except SystemExit as e:
        print(f'sleutel: NIET gevonden - {e}')
        print('zet LITELLM_API_KEY=sk-... in .env (nooit committen; zie docs/verhaal/nieuw/07-TTS-RAMING.md)')
        return 1
    print(f'sleutel: gevonden ({len(key)} tekens) in {ENV}')
    if not key.startswith('sk-'):
        print("sleutel: waarschuwing - een LiteLLM virtual key begint met 'sk-'")
    try:
        data = _get_json(MODELS_ENDPOINT + '?pageSize=1000')
    except urllib.error.HTTPError as e:
        raw = e.read().decode('utf-8', 'replace')[:300]
        print(f'modellen: HTTP {e.code} - {raw}')
        print('de gateway geeft de modellenlijst niet vrij: controleer de sleutel, de pass-through /gemini/* '
              'en de Google-sleutel van de gateway.')
        return 1
    except urllib.error.URLError as e:
        print(f'modellen: gateway niet bereikbaar - {e.reason}')
        return 1
    names = {str(m.get('name') or m.get('id') or '').split('/')[-1] for m in (data.get('models') or [])}
    print(f'modellen: {len(names)} bereikbaar via de gateway')
    if MODEL in names:
        print(f'{MODEL}: gevonden')
    else:
        print(f'{MODEL}: NIET in de eerste pagina van de modellenlijst')
        tts = sorted(n for n in names if 'tts' in n.lower())
        if tts:
            print('tts-modellen in de lijst: ' + ', '.join(tts))
        print('kies zo nodig een ander model met --model (zet het eerst in gemini_tts.PRICE), '
              'of zet het model aan in de gateway')
    if not smoke:
        print('klaar; --smoke neemt één clip van twee woorden op (kost ongeveer $0,0002)')
        return 0
    try:
        pcm = speak('Kore', 'Hallo.', '')
    except urllib.error.HTTPError as e:
        raw = e.read().decode('utf-8', 'replace')[:300]
        print(f'smoke: HTTP {e.code} - {raw}')
        return 1
    except urllib.error.URLError as e:
        print(f'smoke: gateway niet bereikbaar - {e.reason}')
        return 1
    secs = len(pcm) / 48000
    rate = AUDIO_TPS * PRICE[CURRENT] / 1e6
    print(f'smoke: {len(pcm)} bytes PCM ({secs:.2f} s), geschat ${secs * rate:.6f}; niets bewaard')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
