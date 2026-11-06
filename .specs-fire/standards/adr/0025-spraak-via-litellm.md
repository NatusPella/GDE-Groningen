# 0025 - Spraak via de LiteLLM-gateway

- **Status:** besloten
- **Datum:** 2026-11-06
- **Spec:** `.specs-fire/standards/publicatie.md` (herkomst van stemmen en geheimen)

## Context

TTS liep op twee routes: de oudere clips via OpenRouter (`tts.json`:
`google/gemini-3.8-flash-tts`) en sinds 25-10 nieuwe opnames rechtstreeks naar de
Gemini API van Google AI Studio met `GOOGLE_AI_STUDIO_KEY` in `.env` (ADR 0019).
De eigenaar wil geen OpenRouter meer gebruiken en één ingang voor al het
AI-verkeer: de eigen LiteLLM-gateway op `https://litellm.natuspella.nl`,
dezelfde die de chatmodellen levert. De gateway heeft een modelalias
`google/gemini-3.8-flash-lite-tts` en een Google-sleutel; de repo hoort alleen
een LiteLLM virtuele sleutel te hebben.

De stemopnames hangen aan `speech_metadata.style` (personage, toon, accent);
dat veld zit in het Gemini Interactions-verzoek. De gateway moet dat veld dus
doorgeven. De Google AI Studio pass-through (`/gemini/...`) bleek op deze
gateway niet te werken: die route gebruikt de Google-sleutel uit de
proxy-omgeving en die is daar niet gezet (Google antwoordt "API key not
valid"). De modelalias werkt wel, en de gateway meldt de kosten per aanroep
terug in `x-litellm-response-cost`.

## Besluit

1. Alle TTS-scripts (`tts_lines`, `tts_banter`, `tts_barks`, `tts_sidejobs`,
   `tts_trailer`) gaan via `scripts/gemini_tts.py`, dat het
   Interactions-verzoek met de modelalias `google/gemini-3.8-flash-lite-tts`
   naar `/v1beta/interactions` van de gateway post. De gateway zet haar eigen
   Google-sleutel erin en stuurt het door naar de Gemini API.
2. De repo leest `LITELLM_API_KEY` uit `.env`; `LITELLM_BASE_URL` is
   overschrijfbaar. `OPENROUTER_API_KEY` en `GOOGLE_AI_STUDIO_KEY` worden niet
   meer gelezen.
3. Model en modelbeleid blijven: Flash-Lite, Flash nooit, en bestaande clips van
   de Flash- en AI Studio-era blijven geaccepteerd (ADR 0019).
4. De budgetrem is de eigen meter in `gemini_tts.usage()`: die gebruikt het
   bedrag dat LiteLLM per aanroep terugmeldt en valt anders terug op de
   audiolengte maal de Google-prijs.
5. De gateway moet het model en een geldige Google-sleutel hebben; de repo
   bewaart die niet.

## Afgewezen

- **OpenRouter als route laten staan.** De eigenaar wil er vanaf; een tweede
  sleutel en boekhouding erbij is precies wat dit voorkomt.
- **Rechtstreeks naar Google AI Studio blijven gaan.** Dan moet de
  Google-sleutel in elke checkout staan; de gateway is er om dat te
  centraliseren.
- **De Google AI Studio pass-through (`/gemini/...`).** Vereist een
  Google-sleutel in de proxy-omgeving; die is er niet, en de route prijst de
  aanroepen niet. De native interactions-route werkt wel, prijst elke aanroep
  en geeft dezelfde audio terug.
- **LiteLLM's `/v1/audio/speech`-brug.** Geeft WAV en de stijl-annotaties gaan
  via die OpenAI-brug niet mee; de interactions-route behoudt ze (op 6-11
  gecontroleerd: een schreeuwende en een fluisterende stijl verschilden
  ongeveer negen keer in luidheid).
- **Native invoer zonder alias.** De gateway kent alleen zijn eigen modelalias.

## Gevolgen

- Eén sleutel in `.env`: `LITELLM_API_KEY`; de gateway beheert de Google-sleutel.
- De gateway prijst elke opname; `--budget` werkt daardoor nauwkeuriger dan de
  oude schatting.
- `python scripts/gemini_tts.py` controleert de route; `--smoke` neemt één clip
  van twee woorden op en meldt wat de gateway rekende.
- Nieuwe clips loggen `via: litellm` en de modelalias in `tts.json`; oude logs
  houden hun waarde en blijven geldig.
- De gateway moet bereikbaar zijn; is die down, dan werkt alleen de droogloop.
