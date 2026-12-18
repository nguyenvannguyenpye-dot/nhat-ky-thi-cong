package vn.baixep.nhatky;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Bubble")
public class BubblePlugin extends Plugin {

    static boolean canDraw(Context c) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c);
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("bubble", Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", canDraw(getContext()));
        r.put("enabled", prefs(getContext()).getBoolean("on", false));
        call.resolve(r);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (!canDraw(getContext())) {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
            try { start(i); } catch (Exception e) {
                Intent j = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION);
                try { start(j); } catch (Exception ignored) {}
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void setEnabled(PluginCall call) {
        prefs(getContext()).edit().putBoolean("on", Boolean.TRUE.equals(call.getBoolean("enabled", false))).apply();
        call.resolve();
    }

    @PluginMethod
    public void setWanted(PluginCall call) {
        prefs(getContext()).edit().putBoolean("wanted", Boolean.TRUE.equals(call.getBoolean("wanted", false))).apply();
        call.resolve();
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(call.getString("url")));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Không mở được trình duyệt");
        }
    }

    /** Show the bubble now if the app is in the background (used by the emulator test). */
    @PluginMethod
    public void debugState(PluginCall call) {
        JSObject r = new JSObject();
        r.put("service", BubbleService.instance != null);
        r.put("visible", MainActivity.visible);
        call.resolve(r);
    }

    /** Đọc bộ nhớ tạm an toàn: plugin Clipboard của Capacitor làm sập app khi bộ nhớ tạm rỗng hoặc app không ở trên cùng. */
    @PluginMethod
    public void readClip(PluginCall call) {
        JSObject r = new JSObject();
        String v = "";
        try {
            android.content.ClipboardManager cm = (android.content.ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            android.content.ClipData cd = cm != null ? cm.getPrimaryClip() : null;
            if (cd != null && cd.getItemCount() > 0) {
                CharSequence t = cd.getItemAt(0).coerceToText(getContext());
                if (t != null) v = t.toString();
            }
        } catch (Exception ignored) {}
        r.put("value", v);
        call.resolve(r);
    }

    /** Mở file (đường dẫn file:// trong bộ nhớ đệm của app) bằng app đọc Excel trên máy. */
    @PluginMethod
    public void openFile(PluginCall call) {
        JSObject r = new JSObject();
        try {
            String p = call.getString("path", "");
            String mime = call.getString("mime", "*/*");
            java.io.File f = new java.io.File(Uri.parse(p).getPath());
            Uri u = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent v = new Intent(Intent.ACTION_VIEW);
            v.setDataAndType(u, mime);
            v.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (v.resolveActivity(getContext().getPackageManager()) == null) { r.put("result", "none"); call.resolve(r); return; }
            Intent ch = Intent.createChooser(v, "Mở nhật ký bằng");
            ch.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            start(ch);
            r.put("result", "opened");
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Không mở được file: " + e.getMessage());
        }
    }

    private void start(Intent i) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (getActivity() != null) getActivity().startActivity(i); else getContext().startActivity(i);
    }

    /** Trang "Thông tin ứng dụng": nơi bật "Cho phép cài đặt bị hạn chế" (Android 13+ chặn quyền hiển thị nổi với app cài từ file APK). */
    @PluginMethod
    public void openAppInfo(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            start(i);
            call.resolve();
        } catch (Exception e) { call.reject("Không mở được thông tin ứng dụng"); }
    }

    @PluginMethod
    public void openApp(PluginCall call) {
        String pkg = call.getString("package");
        String text = call.getString("text", "");
        PackageManager pm = getContext().getPackageManager();
        JSObject r = new JSObject();
        prefs(getContext()).edit().putBoolean("wanted", true).apply(); // sang app AI: luôn hiện bong bóng
        if (!text.isEmpty()) try {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            send.setPackage(pkg);
            if (send.resolveActivity(pm) != null) {
                start(send);
                r.put("result", "shared");
                call.resolve(r);
                return;
            }
        } catch (Exception ignored) {}
        Intent launch = pm.getLaunchIntentForPackage(pkg);
        if (launch != null) {
            try { start(launch); r.put("result", "opened"); }
            catch (Exception e) { r.put("result", "missing"); }
        } else {
            r.put("result", "missing");
        }
        call.resolve(r);
    }
}
