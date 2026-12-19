package vn.baixep.chuploi;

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

/** Nhận giọng nói tiếng Việt bằng dịch vụ nhận dạng của máy (Google). */
@CapacitorPlugin(name = "Speech")
public class SpeechPlugin extends Plugin {
    @PluginMethod
    public void speech(PluginCall call) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, call.getString("lang", "vi-VN"));
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, call.getString("lang", "vi-VN"));
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, call.getString("prompt", "Nói mô tả lỗi"));
        if (i.resolveActivity(getContext().getPackageManager()) == null) {
            JSObject r = new JSObject(); r.put("result", "missing"); call.resolve(r); return;
        }
        try { startActivityForResult(call, i, "speechResult"); }
        catch (Exception e) { JSObject r = new JSObject(); r.put("result", "missing"); call.resolve(r); }
    }

    @ActivityCallback
    private void speechResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            ArrayList<String> m = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            r.put("result", "ok");
            r.put("text", m != null && !m.isEmpty() ? m.get(0) : "");
        } else r.put("result", "cancel");
        call.resolve(r);
    }
}
