// Herstelacties op de faalkaart (Opnieuw proberen, Missie overslaan, Lichte hulp):
// controleert de pure regels, live bijwerken en pauzeren van de kaart, de inline Lichte hulp-schakelaar,
// en dat de losse post-mislukking onderbrekingen weg zijn terwijl softlock-pill en pauzemenu blijven.
//   node scripts/faalkaart_herstel_test.mjs
import fs from 'node:fs';

let n = 0,
  fails = 0;
const ok = (c, name, info = '') => {
  n++;
  if (!c) {
    fails++;
    console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`);
  }
};
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// --- 1. Live DOM-sturing van bigmoment.js (houdVast, verleng, bijwerk, sluit) ---
{
  const timers = new Map();
  let nextId = 1;
  const origSet = globalThis.setTimeout;
  const origClr = globalThis.clearTimeout;
  const origRaf = globalThis.requestAnimationFrame;
  globalThis.setTimeout = (fn, ms) => {
    const id = nextId++;
    timers.set(id, { fn, ms });
    return id;
  };
  globalThis.clearTimeout = (id) => {
    timers.delete(id);
  };
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 0;
  };

  const mkClasses = () => {
    const s = new Set();
    return {
      // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
      add: (...a) => a.forEach((x) => s.add(x)),
      // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
      remove: (...a) => a.forEach((x) => s.delete(x)),
      toggle: (x, v) => {
        const on = v === undefined ? !s.has(x) : !!v;
        if (on) s.add(x);
        else s.delete(x);
        return on;
      },
      contains: (x) => s.has(x),
    };
  };
  const mkEl = () => {
    const attrs = {};
    const bevestig = { innerHTML: '', hidden: true };
    const hulpLbl = { textContent: 'Lichte hulp' };
    const hulpChip = { classList: mkClasses(), querySelector: (sel) => (sel === 'b' ? hulpLbl : null) };
    return {
      className: '',
      innerHTML: '',
      style: { setProperty() {} },
      classList: mkClasses(),
      attrs,
      setAttribute(k, v) {
        attrs[k] = String(v);
      },
      getAttribute(k) {
        return attrs[k];
      },
      remove() {},
      querySelector(sel) {
        if (sel === '.bm-bevestig') return bevestig;
        if (sel === '.bm-i-hulp') return hulpChip;
        return null;
      },
      querySelectorAll() {
        return [];
      },
      _bevestig: bevestig,
      _hulpChip: hulpChip,
      _hulpLbl: hulpLbl,
    };
  };

  const docEl = { classList: mkClasses(), style: { setProperty() {} } };
  docEl.classList.add('rustig-drukwerk');
  globalThis.document = {
    head: { appendChild() {} },
    body: { appendChild() {}, classList: mkClasses() },
    documentElement: docEl,
    createElement: mkEl,
    querySelector: () => null,
    activeElement: null,
    pointerLockElement: null,
  };
  globalThis.window = { addEventListener() {}, removeEventListener() {}, location: { search: '' }, innerHeight: 900 };
  globalThis.localStorage = {
    _m: {},
    getItem(k) {
      return Object.hasOwn(this._m, k) ? this._m[k] : null;
    },
    setItem(k, v) {
      this._m[k] = String(v);
    },
    removeItem(k) {
      delete this._m[k];
    },
  };
  globalThis.location = { search: '' };

  const BM = await import('../game/js/bigmoment.js');
  const h = BM.showBigMoment({
    ...BM.momentVanBanner({ kind: 'fail', title: 'Sikkom.', reason: 'De tijd was op.', missie: 'Testmissie' }),
    opnieuwToets: '<span class="hud-key">Enter</span>',
    overslaanToets: '<span class="hud-key">O</span>',
    hulpToets: '<span class="hud-key">H</span>',
    hulpAan: false,
  });
  ok(!!h && !!h.el, 'showBigMoment geeft el en sturing terug');
  ok(
    h.el.innerHTML.includes('bm-i-opnieuw') &&
      h.el.innerHTML.includes('bm-i-overslaan') &&
      h.el.innerHTML.includes('bm-i-hulp'),
    'alle drie herstelacties staan op de faalkaart',
  );
  ok(
    timers.size === 1 && [...timers.values()][0].ms === BM.MISLUKT_ACTIES_MS,
    'auto-sluit timer gebruikt de verlengde tijd',
  );

  // Eerste druk op O: houdVast pauzeert auto-sluiten en toont bevestigingsregel
  h.houdVast();
  ok(timers.size === 0, 'houdVast pauzeert het automatisch sluiten van de faalkaart');
  h.bijwerk({
    overslaanVraag: 'Geen volle beloning (je krijgt €275, de helft). Druk nog eens op O.',
    overslaanVraagTekst: 'Geen volle beloning (je krijgt €275, de helft). Druk nog eens op O.',
  });
  ok(
    h.el._bevestig.hidden === false && /€275/.test(h.el._bevestig.innerHTML),
    'bevestigingsregel toont de halve beloning',
  );
  ok(/€275/.test(h.el.getAttribute('aria-label')), 'aria-label werkt mee bij bevestiging');

  // H schakelt Lichte hulp aan
  h.bijwerk({ hulpAan: true });
  ok(
    h.el._hulpChip.classList.contains('aan') && h.el._hulpLbl.textContent === 'Lichte hulp aan',
    'bijwerk zet Lichte hulp visueel aan',
  );
  ok(/Lichte hulp staat aan/.test(h.el.getAttribute('aria-label')), 'aria-label meldt dat Lichte hulp aan staat');

  // verleng herstart de timer en sluit ruimt op
  h.verleng(BM.MISLUKT_ACTIES_MS);
  ok(timers.size === 1, 'verleng zet een nieuwe sluittimer');
  h.sluit();
  ok(h.el.classList.contains('uit'), 'sluit laat de faalkaart direct uitfaden');

  // --- 2. Assistlive: canOfferBannerHelp en toggleLightAssist ---
  const AL = await import('../game/js/assistlive.js');
  const ST = await import('../game/js/settings.js');
  const AS = await import('../game/js/assist.js');
  ok(!AL.canOfferBannerHelp('M01', 1), 'na 1 mislukking nog geen Lichte hulp op de faalkaart');
  ok(AL.canOfferBannerHelp('M01', 2), 'na 2 mislukkingen wel Lichte hulp op de faalkaart');
  const aan = AL.toggleLightAssist();
  const s1 = ST.getSettings();
  ok(
    aan === true &&
      s1.helpTime === AS.HELP_PRESETS.licht.helpTime &&
      s1.helpDamage === AS.HELP_PRESETS.licht.helpDamage &&
      s1.helpGates === AS.HELP_PRESETS.licht.helpGates,
    'toggleLightAssist past HELP_PRESETS.licht toe',
  );
  ok(!AL.canOfferBannerHelp('M01', 2), 'als hulp al aan staat wordt hij niet opnieuw aangeboden');
  const uit = AL.toggleLightAssist();
  const s2 = ST.getSettings();
  ok(
    uit === false &&
      s2.helpTime === AS.HELP_PRESETS.uit.helpTime &&
      s2.helpDamage === AS.HELP_PRESETS.uit.helpDamage &&
      s2.helpGates === AS.HELP_PRESETS.uit.helpGates,
    'tweede keer toggleLightAssist zet hulp weer uit',
  );

  globalThis.setTimeout = origSet;
  globalThis.clearTimeout = origClr;
  globalThis.requestAnimationFrame = origRaf;
}

// --- 3. Koppeling in cinematics.js, story.js, missions.js en pausemenu.js ---
{
  const cine = read('game/js/cinematics.js');
  const story = read('game/js/story.js');
  const mis = read('game/js/missions.js');
  const menu = read('game/js/pausemenu.js');

  ok(
    /export function setOverslaanHaak\(fn\)/.test(cine) && /export function setHulpHaak\(fn\)/.test(cine),
    'cinematics.js exporteert setOverslaanHaak en setHulpHaak',
  );
  ok(
    /FAIL_ACTIONS_BANNER_TIME/.test(cine) && /banner\.gepauzeerd/.test(cine),
    'cinematics.js verlengt de faalkaart en pauzeert tijdens bevestiging',
  );
  ok(
    /w\.input\.wasPressed\('o'\)/.test(cine) && /w\.input\.consume\('o'\)/.test(cine),
    'cinematics.js vangt O op de actieve faalkaart',
  );
  ok(
    /w\.input\.wasPressed\('h'\)/.test(cine) && /w\.input\.consume\('h'\)/.test(cine),
    'cinematics.js vangt H op de actieve faalkaart',
  );

  ok(
    /setOverslaanHaak\(bannerSkipAction\)/.test(story) && /setHulpHaak\(bannerHelpAction\)/.test(story),
    'story.js registreert beide haken bij initStory',
  );
  ok(
    /groepAkkoord\(world, 'verhaalstap'/.test(
      story.slice(story.indexOf('function bannerSkipAction'), story.indexOf('function bannerHelpAction')),
    ),
    'overslaan vanaf de faalkaart loopt via groepAkkoord',
  );

  const onFailedSrc = story.slice(story.indexOf('function onFailed('), story.indexOf('function onGated('));
  ok(!/rt\.skipUntil/.test(onFailedSrc), 'onFailed start geen 30s vrij-rondlopen O-pill meer');
  ok(!/Menu, Spel, Overzicht, Vastgelopen/.test(onFailedSrc), 'onFailed toont geen 6s menupad-toast meer');
  ok(
    /if \(!hulpOpKaart\(\)\) rt\.helpOffer =/.test(onFailedSrc) &&
      /isPadActive\(\) && !isTouchUi|!isPadActive\(\) && !isTouchUi\(\)/.test(story),
    'de vraag met knoppen blijft alleen voor controller en aanraakscherm',
  );
  ok(
    /herstel === true/.test(cine) && /herstel: true/.test(mis) && /herstel: true/.test(read('game/js/missionstory.js')),
    'alleen een eigen verhaalmissie biedt overslaan en hulp aan',
  );
  ok(
    (cine.match(/banner\.moment && banner\.moment\.el && w/g) || []).length === 2,
    'O en H werken alleen als de kaart echt in beeld staat',
  );

  // Niet-mislukking softlocks (gated, vastgelopen) en pauzemenu blijven behouden
  ok(
    /SKIP_GATED_S/.test(story) && /rt\.skipUntil = world\.time \+ SKIP_OFFER_S/.test(story),
    'gated softlock-pill blijft bestaan',
  );
  ok(/offer-skip/.test(story) && /REMIND_SKIP_STALL_S/.test(story), 'vastgelopen softlock-pill blijft bestaan');
  ok(/Vastgelopen\? Sla deze missie over/.test(menu), 'pauzemenu houdt Vastgelopen? Sla deze missie over');

  // hooks.failed draait vóór de faalkaart zodat state.fails bijgewerkt is
  const failActiveSrc = mis.slice(
    mis.indexOf('export function failActiveMission('),
    mis.indexOf('export function cancelActiveMission('),
  );
  const failSrc = mis.slice(mis.indexOf('function fail(world, def, reason)'), mis.indexOf('function endInFailure('));
  ok(
    failActiveSrc.indexOf('hooks.failed(world, i)') < failActiveSrc.indexOf('playMissionFailed('),
    'failActiveMission telt mislukking vóór de faalkaart',
  );
  ok(
    failSrc.indexOf('hooks.failed(world, i)') < failSrc.indexOf('playStoryFail('),
    'fail telt mislukking vóór de faalkaart',
  );
}

console.log(`faalkaart_herstel_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
