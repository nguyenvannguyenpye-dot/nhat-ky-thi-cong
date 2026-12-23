"""Ghép trang HSE (src/index.html) với phần riêng của APK thành www/index.html."""
import re, pathlib
H = pathlib.Path(__file__).parent
s = (H/'src/index.html').read_text()
def r(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:80]); s = s.replace(a, b)
R = {'vietnamese': 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB', 'latin-ext': 'U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20C0', 'latin': 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212'}
faces = ''.join(f"@font-face{{font-family:'Be Vietnam Pro';font-weight:{w};src:url(lib/be-vietnam-pro-{k}-{w}-normal.woff2) format('woff2');unicode-range:{u}}}\n" for w in (400,500,600,700) for k, u in (('latin-ext', R['latin-ext']), ('vietnamese', R['vietnamese']), ('latin', R['latin'])))
s, n = re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis[^>]*>\n', '', s); assert n == 1
s, n = re.subn(r'<meta name="claude:search"[^>]*>\n', '', s); assert n == 1
r('<style>\n', '<style>\n' + faces); r('</style></head>', (H/'src/app.css').read_text() + '</style><script src="capacitor.js"></script></head>')
s = s.replace('#0c5148', '#0b2a5b').replace('#7fd3c0', '#9dbcf0').replace('#38a893', '#4a7fd6')
I = lambda n: f'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#{n}"/></svg>'
s, n = re.subn(r'<header id="hHome">.*?</header>', lambda _: '<header id="hHome"><svg class="i wm" viewBox="0 0 24 24" aria-hidden="true"><use href="#logo"/></svg><div class="wrap"><button class="ico" id="bSet" aria-label="Cài đặt"><svg class="i" viewBox="0 0 24 24" style="width:26px;height:26px" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><i class="dv"></i>' + I('logo') + '<h1>HSE<small>An toàn lao động công trường</small></h1></div></header>', s, flags=re.S); assert n == 1
s, n = re.subn(r'<div class="bar" id="bHome">.*?</div></div>', lambda _: '<div class="bar" id="bHome"><div class="wrap"><button class="sd" id="nBB">' + I('doc') + 'Biên bản</button><button id="shut" aria-label="Chụp ảnh">' + I('cam') + '</button><label class="btn sd">' + I('pic') + 'Chọn ảnh<input id="inPick" type="file" accept="image/*"></label></div></div><input id="inCam" type="file" accept="image/*" hidden>', s, flags=re.S); assert n == 1
r("$('scanT').textContent=`Đang tìm lỗi an toàn… ", "$('scanT').textContent=`AI đang tìm lỗi an toàn… ")
r('<script>\n{\nconst $=i=>', (H/'src/app.html').read_text() + f'<script>\nwindow.HSE_VER = "{(H/"VERSION").read_text().strip()}";\n' + (H/'src/app.js').read_text() + '</script>\n<script>\n{\nconst $=i=>')
r('const ERR={', "const ERR={bad_key:'Khóa Gemini không đúng hoặc đã bị xóa. Vào Cài đặt ở màn tổng quan để nhập lại.',key_blocked:'Khóa Gemini này không được phép dùng Gemini.',quota:'Khóa Gemini đã hết lượt lúc này. Ảnh vẫn được giữ, hãy thử lại sau.',busy:'Gemini đang quá tải. Ảnh vẫn được giữ, hãy bấm tìm lại sau ít phút.',offline:'Không có mạng. Ảnh vẫn được giữ, có mạng thì bấm tìm lại.',api:'AI trả lời không đọc được. Hãy bấm tìm lại.',")
r('refused:\'Claude từ chối', 'refused:\'AI từ chối')
r('Claude khoanh từng', 'AI khoanh từng'); r('Claude có thể bỏ sót', 'AI có thể bỏ sót'); r('Cho Claude xem lại', 'Cho AI xem lại')
(H/'www/index.html').write_text(s)
