const { contextBridge, ipcRenderer } = require("electron");
const c = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld("PC", {
  model: () => c("model:get"), pickModel: () => c("model:pick"), site: () => c("site:get"), siteMau: m => c("site:mau", m), nav: code => c("nav", code), os: () => c("os:read"), td: () => c("td:read"), nkList: () => c("nk:list"), nkRead: n => c("nk:read", n),
  get: k => c("store:get", k), set: (k, v) => c("store:set", k, v), cfg: () => c("cfg:get"), pick: k => c("cfg:pick", k), auto: () => c("cfg:auto"), ai: t => c("ai:open", t),
  hsGet: hm => c("hs:get", hm), hsSave: (hm, v) => c("hs:save", hm, v), hsAttach: (hm, d) => c("hs:attach", hm, d), hsWrite: (hm, d, n, b) => c("hs:write", hm, d, n, b), hsImg: (hm, r) => c("hs:img", hm, r), hsLoi: (hm, h, d) => c("hs:loi", hm, h, d), hsGoi: (hm, t) => c("hs:goi", hm, t), hsNhan: () => c("hs:nhan"), hsForms: hm => c("hs:forms", hm), hsOpen: (hm, r) => c("hs:open", hm, r), hsTrash: (hm, r) => c("hs:trash", hm, r), hsExport: (hm, n, t, f, p) => c("hs:export", hm, n, t, f, p),
  luuBc: (hm, n, d) => c("bc:luu", hm, n, d), anhList: hm => c("anh:list", hm), anhImg: (hm, d, i) => c("anh:img", hm, d, i), onAnh: f => ipcRenderer.on("anh:changed", () => f()), onNk: f => ipcRenderer.on("nk:changed", () => f()),
  suaMh: (m, y, ai) => c("mh:sua", m, y, ai), boSua: (m, id, lam, ai) => c("mh:bo", m, id, lam, ai), xuLySua: (m, id, giu, ai) => c("mh:xuly", m, id, giu, ai), luuRieng: (m, t) => c("mh:luu", m, t), dsRieng: m => c("mh:ban", m), moRieng: (m, t) => c("mh:mo", m, t), klRead: hm => c("kl:read", hm), ddRead: hm => c("dd:read", hm), knGhi: b => c("kn:ghi", b),
  knGet: () => c("kn:get"), knBat: b => c("kn:bat", b), knCai: () => c("kn:cai"),
  onTd: f => ipcRenderer.on("td:changed", () => f())
});
