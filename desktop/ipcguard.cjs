'use strict';
// #1602 (audit 13-12, veiligheid 20): elk IPC-bericht komt alleen aan als het uit het hoofdframe van het spel zelf komt (app://game).
// Eén poort vóór alle registraties, zodat een nieuwe handler hem niet kan vergeten. Geweigerd: handle geeft null, on doet niets
// (een synchrone vraag krijgt null als antwoord).
function guardIpc(ipcMain, toegestaan) {
  const on = ipcMain.on.bind(ipcMain), handle = ipcMain.handle.bind(ipcMain);
  ipcMain.on = (kanaal, fn) => on(kanaal, (e, ...a) => { if (!toegestaan(e)) { e.returnValue = null; return undefined; } return fn(e, ...a); });
  ipcMain.handle = (kanaal, fn) => handle(kanaal, (e, ...a) => (toegestaan(e) ? fn(e, ...a) : null));
  return ipcMain;
}
module.exports = { guardIpc };
