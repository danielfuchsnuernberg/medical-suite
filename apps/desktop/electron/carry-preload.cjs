// B237: the hidden carry-over page's bridge (main.cjs). The page (carry.html + carry.js) runs under the old address (file://),
// where versions up to 143d8e6 kept this computer's data, and only reads it; its one way out is this: the answer to main.cjs.
// (The reading runs in the page itself: a preload's own world has no database under file://.)
const { contextBridge, ipcRenderer } = require("electron");
let sent = false;
contextBridge.exposeInMainWorld("carryOut", (r) => { if (sent) return; sent = true; ipcRenderer.send("carry:old", r); });
