// Mono-geluid (toegankelijkheid, audit2 bevinding 11): voor wie aan één oor hoort of één luidspreker heeft. De uitgang van de AudioContext
// krijgt één kanaal; de browser voegt links en rechts samen en geeft het op beide kanten terug. Lokaal bij elke speler, niets over het net.
// Pure kern met een nagebootste bestemming te testen (scripts/monoaudio_test.mjs).
export function zetMono(dest, aan) {
  if (!dest) return false;
  try {
    dest.channelCountMode = 'explicit';
    dest.channelCount = aan ? 1 : Math.max(1, Math.min(2, dest.maxChannelCount || 2));
    return true;
  } catch (e) {
    return false; // een bestemming die het niet toelaat blijft zoals hij was
  }
}
