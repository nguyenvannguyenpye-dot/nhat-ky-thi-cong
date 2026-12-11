package vn.baixep.punchlist;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Mở app AI (gửi sẵn lời nhắc), đọc/ghi bộ nhớ tạm an toàn. */
@CapacitorPlugin(name = "Ai")
public class AiPlugin extends Plugin {
    private void start(Intent i) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (getActivity() != null) getActivity().startActivity(i); else getContext().startActivity(i);
    }

    @PluginMethod
    public void openApp(PluginCall call) {
        String pkg = call.getString("package", "");
        String text = call.getString("text", "");
        String url = call.getString("url", "");
        PackageManager pm = getContext().getPackageManager();
        JSObject r = new JSObject();
        if (!text.isEmpty()) try {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            send.setPackage(pkg);
            if (send.resolveActivity(pm) != null) { start(send); r.put("result", "shared"); call.resolve(r); return; }
        } catch (Exception ignored) {}
        Intent launch = pm.getLaunchIntentForPackage(pkg);
        if (launch != null) {
            try { start(launch); r.put("result", "opened"); call.resolve(r); return; } catch (Exception ignored) {}
        }
        if (!url.isEmpty()) {
            try { start(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); r.put("result", "web"); call.resolve(r); return; } catch (Exception ignored) {}
        }
        r.put("result", "missing");
        call.resolve(r);
    }

    @PluginMethod
    public void readClip(PluginCall call) {
        JSObject r = new JSObject();
        String v = "";
        try {
            ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            ClipData cd = cm != null ? cm.getPrimaryClip() : null;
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
            ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("Punch list", call.getString("text", "")));
            call.resolve();
        } catch (Exception e) { call.reject("Không chép được"); }
    }
}
