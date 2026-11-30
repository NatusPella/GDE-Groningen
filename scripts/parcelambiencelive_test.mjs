// Decor op percelen (game/js/parcelambiencelive.js): een perceel van jou OF van een medespeler in de sessie krijgt geen decor, zodat host en gast
// hetzelfde zien (AI-review 30-11).   node scripts/parcelambiencelive_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { perceelBezet } = await import('../game/js/parcelambiencelive.js');
const bz = { parcels: { 'p-1': { lg: false } } };
const claims = { 'p-2': { name: 'Medespeler', color: '#3a7bd5' } };
const claimOf = (id) => claims[id] || null;

assert.equal(perceelBezet(bz, 'p-1', claimOf), true, 'je eigen perceel: geen decor');
assert.equal(perceelBezet(bz, 'p-2', claimOf), true, 'het perceel van een medespeler: ook geen decor');
assert.equal(perceelBezet(bz, 'p-3', claimOf), false, 'een perceel dat niemand heeft krijgt decor');
assert.equal(perceelBezet(bz, 'p-2', null), false, 'zonder sessie (geen claims) telt alleen je eigen bezit');
assert.equal(perceelBezet(bz, 'p-2', () => undefined), false, 'een claim die niet bestaat telt niet');
console.log('parcelambiencelive_test: 5 controles ok');
