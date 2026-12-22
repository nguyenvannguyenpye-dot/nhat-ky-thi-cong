package vn.baixep.chuploi;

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
        registerPlugin(SpeechPlugin.class);
        registerPlugin(AiPlugin.class);
        super.onCreate(savedInstanceState);
        takeShared(getIntent());
        // Android 15+ vẽ tràn viền: chừa chỗ cho thanh trạng thái, thanh điều hướng và bàn phím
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
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (takeShared(intent)) {
            try { getBridge().getWebView().evaluateJavascript("window.nkImport && window.nkImport()", null); } catch (Exception ignored) {}
        }
    }

    /** Nhận file .json do Chụp lỗi nhanh (máy khác) gửi sang (SEND / VIEW): chép vào cache/import để trang đọc. */
    private boolean takeShared(Intent i) {
        if (i == null || i.getAction() == null) return false;
        android.net.Uri u = null;
        try {
            if (Intent.ACTION_SEND.equals(i.getAction())) u = (android.net.Uri) i.getParcelableExtra(Intent.EXTRA_STREAM);
            else if (Intent.ACTION_VIEW.equals(i.getAction())) u = i.getData();
            if (u == null && i.getClipData() != null && i.getClipData().getItemCount() > 0) u = i.getClipData().getItemAt(0).getUri();
        } catch (Exception e) { return false; }
        if (u == null) return false;
        try {
            java.io.File dir = new java.io.File(getCacheDir(), "import");
            dir.mkdirs();
            java.io.File[] old = dir.listFiles();
            if (old != null) for (java.io.File f : old) f.delete();
            java.io.File out = new java.io.File(dir, "nhan-" + System.currentTimeMillis() + ".json");
            try (java.io.InputStream in = getContentResolver().openInputStream(u); java.io.OutputStream os = new java.io.FileOutputStream(out)) {
                if (in == null) return false;
                byte[] b = new byte[65536]; int n;
                while ((n = in.read(b)) > 0) os.write(b, 0, n);
            }
            AiPlugin.pendingImport = out.getAbsolutePath();
            setIntent(new Intent(Intent.ACTION_MAIN));
            return true;
        } catch (Exception e) { return false; }
    }

}
