// Lưu các chỗ sửa mô hình 3D: <thư mục hồ sơ>/<HM>/sua-mo-hinh.json. Mô hình gốc không bị đụng tới, mô hình đang dùng = gốc + nhật ký sửa (app/sua.js).
// Chỉ nhận các kiểu sửa mà app/sua.js biết, không nhận đường dẫn từ bên ngoài. Mỗi ngày giữ một bản trong sao-luu.
const fs = require("fs"), path = require("path"), Sua = require("./app/sua.js");
module.exports = function ({ thuMuc, goc, writeJson, sach }) {
  // thuMuc(mã): thư mục hồ sơ của hạng mục; goc(mã): { k: khóa đổi khi file mô hình đổi, m: mô hình gốc }
  const nho = new Map(), file = c => path.join(thuMuc(c), "sua-mo-hinh.json"), rieng = c => path.join(thuMuc(c), "ban-rieng"), gio = () => new Date().toISOString(), ma = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const ms = c => { try { return fs.statSync(file(c)).mtimeMs; } catch (e) { return 0; } };
  function doc(c) {   // file hỏng thì báo, không coi như trống kẻo lần lưu sau ghi đè mất
    const f = file(c); if (!fs.existsSync(f)) return []; try { const v = JSON.parse(fs.readFileSync(f, "utf8")); if (!Array.isArray(v.nk)) throw 0; return v.nk; } catch (e) { throw new Error(`Không đọc được ${f}. Bản sao từng ngày nằm trong thư mục "sao-luu" cạnh đó.`); }
  }
  const luuBan = (c, ten) => { const f = file(c); if (!fs.existsSync(f)) return; const b = path.join(thuMuc(c), "sao-luu", ten); if (fs.existsSync(b)) return; fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(f, b); };
  const ngay = () => { const d = new Date(), p = x => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  function ghi(c, nk) { luuBan(c, `sua-mo-hinh_${ngay()}.json`); writeJson(file(c), { v: 1, ma: c, nk }); nho.delete(c); }
  // mô hình đang dùng, nhớ lại tới khi file gốc hoặc file sửa đổi
  function ap(c) { const g = goc(c); if (!g) return null; const k = g.k + "|" + ms(c), x = nho.get(c); if (x && x.k === k) return x; const m = g.m; if (!m) return null; const nk = doc(c), y = { k, nk, goc: m, ...Sua.ap(m, nk) }; nho.set(c, y); return y; }
  const tin = x => ({ nk: x.nk, dung: x.dung, da: x.da });
  // so hai lần chạy: chỉ gửi khối đổi về màn hình
  function khac(a, b) { const A = new Map(a.model.elements.map(e => [e.id, e])), B = new Set(b.model.elements.map(e => e.id)); return { doi: b.model.elements.filter(e => { const o = A.get(e.id); return o !== e && JSON.stringify(o) !== JSON.stringify(e); }), xoa: a.model.elements.filter(e => !B.has(e.id)).map(e => e.id), sua: tin(b) }; }
  const can = c => ap(c) || (() => { throw new Error("Hạng mục này chưa có mô hình 3D"); })();
  const thu = (x, nk) => ({ nk, ...Sua.ap(x.goc, nk) });
  // y: một yêu cầu hoặc danh sách yêu cầu. Cả nhóm cùng được hoặc cùng không
  function sua(c, y, ai) {
    const x = can(c); let nk = x.nk.slice(), z = x; const L = Array.isArray(y) ? y : [y], moi = []; if (!L.length || L.length > 200) throw new Error("Số chỗ sửa mỗi lần từ 1 đến 200");
    for (const q of L) { const id = ma(), o = { id, luc: gio(), ai: ai === "Claude" ? "Claude" : "anh", ...Sua.soan(z.model, q, id) }; nk = [...nk, o]; z = thu(x, nk); const d = z.dung.find(d => d.id === id); if (d) throw new Error(d.vi); moi.push(id); }
    ghi(c, nk); return { ...khac(x, z), moi };
  }
  // quay lại một lần sửa (hoặc làm lại). Lần sửa sau dựa vào nó thì phải quay lại lần sau trước
  function bo(c, id, lam, ai) {
    const x = can(c), o = x.nk.find(o => o.id === id); if (!o) throw new Error("Không thấy lần sửa này"); if (!o.bo === !!lam) throw new Error(lam ? "Lần sửa này đang có hiệu lực" : "Lần sửa này đã được quay lại rồi");
    const nk = x.nk.map(q => { if (q.id !== id) return q; const r = { ...q }; if (lam) delete r.bo; else r.bo = { luc: gio(), ai: ai === "Claude" ? "Claude" : "anh" }; return r; }), z = thu(x, nk), cu = new Set(x.dung.map(d => d.id)), vuong = z.dung.filter(d => !cu.has(d.id));
    if (vuong.length) { const T = vuong.map(d => Sua.moTa(nk.find(q => q.id === d.id))); throw new Error(lam ? "Chưa làm lại được: " + vuong[0].vi.toLowerCase() : `Có lần sửa sau dựa vào chỗ này, quay lại lần đó trước: ${T.slice(0, 3).join(" | ")}`); } ghi(c, nk); return khac(x, z);
  }
  // chỗ đụng với bản mô hình mới: giữ chỗ đã sửa hay lấy theo bản mới
  function xuLy(c, id, giu, ai) {
    const x = can(c), d = x.dung.find(d => d.id === id); if (!d) throw new Error("Chỗ này không còn đụng nhau"); if (!giu) { const nk = x.nk.map(o => o.id === id ? { ...o, bo: { luc: gio(), ai: ai === "Claude" ? "Claude" : "anh", moi: 1 } } : o), z = thu(x, nk); ghi(c, nk); return khac(x, z); }
    const nk = x.nk.map(o => o.id === id ? { ...o, ep: 1 } : o), z = thu(x, nk), h = z.dung.find(d => d.id === id); if (h) throw new Error(h.vi + ". Hãy sửa lại trên bản mới rồi chọn lấy theo bản mới."); ghi(c, nk); return khac(x, z);
  }
  const TEN = /^(.+)\.json$/i;
  function luuRieng(c, ten) { const x = can(c), t = sach(ten || ""); if (!ten || !String(ten).trim()) throw new Error("Cần đặt tên cho bản lưu riêng"); const f = path.join(rieng(c), t + ".json"); if (fs.existsSync(f)) throw new Error(`Đã có bản "${t}", hãy đặt tên khác`); writeJson(f, { loai: "ban-rieng", ma: c, ten: t, luc: gio(), nk: x.nk, model: x.model }); return { ten: t, dir: rieng(c) }; }
  function dsRieng(c) { let L = []; try { L = fs.readdirSync(rieng(c)); } catch (e) { /* chưa có bản nào */ } return L.map(n => TEN.exec(n)).filter(Boolean).map(m => ({ ten: m[1].normalize("NFC"), ms: fs.statSync(path.join(rieng(c), m[0])).mtimeMs })).sort((a, b) => b.ms - a.ms); }
  function moRieng(c, ten) {
    const n = (() => { try { return fs.readdirSync(rieng(c)); } catch (e) { return []; } })().find(n => n.normalize("NFC") === String(ten).normalize("NFC") + ".json"); if (!n) throw new Error("Không thấy bản lưu riêng này"); const v = JSON.parse(fs.readFileSync(path.join(rieng(c), n), "utf8")); if (v.loai !== "ban-rieng" || !Array.isArray(v.nk)) throw new Error("File bản lưu riêng không đúng");
    const x = can(c), z = thu(x, v.nk); luuBan(c, `sua-mo-hinh_truoc-khi-mo-${ma()}.json`); ghi(c, v.nk); return khac(x, z);
  }
  return { ap, tin, sua, bo, xuLy, luuRieng, dsRieng, moRieng, ms };
};
