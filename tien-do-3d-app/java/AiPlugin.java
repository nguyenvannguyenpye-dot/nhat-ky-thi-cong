package vn.baixep.tiendo3d.app;

import android.app.Activity;
import android.content.Intent;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;

/** File vừa được gửi tới app, giọng nói tiếng Việt, chiều cao thanh trạng thái. */
@CapacitorPlugin(name = "Ai")
public class AiPlugin extends Plugin {
    static volatile String pendingImport = null;

    @PluginMethod
    public void takeImport(PluginCall call) {
        JSObject r = new JSObject();
        String p = pendingImport;
        pendingImport = null;
        r.put("path", p != null ? p : "");
        call.resolve(r);
    }

    @PluginMethod
    public void insets(PluginCall call) {
        JSObject r = new JSObject();
        r.put("top", MainActivity.satDp);
        call.resolve(r);
    }

    @PluginMethod
    public void speech(PluginCall call) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, call.getString("lang", "vi-VN"));
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, call.getString("lang", "vi-VN"));
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, call.getString("prompt", "Nói mô tả"));
        try { startActivityForResult(call, i, "speechResult"); }
        catch (Exception e) { JSObject r = new JSObject(); r.put("result", "missing"); call.resolve(r); }
    }

    @ActivityCallback
    private void speechResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        ArrayList<String> m = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
        r.put("result", m != null ? "ok" : "cancel");
        r.put("text", m != null && !m.isEmpty() ? m.get(0) : "");
        call.resolve(r);
    }
}
