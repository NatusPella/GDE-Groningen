// Unified pre-boot new-game setup screen (newgamesetupui.js), benchmark skip prompt (startscreen.js),
// and post-setup modal skipping (difficultyui.js, karaktermakerui.js):
//   node scripts/newgamesetupui_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
globalThis.window = globalThis;
globalThis.navigator ??= {};
const listeners = [];
globalThis.addEventListener = (ev, f) => {
  if (ev === 'keydown') listeners.push(f);
};
globalThis.removeEventListener = (ev, f) => {
  const i = listeners.indexOf(f);
  if (i >= 0) listeners.splice(i, 1);
};
globalThis.document = {
  addEventListener() {},
  removeEventListener() {},
  getElementById: () => null,
  hidden: false,
  body: null,
  head: null,
  activeElement: null,
};

const S = await import('../game/js/newgamesetupui.js');
const D = await import('../game/js/difficulty.js');
const DC = await import('../game/js/difficultycard.js');
const DU = await import('../game/js/difficultyui.js');
const SW = await import('../game/js/startwoning.js');
const KM = await import('../game/js/karaktermaker.js');
const KU = await import('../game/js/karaktermakerui.js');

let n = 0;
const t = async (name, fn) => {
  try {
    await fn();
    n++;
  } catch (e) {
    e.message = `${name}: ${e.message}`;
    throw e;
  }
};

function makeFakeDom() {
  let items = [];
  let removed = false;
  const el = {
    id: '',
    className: '',
    html: '',
    remove() {
      removed = true;
    },
    set innerHTML(html) {
      el.html = html;
      items = [...html.matchAll(/<button[^>]*data-ng-k="([^"]+)"[^>]*>/g)].map((m) => {
        const tag = m[0];
        const ds = { ngK: m[1] };
        const grab = (attr, key) => {
          const mm = tag.match(new RegExp(`${attr}="([^"]+)"`));
          if (mm) ds[key] = mm[1];
        };
        grab('data-ng-group', 'ngGroup');
        grab('data-ng-act', 'ngAct');
        grab('data-niveau', 'niveau');
        grab('data-woning', 'woning');
        grab('data-rij', 'rij');
        grab('data-optie', 'optie');
        return {
          tag,
          dataset: ds,
          focus() {
            document.activeElement = this;
          },
          hasAttribute: (a) => tag.includes(a),
        };
      });
    },
    get innerHTML() {
      return el.html;
    },
    querySelectorAll: (sel) => (sel === '[data-ng-k]' ? items : []),
    querySelector: () => null,
    addEventListener(ev, fn) {
      el['on' + ev] = fn;
    },
  };
  document.createElement = () => el;
  document.body = {
    appendChild() {},
    classList: { toggle() {}, contains: () => false, add() {}, remove() {} },
    style: {},
  };
  document.head = { appendChild() {} };
  document.activeElement = null;
  return {
    el,
    get items() {
      return items;
    },
    get removed() {
      return removed;
    },
    key(k, extra = {}) {
      const e = {
        key: k,
        repeat: false,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
        preventDefault() {},
        stopPropagation() {},
        ...extra,
      };
      // biome-ignore lint/suspicious/useIterableCallbackReturn: compacte nepomgeving in de test
      listeners.slice().forEach((f) => f(e));
    },
    click(item) {
      el.onclick({ target: { closest: (sel) => (sel === '[data-ng-k]' ? item : null) } });
    },
  };
}

await t('HTML includes all three sections with safe defaults pre-selected and Dutch copy', () => {
  const html = S.newGameSetupHtml();
  assert.match(html, /role="dialog"[^>]*aria-modal="true"[^>]*aria-labelledby="ng-titel"/);
  assert.match(html, /Moeilijkheid/);
  assert.match(html, /Startwoning/);
  assert.match(html, /Uiterlijk en kleding/);
  assert.match(html, /data-niveau="standaard"[^>]*aria-pressed="true"/, 'Standaard difficulty pre-selected');
  assert.match(html, /data-woning="toren"[^>]*aria-pressed="true"/, 'Toren apartment pre-selected');
  assert.match(html, /data-ng-act="start"[^>]*aria-keyshortcuts="Enter"[^>]*>Spel starten/);
  assert.match(html, /data-ng-act="cancel"[^>]*aria-keyshortcuts="Escape"[^>]*>Terug/);
  assert.equal((html.match(/data-niveau=/g) || []).length, 3, 'three difficulty presets');
  assert.equal((html.match(/data-woning=/g) || []).length, 4, 'four Paddepoel apartments');
  assert.ok(!/\b(Start Game|Cancel|Difficulty|Apartment|Appearance)\b/.test(html), 'player-visible text is Dutch only');
});

await t(
  'default launch: Enter on Spel starten commits all three defaults and skips post-benchmark modals',
  async () => {
    SW.resetStartwoning();
    KM.wistWachtend();
    DU.takeMenuDifficulty();
    await KU.askNewGameLook({ testmodus: true });

    const dom = makeFakeDom();
    const promise = S.openNewGameSetup({ overMenu: true });
    assert.equal(document.activeElement.dataset.ngK, 'act:start', 'initial focus is on Spel starten');

    dom.key('Enter');
    const res = await promise;
    assert.ok(res && res.difficulty.level === 'standaard' && res.apartment === 'toren');
    assert.equal(dom.removed, true);
    assert.equal(listeners.length, 0);

    // Subsequent boot calls must consume recorded choices without opening secondary modals
    let openedDiff = 0;
    await DU.askNewGameDifficulty({
      plan: DC.difficultyPlan(),
      fresh: true,
      open: async () => {
        openedDiff++;
        return { level: 'uitdagend', custom: {} };
      },
    });
    assert.equal(openedDiff, 0, 'chooseDifficulty does not open a secondary difficulty modal');
    assert.equal(D.getDifficulty().level, 'standaard');
    assert.equal(SW.getStartwoning().id, 'toren');
    assert.equal(SW.getStartwoning().gekozen, true);
    assert.equal(KM.heeftWachtend(), true, 'character look is queued for world init');
    assert.equal(
      await KU.askNewGameLook({ testmodus: false }),
      true,
      'chooseLook skips secondary character maker modal',
    );
  },
);

await t('full customization: changing difficulty, apartment, and look inline commits all choices', async () => {
  SW.resetStartwoning();
  KM.wistWachtend();
  DU.takeMenuDifficulty();
  await KU.askNewGameLook({ testmodus: true });

  const dom = makeFakeDom();
  const promise = S.openNewGameSetup({ overMenu: true });

  // Select Pittig difficulty
  dom.click(dom.items.find((x) => x.dataset.ngK === 'diff:uitdagend'));
  assert.match(dom.el.html, /data-niveau="uitdagend"[^>]*aria-pressed="true"/);

  // Expand custom options and step an option
  dom.click(dom.items.find((x) => x.dataset.ngK === 'act:custom'));
  assert.ok(
    dom.items.some((x) => x.dataset.optie === 'trafficDensity'),
    'custom options expanded inline',
  );

  // Select De hoekflat apartment
  dom.click(dom.items.find((x) => x.dataset.ngK === 'apt:hoek'));
  assert.match(dom.el.html, /data-woning="hoek"[^>]*aria-pressed="true"/);

  // Randomize look and switch to Tessa
  dom.click(dom.items.find((x) => x.dataset.ngK === 'act:randomize'));
  dom.click(dom.items.find((x) => x.dataset.ngK === 'wie:anita'));
  assert.match(dom.el.html, /data-ng-act="wie:anita"[^>]*aria-pressed="true"/);

  // Confirm
  dom.click(dom.items.find((x) => x.dataset.ngK === 'act:start'));
  const res = await promise;
  assert.equal(res.difficulty.level, 'uitdagend');
  assert.equal(res.apartment, 'hoek');
  assert.equal(SW.getStartwoning().id, 'hoek');
  assert.equal(KM.heeftWachtend(), true);

  let openedDiff = 0;
  await DU.askNewGameDifficulty({
    plan: DC.difficultyPlan(),
    fresh: true,
    open: async () => {
      openedDiff++;
      return { level: 'ontspannen', custom: {} };
    },
  });
  assert.equal(openedDiff, 0);
  assert.equal(D.getDifficulty().level, 'uitdagend');
  assert.equal(await KU.askNewGameLook({ testmodus: false }), true);
});

await t('Escape cancels cleanly without committing changes or leaking listeners', async () => {
  SW.resetStartwoning();
  KM.wistWachtend();
  DU.takeMenuDifficulty();
  await KU.askNewGameLook({ testmodus: true });

  const dom = makeFakeDom();
  const promise = S.openNewGameSetup({ overMenu: true });
  dom.click(dom.items.find((x) => x.dataset.ngK === 'diff:uitdagend'));
  dom.click(dom.items.find((x) => x.dataset.ngK === 'apt:dak'));

  dom.key('Escape');
  const res = await promise;
  assert.equal(res, null, 'Escape resolves with null');
  assert.equal(dom.removed, true);
  assert.equal(listeners.length, 0);
  assert.equal(DU.takeMenuDifficulty(), null, 'no difficulty committed on cancel');
  assert.equal(SW.getStartwoning().gekozen, false, 'no apartment committed on cancel');
  assert.equal(KM.heeftWachtend(), false, 'no look committed on cancel');
  assert.equal(await KU.askNewGameLook({ testmodus: true }), false, 'look not marked handled on cancel');
});

await t('Tab and arrow keys move cleanly across controls', async () => {
  const dom = makeFakeDom();
  const promise = S.openNewGameSetup({ overMenu: true });
  const first = dom.items[0];
  const last = dom.items[dom.items.length - 1];
  assert.equal(document.activeElement, last, 'starts on Spel starten (last item)');

  dom.key('Tab');
  assert.equal(document.activeElement, first, 'Tab wraps to first focusable item');
  dom.key('ArrowDown');
  assert.equal(document.activeElement, dom.items[1], 'ArrowDown moves to next control');
  dom.key('ArrowUp');
  assert.equal(document.activeElement, first, 'ArrowUp moves back');

  dom.key('Escape');
  await promise;
});

await t('wiring: launchchoiceui uses unified setup for solo and co-op; startscreen measures in the background', () => {
  const lc = read('game/js/launchchoiceui.js');
  assert.equal(
    (lc.match(/openNewGameSetup\(/g) || []).length,
    2,
    'both solo (kiesNiveau) and co-op (nieuwSpelKaarten) open unified setup',
  );
  assert.doesNotMatch(lc, /openStartwoningKaart/, 'no separate apartment modal chain in launchchoiceui');
  assert.doesNotMatch(lc, /askDifficultyInMenu/, 'no separate difficulty modal chain in launchchoiceui');

  const ss = read('game/js/startscreen.js');
  assert.doesNotMatch(
    ss,
    /Beeld instellen…/,
    'the first measurement runs in the background, without a waiting prompt (#1833)',
  );
});

console.log(`newgamesetupui_test: ${n}/${n} ok`);
process.exit(0);
