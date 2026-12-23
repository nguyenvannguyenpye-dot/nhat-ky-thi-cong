package vn.baixep.hse;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/** Gửi ảnh kèm lời nhắc sang app AI trong máy; đọc và ghi bộ nhớ tạm. Theo app Chụp lỗi nhanh, thêm phần gửi ảnh. */
@CapacitorPlugin(name = "Ai")
public class AiPlugin extends Plugin {
    private void start(Intent i) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(i);
    }

    @PluginMethod
    public void sendPhoto(PluginCall call) {
        String pkg = call.getString("package", ""), text = call.getString("text", ""), uri = call.getString("file", ""), url = call.getString("url", "");
        JSObject r = new JSObject();
        try {
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", new File(Uri.parse(uri).getPath()));
            Intent s = new Intent(Intent.ACTION_SEND);
            s.setType("image/jpeg");
            s.putExtra(Intent.EXTRA_STREAM, u);
            s.putExtra(Intent.EXTRA_TEXT, text);
            s.setClipData(ClipData.newRawUri("", u));
            s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            s.setPackage(pkg);
            if (s.resolveActivity(getContext().getPackageManager()) != null) { start(s); r.put("result", "shared"); call.resolve(r); return; }
        } catch (Exception e) { r.put("error", String.valueOf(e.getMessage())); }
        // app chưa cài hoặc không nhận ảnh: mở trang web của AI đó
        try { start(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); r.put("result", "web"); } catch (Exception e) { r.put("result", "missing"); }
        call.resolve(r);
    }

    @PluginMethod
    public void readClip(PluginCall call) {
        JSObject r = new JSObject();
        String v = "";
        try {
            ClipData cd = ((ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE)).getPrimaryClip();
            if (cd != null && cd.getItemCount() > 0) {
                CharSequence t = cd.getItemAt(0).coerceToText(getContext());
                if (t != null) v = t.toString();
            }
        } catch (Exception ignored) {}
        r.put("value", v);
        call.resolve(r);
    }

    @PluginMethod
    public void writeClip(PluginCall call) {
        try {
            ((ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("HSE", call.getString("text", "")));
            call.resolve();
        } catch (Exception e) { call.reject("Không chép được"); }
    }
}
