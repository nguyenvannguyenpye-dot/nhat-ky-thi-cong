const { contextBridge, ipcRenderer } = require("electron");
const inv = (c, ...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld("NKD", {
  desktop: true,
  getCfg: () => inv("cfg:get"),
  setCfg: p => inv("cfg:set", p),
  autoCfg: () => inv("cfg:auto"),
  pickDir: key => inv("dir:pick", key),
  pickFile: key => inv("file:pick", key),
  tdRead: () => inv("td:read"),
  saveReport: (name, ab) => inv("report:save", name, ab),
  openPath: p => inv("path:open", p),
  save: (name, ab) => inv("diary:save", name, ab),
  flush: () => inv("diary:flush"),
  pending: () => inv("diary:pending"),
  list: () => inv("diary:list"),
  read: name => inv("diary:read", name),
  open: (name, ab) => inv("file:open", name, ab),
  reveal: name => inv("file:reveal", name),
  saveAs: (name, ab) => inv("file:saveAs", name, ab),
  photosFor: iso => inv("photos:for", iso),
  readClip: () => inv("clip:read"),
  writeClip: t => inv("clip:write", t),
  online: () => inv("net:online")
});
