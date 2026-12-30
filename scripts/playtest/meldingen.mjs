#!/usr/bin/env node
// Turns the folder of "Meld dit" reports (user://meldingen) into one readable Markdown overview with thumbnails.
// Usage: node scripts/playtest/meldingen.mjs [folder] [--uit=file.md]
// Without a folder: the one the game writes to on this computer. Everything stays local.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function defaultFolder(platform = process.platform, env = process.env, home = homedir()) {
  const base =
    platform === 'win32'
      ? join(env.APPDATA ?? join(home, 'AppData', 'Roaming'), 'Godot')
      : platform === 'darwin'
        ? join(home, 'Library', 'Application Support', 'Godot')
        : join(env.XDG_DATA_HOME ?? join(home, '.local', 'share'), 'godot');
  return join(base, 'app_userdata', 'GDE Groningen', 'meldingen');
}

/** Every report in the folder, newest first; a folder that cannot be read is named, not skipped in silence. */
export function readReports(folder) {
  const reports = [];
  const broken = [];
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    // .tmp is a report that was never finished
    if (!entry.isDirectory() || entry.name.endsWith('.tmp')) continue;
    try {
      const data = JSON.parse(readFileSync(join(folder, entry.name, 'melding.json'), 'utf8'));
      reports.push({ name: entry.name, data, picture: existsSync(join(folder, entry.name, 'screenshot.png')) });
    } catch {
      broken.push(entry.name);
    }
  }
  reports.sort((a, b) => b.name.localeCompare(a.name));
  return { reports, broken };
}

// what a player typed must not become markup
const plain = (text) =>
  String(text)
    .replace(/\s+/g, ' ')
    .replace(/[\\`*_[\]<>#|]/g, '\\$&');
const present = (...parts) => parts.filter((p) => p !== null && p !== undefined && p !== '').join(', ');

function facts(d) {
  const rows = [];
  const add = (name, value) => {
    if (value) rows.push(`- ${name}: ${value}`);
  };
  const p = d.position;
  add(
    'Plek',
    present(
      d.district && plain(d.district),
      d.town && d.town !== d.district && plain(d.town),
      p && `x ${p.x}, y ${p.y}, kijkrichting ${p.heading}°${p.indoors ? ', binnen' : ''}`,
    ),
  );
  add('Open scherm', d.screen && plain(d.screen));
  add('In het spel', present(d.day && `dag ${d.day}`, d.time));
  add('Voertuig', d.vehicle ? `${plain(d.vehicle.id)} (${d.vehicle.kmh} km/u)` : 'te voet');
  if (d.story)
    add(
      'Verhaal',
      `${plain(d.story.step)} "${plain(d.story.title)}"${d.story.running ? `, bezig (onderdeel ${d.story.stage + 1})` : ', nog niet gestart'}`,
    );
  if (d.sideJob)
    add(
      'Bijbaan',
      present(
        plain(d.sideJob.name),
        d.sideJob.goal && plain(d.sideJob.goal),
        d.sideJob.total > 1 && `${d.sideJob.done}/${d.sideJob.total}`,
      ),
    );
  add('Activiteit', d.activity && plain(d.activity));
  if (d.multiplayer && d.multiplayer.role !== 'solo')
    add('Samen spelen', `${d.multiplayer.role === 'guest' ? 'gast' : 'host'}, ${d.multiplayer.players} spelers`);
  const g = d.graphics;
  if (g)
    add('Beeld', present(g.quality, g.window, g.windowMode, `schaal ${g.resolution}`, g.adapter && plain(g.adapter)));
  const f = d.frameTimes;
  if (f?.frames) {
    add(
      'Beeldtijden',
      `laatste ${f.seconds} s: mediaan ${f.medianMs} ms, p99 ${f.p99Ms} ms, traagste ${f.maxMs} ms, ${f.slowFrames} boven 50 ms`,
    );
    add(
      'Haperingen',
      f.hitches
        .slice(0, 5)
        .map((h) => `${h.ms} ms (${h.secondsAgo} s ervoor)`)
        .join(', '),
    );
  }
  add('Versie', present(d.version, d.system?.os));
  return rows;
}

export function overview({ reports, broken }, prefix = '') {
  const out = ['# Meldingen uit de speeltest', ''];
  if (!reports.length) out.push('Nog geen meldingen.', '');
  else {
    const counts = new Map();
    for (const r of reports) counts.set(r.data.categoryLabel, (counts.get(r.data.categoryLabel) ?? 0) + 1);
    out.push(
      `${reports.length} meldingen: ${[...counts].map(([label, n]) => `${label} ${n}`).join(', ')}.`,
      '',
      '| Beeld | Soort | Waar | Toelichting |',
      '|---|---|---|---|',
    );
    for (const r of reports) {
      const thumb = r.picture
        ? `<a href="${prefix}${r.name}/screenshot.png"><img src="${prefix}${r.name}/screenshot.png" width="200" alt="${r.name}"></a>`
        : 'geen';
      out.push(
        `| ${thumb} | [${plain(r.data.categoryLabel)}](#${r.name.toLowerCase()}) | ${plain(r.data.district ?? '')} | ${plain(r.data.note ?? '')} |`,
      );
    }
    out.push('');
    for (const r of reports) {
      const d = r.data;
      out.push(`<a id="${r.name.toLowerCase()}"></a>`, '', `## ${plain(d.categoryLabel)}: ${d.reportedAt}`, '');
      if (d.note) out.push(`> ${plain(d.note)}`, '');
      if (r.picture)
        out.push(
          `<a href="${prefix}${r.name}/screenshot.png"><img src="${prefix}${r.name}/screenshot.png" width="640" alt="${r.name}"></a>`,
          '',
        );
      out.push(...facts(d), `- Map: \`${r.name}\``, '');
      if (d.errors?.length)
        out.push(
          '<details><summary>Laatste fouten uit het logboek</summary>',
          '',
          '```',
          ...d.errors.map((e) => String(e).replaceAll('```', "'''")),
          '```',
          '',
          '</details>',
          '',
        );
    }
  }
  if (broken.length) out.push(`Niet te lezen: ${broken.join(', ')}.`, '');
  return out.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const folder = resolve(args.find((a) => !a.startsWith('--')) ?? defaultFolder());
  if (!existsSync(folder)) {
    console.error(`Geen map met meldingen: ${folder}`);
    process.exit(1);
  }
  const target = resolve(args.find((a) => a.startsWith('--uit='))?.slice(6) ?? join(folder, 'overzicht.md'));
  const read = readReports(folder);
  const prefix = relative(dirname(target), folder).replaceAll('\\', '/');
  writeFileSync(target, overview(read, prefix ? `${encodeURI(prefix)}/` : ''));
  console.log(`${read.reports.length} meldingen in ${target}`);
}
