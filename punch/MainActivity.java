package vn.baixep.punchlist;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AiPlugin.class);
        registerPlugin(BubblePlugin.class);
        super.onCreate(savedInstanceState);
        // Nút quay lại: trang web đóng bảng/màn đang mở trước; không còn gì thì đưa app xuống nền.
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                try {
                    getBridge().getWebView().evaluateJavascript("(window.nkBack && window.nkBack()) ? 1 : 0", r -> {
                        if (!"1".equals(r)) moveTaskToBack(true);
                    });
                } catch (Exception e) { moveTaskToBack(true); }
            }
        });
        if (Build.VERSION.SDK_INT < 35) return;
        View webView = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
            m.leftMargin = bars.left;
            m.rightMargin = bars.right;
            m.topMargin = bars.top;
            m.bottomMargin = Math.max(bars.bottom, ime.bottom);
            v.setLayoutParams(m);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(webView);
    }
    static boolean visible = false;
    // đang mở màn phụ để chụp / chọn ảnh, chọn file hoặc nói: không hiện bong bóng che lên
    static boolean picking = false;

    private static boolean isPicker(Intent i) {
        if (i == null) return false;
        if (Intent.ACTION_CHOOSER.equals(i.getAction())) i = (Intent) i.getParcelableExtra(Intent.EXTRA_INTENT);
        if (i == null || i.getAction() == null) return false;
        String a = i.getAction();
        return a.equals("android.media.action.IMAGE_CAPTURE") || a.equals("android.media.action.VIDEO_CAPTURE")
            || a.equals(Intent.ACTION_GET_CONTENT) || a.equals(Intent.ACTION_OPEN_DOCUMENT) || a.equals(Intent.ACTION_PICK)
            || a.equals("android.provider.action.PICK_IMAGES") || a.equals("android.speech.action.RECOGNIZE_SPEECH");
    }

    @Override
    public void startActivityForResult(Intent intent, int requestCode, Bundle options) {
        if (isPicker(intent)) picking = true;
        super.startActivityForResult(intent, requestCode, options);
    }

    private boolean bubbleWanted() {
        android.content.SharedPreferences p = BubblePlugin.prefs(this);
        return p.getBoolean("on", false) && p.getBoolean("wanted", false) && BubblePlugin.canDraw(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
        picking = false;
        stopService(new Intent(this, BubbleService.class));
    }

    @Override
    public void onPause() {
        super.onPause();
        // Khởi động dịch vụ nền khi app còn ở trên cùng; bong bóng chỉ hiện khi app thật sự bị che (onStop).
        if (bubbleWanted() && !isFinishing()) {
            try {
                Intent s = new Intent(this, BubbleService.class);
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s);
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        visible = true;
        if (BubbleService.instance != null) BubbleService.instance.hide();
        stopService(new Intent(this, BubbleService.class));
    }

    @Override
    public void onStop() {
        super.onStop();
        visible = false;
        if (BubbleService.instance != null && bubbleWanted()) BubbleService.instance.show();
    }
}
