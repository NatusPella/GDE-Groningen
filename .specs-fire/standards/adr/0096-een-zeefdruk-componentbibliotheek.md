# 0096 - Eén zeefdruk-componentbibliotheek met CSS-lagen en nultolerantie

- **Status:** besloten (bouwt voort op [ADR 0040](0040-zomerse-zeefdruk-als-designsysteem.md))
- **Datum:** 2026-12-24
- **Spec:** `DESIGN_SYSTEM.md`, `.specs-fire/standards/ui-taal.md`
- **Code:** `game/js/ds-tokens.css`, `game/js/ds-components.css`, `game/js/ds-screens.css`, `game/js/a11y.css`, `game/js/ds-keycap.css`, `game/js/ds-beweging.css`, `scripts/ds_laag_test.mjs`, `scripts/release/design_rules.mjs`, `scripts/ds_tokens_test.mjs`

## Context

Na ADR 0040 (zomerse zeefdruk als enig designsysteem) bleven er in de praktijk vier stijllagen naast elkaar bestaan:

1. Twee losse menubestanden (`menu.css` voor donker glas met `.gm`/`.m-bp`/`.m-bg`/`.m-bt`/`.m-kc` en `ds-menu-zeef.css` als zeefdruk-overschrijving erbovenop).
2. Verouderde tokenfamilies (`--ds-bg`/`--ds-tx`, `--g`/`--ink`/`--mut`/`--line`/`--red`, en oude `--hud-*`/`--gron-*` kleur- en glastokens) en een dubbele toetskapklasse (`.hud-key` naast `.ds-z-toets`).
3. 56 spelergerichte JS-modules die bij het starten zelf een `<style>`-blok in `document.head` injecteerden, waardoor CSS versnipperd was en cascade-volgorde afhing van importvolgorde.
4. Losse `z-index`-getallen en `!important`-overschrijvingen (onder meer 9 toetskap-resets in `a11y.css` en regels in `ds-keycap.css`), bewaakt door ratel-baselines (`scripts/ds_laag_basis.json`) in plaats van een harde nulgrens.

## Besluit

1. **Vaste CSS-laagvolgorde:** `game/js/ds-tokens.css` declareert als eerste regel `@layer reset, tokens, primitives, screens, a11y;`. Elk stylesheet onder `game/js/` staat in zijn vaste laag (`reset` en `primitives` in `ds-components.css`, `tokens` in `ds-tokens.css`, `screens` voor alle scherm-CSS, en `a11y` voor `a11y.css`, `ds-keycap.css` en `ds-beweging.css`).
2. **Eén token- en componentenset:** verouderde papier-, glas- en `.gm`-tokens zijn verwijderd uit `ds-tokens.css`. Alle knoppen gebruiken `.ds-z-knop*` en alle toetskappen gebruiken `.ds-z-toets` / `.ds-z-glyph` (`.m-bp`, `.m-bg`, `.m-bt`, `.m-kc` en `.hud-key` zijn verwijderd).
3. **Eén geconsolideerd scherm-stylesheet (`game/js/ds-screens.css`):** de vereenvoudigde zeefdruk-menuschil (ter vervanging van de verwijderde `menu.css` en `ds-menu-zeef.css`) en alle CSS uit de 56 spelergerichte inline `<style>`-modules staan samen in `game/js/ds-screens.css` binnen `@layer screens`, één keer geladen door `game/index.html` en `game/ds-galerij.html`. Alleen de ontwikkelschermen (`storydev.js`, `testmenu.js`, `trailer.js` en `sfx/sfxtest.js`) blijven buiten deze bundel.
4. **Volledige `--ds-laag-*`-schaal zonder losse `z-index`:** de laagtokens in `ds-tokens.css` dekken nu het volledige bereik van `0` (`--ds-laag-grond`) tot `9990` (`--ds-laag-top`, inclusief `--ds-laag-saveslots` en `--ds-laag-osk`). Alle losse numerieke `z-index`-waarden in CSS en spelergerichte JS zijn vervangen door `var(--ds-laag-*)`.
5. **Geen onnodige `!important`:** cascade-voorrang voor toegankelijkheid en toetskappen wordt deterministisch door `@layer a11y` opgelost. `!important` is alleen nog toegestaan in `@media (prefers-reduced-motion: reduce)` / `reduce-motion` en `cursor: none`.
6. **Nultolerantie in CI:** `scripts/ds_laag_basis.json` is verwijderd; `scripts/ds_laag_test.mjs` en `scripts/release/design_rules.mjs` falen op elke nieuwe losse `z-index`, `!important`, ontbrekende `@layer`, verouderde knop-/toetskapklasse of speler-inline `<style>`.

## Afgewezen

- **CSS-in-JS of een CSS-preprocessor / bundler (Sass, Tailwind, PostCSS):** in strijd met ADR 0006 (geen bundler) en `AGENTS.md` (strikt vanilla JS + CSS). Native `@layer` en CSS custom properties lossen de cascade zonder bouwstap op.
- **Ratel-baselines aanhouden (`ds_laag_basis.json`):** een ratel laat oude schuld oneindig staan en maakt het lastig te zien welke laag wint. Een directe opruiming naar nul met harde poort voorkomt terugval.
- **Dev-tooling (`storydev.js`, `testmenu.js`, `trailer.js`) ook naar `ds-screens.css` verhuizen:** deze hulpmiddelen zijn losstaande ontwikkelgereedschappen (ADR 0028) die de speler nooit ziet; hun stijlen hoeven niet met het spel mee te laden.

## Gevolgen

- Nieuwe UI-schermen plaatsen hun CSS in een `@layer screens`-stylesheet (of in `ds-screens.css`) en gebruiken uitsluitend `--ds-*`/`--mk-*`-tokens, `--ds-laag-*`, `.ds-z-knop*` en `.ds-z-toets`.
- Runtime-DOM-mutaties door 56 aparte `<style>`-injecties bij het opstarten vervallen; alle scherm-CSS is direct beschikbaar bij de eerste paint.
- De poorten `ds_laag_test.mjs`, `ds_tokens_test.mjs`, `ds3_ratel_test.mjs`, `keycap_maat_test.mjs` en `release_designrules_test.mjs` draaien met nultolerantie op nieuwe afwijkingen.
