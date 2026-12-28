package vn.baixep.tiendo3d.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {
    static volatile int satDp = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AiPlugin.class);
        super.onCreate(savedInstanceState);
        takeShared(getIntent());
        try {
            getWindow().setStatusBarColor(0xFF163A5B);
            new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(false);
        } catch (Exception ignored) {}
        if (Build.VERSION.SDK_INT < 35) return;
        // Android 15 trở lên vẽ tràn viền: trang tự chừa thanh trạng thái bằng --sat, ở đây chừa thanh điều hướng và bàn phím
        View web = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(web, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
            m.leftMargin = bars.left;
            m.rightMargin = bars.right;
            m.topMargin = 0;
            m.bottomMargin = Math.max(bars.bottom, ime.bottom);
            satDp = Math.round(bars.top / getResources().getDisplayMetrics().density);
            ((WebView) v).evaluateJavascript("document.documentElement.style.setProperty('--sat','" + satDp + "px')", null);
            v.setLayoutParams(m);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(web);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (takeShared(intent)) getBridge().getWebView().evaluateJavascript("window.nkImport && window.nkImport()", null);
    }

    /** Nhận file .json từ Zalo, Drive, Defect list (gửi hoặc mở bằng): chép vào cache/import để trang đọc. */
    private boolean takeShared(Intent i) {
        if (i == null || i.getAction() == null) return false;
        Uri u = null;
        try {
            if (Intent.ACTION_SEND.equals(i.getAction())) u = (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM);
            else if (Intent.ACTION_VIEW.equals(i.getAction())) u = i.getData();
            if (u == null && i.getClipData() != null && i.getClipData().getItemCount() > 0) u = i.getClipData().getItemAt(0).getUri();
        } catch (Exception e) { return false; }
        if (u == null || !"content".equals(u.getScheme())) return false;
        File dir = new File(getCacheDir(), "import");
        dir.mkdirs();
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        File out = new File(dir, "nhan-" + System.currentTimeMillis() + ".json");
        try (InputStream in = getContentResolver().openInputStream(u); OutputStream os = new FileOutputStream(out)) {
            if (in == null) return false;
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) os.write(b, 0, n);
        } catch (Exception e) { return false; }
        AiPlugin.pendingImport = out.getAbsolutePath();
        setIntent(new Intent(Intent.ACTION_MAIN));
        return true;
    }
}
