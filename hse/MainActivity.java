package vn.baixep.hse;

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
        registerPlugin(SpeechPlugin.class);
        super.onCreate(savedInstanceState);
        // Nút quay lại: trang web đóng bảng/màn đang mở trước; đang ở màn chính thì đưa app xuống nền.
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("(window.nkBack && window.nkBack()) ? 1 : 0", r -> {
                    if (!"1".equals(r)) moveTaskToBack(true);
                });
            }
        });
        // Nền cửa sổ xanh navy ở hai thanh hệ thống, nên chữ và biểu tượng của máy phải màu sáng.
        getWindow().getDecorView().setBackgroundColor(0xFF07214A);
        androidx.core.view.WindowInsetsControllerCompat c = androidx.core.view.WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setAppearanceLightStatusBars(false);
        c.setAppearanceLightNavigationBars(false);
        if (Build.VERSION.SDK_INT < 35) return;
        // Android 15 trở lên vẽ tràn viền: chừa chỗ cho thanh trạng thái, thanh điều hướng và bàn phím.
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
}
