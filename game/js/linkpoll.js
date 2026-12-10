// When scene3d.js may ask the GPU whether a program has linked (KHR_parallel_shader_compile, COMPLETION_STATUS). Every question is a
// synchronous round trip to the GPU process, so not on every draw. But not one question per poll moment for all programs together either:
// then a freshly built room (an interior set with ~30 new programs) got one answer per slow frame and stayed invisible for seconds, because
// the link guard draws a material only once all of its programs are known to be linked (F3m, quality round 0.70). Now every poll moment
// (every `ms`) may ask a short run of DIFFERENT programs (`batch`): the first question waits out the GPU process backlog, the ones right
// after it are short. One program is asked at most once per `ms`, so a shared program that comes by ten times in a frame costs one question.
// Pure (no GL): scripts/linkpoll_test.mjs.
export const LINK_POLL_MS = 25;
export const LINK_POLL_BATCH = 12;

export function createLinkPoll({ ms = LINK_POLL_MS, batch = LINK_POLL_BATCH } = {}) {
  let windowEnd = -Infinity, left = 0;
  // May program p (an object; the poller notes its last question on it) be asked at time `now` (ms)?
  return function turn(p, now) {
    if (p._polledAt !== undefined && now - p._polledAt < ms) return false;
    if (now >= windowEnd) { windowEnd = now + ms; left = batch; }
    if (left <= 0) return false;
    left--;
    p._polledAt = now;
    return true;
  };
}
