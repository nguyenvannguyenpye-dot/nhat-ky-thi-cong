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
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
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

    @PluginMethod
    public void openApp(PluginCall call) {
        String pkg = call.getString("package");
        String text = call.getString("text", "");
        PackageManager pm = getContext().getPackageManager();
        JSObject r = new JSObject();
        try {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            send.setPackage(pkg);
            send.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (send.resolveActivity(pm) != null) {
                getContext().startActivity(send);
                r.put("result", "shared");
                call.resolve(r);
                return;
            }
        } catch (Exception ignored) {}
        Intent launch = pm.getLaunchIntentForPackage(pkg);
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(launch);
            r.put("result", "opened");
        } else {
            r.put("result", "missing");
        }
        call.resolve(r);
    }
}
