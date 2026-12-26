const { contextBridge, ipcRenderer } = require("electron");
const c = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld("PC", {
  model: () => c("model:get"), pickModel: () => c("model:pick"), td: () => c("td:read"), nkList: () => c("nk:list"), nkRead: n => c("nk:read", n),
  get: k => c("store:get", k), set: (k, v) => c("store:set", k, v), cfg: () => c("cfg:get"), pick: k => c("cfg:pick", k), auto: () => c("cfg:auto"), ai: t => c("ai:open", t),
  onTd: f => ipcRenderer.on("td:changed", () => f())
});
