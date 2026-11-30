import io, json, sys, urllib.error, urllib.request
sys.path.insert(0, sys.argv[1])
import gemini_tts as gt

gt.configure(provider='openrouter')
gt.api_key = lambda: 'x'
gt.throttle = lambda: None
seen = []


class Resp:
    def __init__(self, data): self.data = data
    def read(self): return self.data
    def __enter__(self): return self
    def __exit__(self, *a): return False


def fake_urlopen(req, timeout=0):
    model = json.loads(req.data)['model']
    seen.append(model)
    if model.endswith('flash-lite-tts') and len(seen) == 1:
        raise urllib.error.HTTPError(req.full_url, 429, 'Too Many', {}, io.BytesIO(b'rate limit'))
    return Resp(b'\0' * 48000)


urllib.request.urlopen = fake_urlopen
LITE, FLASH = 'google/gemini-3.8-flash-lite-tts', 'google/gemini-3.8-flash-tts'
l = {'voice': 'Puck', 'style': 's', 'text': 'Hallo', 'lang': 'own'}
gt._speak_openrouter('Puck', 'Hallo', 's')
e1 = gt.logged(l, 'a.mp3', 's', 'p')
assert seen == [LITE, FLASH], seen
assert e1['model'] == FLASH, 'de clip die op Flash slaagde logt Flash'
assert gt.CURRENT == LITE, 'een 429 zet de run niet blijvend op Flash'
gt._speak_openrouter('Puck', 'Hallo', 's')
e2 = gt.logged(l, 'b.mp3', 's', 'p')
assert seen[2] == LITE, 'de volgende clip begint weer bij Lite: ' + str(seen)
assert e2['model'] == LITE, e2

# dialect fallback: voiced as written, so logged as 'nl' with the marker
gt._SPOKEN = {}
dl = {'voice': 'Puck', 'style': 's', 'text': 'Zonder vertaling'}
e3 = gt.logged(dl, 'c.mp3', 's', 'p')   # logged is the first to ask for the spoken text, as in the real scripts
assert e3['input'] == 'Zonder vertaling'
assert e3['lang'] == 'nl' and 'dialect-nog-te-doen' in e3, e3
gt._SPOKEN = {'x': 'ik zeg x'}
e4 = gt.logged({'voice': 'Puck', 'style': 's', 'text': 'x'}, 'd.mp3', 's', 'p')
assert e4['lang'] == gt.LANG and 'dialect-nog-te-doen' not in e4
print('gemini_tts_test: ok')
