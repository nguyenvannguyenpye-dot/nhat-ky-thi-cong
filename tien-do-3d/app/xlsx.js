// Đọc giá trị ô trong file .xlsx (không đọc ảnh, định dạng). unzip: hàm unzipSync của fflate.
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(require("fflate").unzipSync); else root.Xlsx = f(root.T3.unzipSync); })(this, function (unzip) {
  const dec = new TextDecoder("utf-8");
  const unesc = s => s.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[e.toLowerCase()]);
  const attr = (s, n) => { const m = s.match(new RegExp("(?:^|\\s)" + n + '="([^"]*)"')); return m ? unesc(m[1]) : null; };
  const texts = s => { let o = ""; for (const m of s.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)) o += unesc(m[1]); return o; };
  const colNo = ref => { let n = 0; for (const c of ref.match(/^[A-Z]+/)[0]) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
  function load(buf) {
    let z; try { z = unzip(new Uint8Array(buf), { filter: f => /\.(xml|rels)$/.test(f.name) && !/drawings|media|theme/.test(f.name) }); } catch (e) { throw new Error("File không phải .xlsx hoặc bị hỏng"); }
    const get = p => z[p] ? dec.decode(z[p]) : "", wb = get("xl/workbook.xml"); if (!wb) throw new Error("File không phải bảng tính Excel");
    const rel = {}; for (const m of get("xl/_rels/workbook.xml.rels").matchAll(/<(?:\w+:)?Relationship\s([^>]*)>/g)) rel[attr(m[1], "Id")] = attr(m[1], "Target").replace(/^\//, "").replace(/^(?!xl\/)/, "xl/");
    const ss = [...get("xl/sharedStrings.xml").matchAll(/<(?:\w+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(m => texts(m[1]));
    return [...wb.matchAll(/<(?:\w+:)?sheet\s([^>]*)>/g)].map(m => ({ name: attr(m[1], "name").normalize("NFC"), rows: () => rows(get(rel[attr(m[1], "r:id")]), ss) }));
  }
  function rows(x, ss) {
    const out = [];
    for (const r of x.matchAll(/<(?:\w+:)?row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
      const a = [], i = +attr(r[1], "r") - 1;
      for (const c of (r[2] || "").matchAll(/<(?:\w+:)?c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const t = attr(c[1], "t"), body = c[2] || "", v = (body.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/) || [])[1]; let y = null;
        if (t === "s") y = v == null ? null : ss[+v]; else if (t === "inlineStr") y = texts(body); else if (t === "str" || t === "d") y = v == null ? null : unesc(v); else if (t === "e") y = null; else if (v != null && v !== "") y = Number(v);
        a[colNo(attr(c[1], "r"))] = y;
      }
      out[i] = a;
    }
    for (let i = 0; i < out.length; i++) out[i] = out[i] || []; return out;
  }
  return { load, sheet: (wb, re) => wb.find(s => re.test(s.name)) };
});
