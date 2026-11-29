// B237: reads the older version's database (file://) and hands it to main.cjs: every message, the waiting-to-send marks and
// the per-computer values (passwords, PINs, stay-signed-in). Nothing is written and nothing is made: a database that isn't
// there is reported as none (opening it would make an empty one).
(function () {
  var NAME = "reach-medical-suite";
  var req = function (r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); };
  async function read() {
    var dbs = await indexedDB.databases();
    if (!dbs.some(function (d) { return d && d.name === NAME; })) return { none: true };
    var db = await new Promise(function (res, rej) {
      var r = indexedDB.open(NAME);
      r.onupgradeneeded = function () { try { r.transaction.abort(); } catch (e) { /* aborted */ } };   // not there after all: make nothing
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error("the older database couldn't be opened")); };
      r.onblocked = function () { rej(new Error("the older database is held open")); };
    });
    try {
      var names = ["changes", "outbox", "meta"];
      if (!names.every(function (n) { return db.objectStoreNames.contains(n); })) return { none: true };
      var tx = db.transaction(names, "readonly");
      var all = await Promise.all([req(tx.objectStore("changes").getAll()), req(tx.objectStore("outbox").getAllKeys()), req(tx.objectStore("meta").getAllKeys()), req(tx.objectStore("meta").getAll())]);
      return { changes: all[0], outbox: all[1].map(String), metaKeys: all[2].map(String), metaVals: all[3] };
    } finally { db.close(); }
  }
  read().then(function (r) { window.carryOut(r); }, function (e) { window.carryOut({ error: String((e && e.message) || e).slice(0, 200) }); });
})();
