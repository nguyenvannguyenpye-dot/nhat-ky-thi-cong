package vn.baixep.punchlist;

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
    public void openAppInfo(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            start(i);
            call.resolve();
        } catch (Exception e) { call.reject("Không mở được thông tin ứng dụng"); }
    }

    @PluginMethod
    public void debugState(PluginCall call) {
        JSObject r = new JSObject();
        r.put("service", BubbleService.instance != null);
        r.put("visible", MainActivity.visible);
        call.resolve(r);
    }


    private void start(Intent i) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (getActivity() != null) getActivity().startActivity(i); else getContext().startActivity(i);
    }
}
