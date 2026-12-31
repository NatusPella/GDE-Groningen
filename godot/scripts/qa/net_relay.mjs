// A bad network between the game windows and a server on this computer: a UDP relay (ENet is UDP only) that adds
// latency and jitter (and so reordering), loses and doubles packets, holds everything for a while (a stall) or
// drops everything (a cut). Only 127.0.0.1. Used by samen_qa.mjs (--net=name), or by hand:
// node godot/scripts/qa/net_relay.mjs --listen=24755 --target=24655 --net=slecht|erg|wisselend
// A client that lost the host also looks for it on the local network and may then find the server directly, past
// the relay: the log of the relay shows when no packet comes through it any more.

import dgram from 'node:dgram';
import { pathToFileURL } from 'node:url';

const slecht = { latency: 120, jitter: 80, loss: 0.05, dup: 0.01 };
const erg = { latency: 250, jitter: 150, loss: 0.15, dup: 0.02 };
// phases in seconds, repeated; each way gets the latency, so a round trip takes twice as long
export const networks = {
  goed: [{ seconds: 3600 }],
  slecht: [{ seconds: 3600, ...slecht }],
  erg: [{ seconds: 3600, ...erg }],
  wisselend: [
    { seconds: 90 }, { seconds: 60, ...slecht }, { seconds: 4, stall: true }, { seconds: 30, ...slecht },
    { seconds: 45, ...erg }, { seconds: 12, stall: true }, { seconds: 40, ...slecht }, { seconds: 45, cut: true },
  ],
};

export function startRelay({ listen, target, net = 'slecht', log = console.log }) {
  const phases = networks[net];
  if (!phases) throw new Error(`onbekend netwerk ${net}`);
  const start = Date.now();
  const total = phases.reduce((s, p) => s + p.seconds, 0);
  const phase = () => {
    let t = ((Date.now() - start) / 1000) % total;
    return phases.find((p) => (t -= p.seconds) < 0) || phases[0];
  };
  const front = dgram.createSocket('udp4');
  const clients = new Map();
  const held = [];
  let current, passed = 0, lost = 0;

  const send = (socket, data, port) => socket.send(data, port, '127.0.0.1', () => {});
  function pass(socket, data, port) {
    const p = phase();
    if (p.cut || (p.loss && Math.random() < p.loss)) { lost++; return; }
    if (p.stall) { held.push([socket, data, port]); return; }
    const times = p.dup && Math.random() < p.dup ? 2 : 1;
    for (let i = 0; i < times; i++) {
      const wait = (p.latency || 0) + (Math.random() * 2 - 1) * (p.jitter || 0);
      passed++;
      if (wait <= 0) send(socket, data, port);
      else setTimeout(() => send(socket, data, port), wait).unref();
    }
  }

  front.on('message', (data, from) => {
    let up = clients.get(from.port);
    if (!up) {
      up = dgram.createSocket('udp4');
      up.on('message', (answer) => pass(front, answer, from.port));
      up.on('error', () => {});
      up.bind(0, '127.0.0.1');
      clients.set(from.port, up);
      log(`relais: nieuwe speler (${clients.size})`);
    }
    pass(up, data, target);
  });
  front.on('error', (e) => log(`relais: ${e.message}`));
  front.bind(listen, '127.0.0.1');

  const clock = setInterval(() => {
    const p = phase();
    const name = p.cut ? 'verbroken' : p.stall ? 'stilstand' : p.latency ? `${p.latency}±${p.jitter} ms, ${p.loss * 100}% verlies` : 'goed';
    if (!p.stall) for (const [socket, data, port] of held.splice(0)) send(socket, data, port);
    if (name !== current) {
      current = name;
      log(`relais: ${name} (doorgelaten ${passed}, weg ${lost})`);
    }
  }, 100);

  return {
    stop() {
      clearInterval(clock);
      front.close();
      for (const socket of clients.values()) socket.close();
      log(`relais: gestopt (doorgelaten ${passed}, weg ${lost})`);
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
  startRelay({ listen: Number(args.listen || 24755), target: Number(args.target || 24655), net: args.net });
}
