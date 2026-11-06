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
dezelfde die de chatmodellen levert. De gateway heeft een Google
AI Studio-sleutel; de repo hoort alleen een LiteLLM virtuele sleutel te hebben.

De stemopnames hangen aan `speech_metadata.style` (personage, toon, accent);
dat veld zit in het Gemini Interactions-verzoek. Een OpenAI-compatibele
`/v1/audio/speech`-brug laat dat veld vallen, dus de route moet het verzoek
ongewijzigd doorgeven.

## Besluit

1. Alle TTS-scripts (`tts_lines`, `tts_banter`, `tts_barks`, `tts_sidejobs`,
   `tts_trailer`) gaan via `scripts/gemini_tts.py`, dat het
   Interactions-verzoek naar `/gemini/v1beta/interactions` van de gateway post:
   LiteLLM's Google AI Studio pass-through. De gateway zet haar eigen
   Google-sleutel erin.
2. De repo leest `LITELLM_API_KEY` uit `.env`; `LITELLM_BASE_URL` is
   overschrijfbaar. `OPENROUTER_API_KEY` en `GOOGLE_AI_STUDIO_KEY` worden niet
   meer gelezen.
3. Model en modelbeleid blijven: `gemini-3.8-flash-lite-tts`, Flash nooit, en
   bestaande clips van de Flash- en AI Studio-era blijven geaccepteerd
   (ADR 0019).
4. De budgetrem is de eigen meter in `gemini_tts.usage()`: LiteLLM prijst de
   pass-through Interactions-route niet, dus de gateway-boekhouding is niet de
   bewaking. De prijstabel blijft die van Google.
5. De gateway moet `GEMINI_API_KEY` hebben; de repo bewaart die niet.

## Afgewezen

- **OpenRouter als route laten staan.** De eigenaar wil er vanaf; een tweede
  sleutel en boekhouding erbij is precies wat dit voorkomt.
- **Rechtstreeks naar Google AI Studio blijven gaan.** Dan moet de Google-sleutel
  in elke checkout staan; de gateway is er om dat te centraliseren.
- **LiteLLM's `/v1/audio/speech`-brug.** OpenAI-compatibel en met kostenboeking,
  maar `speech_metadata.style` verdwijnt, en daarmee de regie van elke stem.
- **LiteLLM's native `/v1beta/interactions`.** Dat vertaalt naar chat-completions
  voor de providers; voor audio en `annotations` is ongewijzigd doorgeven
  (pass-through) de veilige route.

## Gevolgen

- Eén sleutel in `.env`: `LITELLM_API_KEY`; de gateway beheert de Google-sleutel.
- `python scripts/gemini_tts.py` controleert de route; `--smoke` neemt één clip
  van twee woorden op.
- De kosten blijven gelijk (Google-tarieven); de gateway toont de pass-through
  mogelijk zonder prijs, dus vertrouw op `--budget` in de runner.
- De gateway moet bereikbaar zijn; is die down, dan werkt alleen de droogloop.
- Nieuwe clips loggen `via: litellm` in `tts.json`; oude logs houden hun
  `via`-waarde en blijven geldig.
