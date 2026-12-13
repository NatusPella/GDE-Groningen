// GDE_TEST_VISIBLE=1: a test run you can watch. Pure helpers; main.js applies the result.
//
// Why: the test launchers (spelbot, story test, --clip, testbank) start the window with show:false and wait for
// 'ready-to-show'. With --in-process-gpu on the test machine that event can stay away for ever (the page renders, capturePage
// works, but the window itself is never shown), and a window that is shown behind another one, minimised or on a second
// screen is throttled or not painted at all. Result: the owner sees a white or no window while the test runs.
//
// What this mode does (only in an unpackaged build or with GDE_DEV=1, so never for players): the window is shown at once,
// at a fixed spot (top left), windowed 1280x720 (CSS px), on top of other windows, and neither the window nor the
// renderer is throttled. A test that sets its own --window-size or --clip/--trailer keeps that size.

const TRUE = /^(1|true|ja|aan|on)$/i;

function visibleTestMode(env = process.env, devtoolsActive = true) {
  return !!devtoolsActive && TRUE.test(String(env.GDE_TEST_VISIBLE || ''));
}

// BrowserWindow options on top of the normal ones; `sized` is true when a test run already forces a size
function visibleWindowOptions({ sized = false, frameless = false } = {}) {
  return {
    ...(sized ? {} : { width: 1280, height: 720, useContentSize: true, minWidth: 640, minHeight: 360 }),
    ...(frameless ? {} : { x: 0, y: 0 }),
    show: true,
    fullscreen: false,
    alwaysOnTop: true,
  };
}

// Chromium switches that keep painting at full pace for a window that is covered or in the background
function visibleSwitches() {
  return [['disable-renderer-backgrounding'], ['disable-background-timer-throttling'], ['disable-backgrounding-occluded-windows']];
}

module.exports = { visibleTestMode, visibleWindowOptions, visibleSwitches };
