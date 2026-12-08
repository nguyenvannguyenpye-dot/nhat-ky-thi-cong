package vn.baixep.nhatky;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.ImageView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private ImageView bubble;
    private WindowManager wm;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BubblePlugin.class);
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT < 35) return; // older Android: adjustResize already handles bars and keyboard
        View webView = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
            m.leftMargin = bars.left;
            m.rightMargin = bars.right;
            m.topMargin = bars.top;
            m.bottomMargin = Math.max(bars.bottom, ime.bottom); // keep input box above the keyboard
            v.setLayoutParams(m);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(webView);
    }

    @Override
    public void onStart() {
        super.onStart();
        hideBubble();
    }

    @Override
    public void onStop() {
        super.onStop();
        if (BubblePlugin.prefs(this).getBoolean("on", false) && BubblePlugin.canDraw(this) && !isFinishing()) showBubble();
    }

    @Override
    public void onDestroy() {
        hideBubble();
        super.onDestroy();
    }

    @SuppressLint("ClickableViewAccessibility")
    private void showBubble() {
        if (bubble != null) return;
        try {
            wm = (WindowManager) getApplicationContext().getSystemService(WINDOW_SERVICE);
            DisplayMetrics dm = getResources().getDisplayMetrics();
            final int size = Math.round(58 * dm.density);
            ImageView v = new ImageView(getApplicationContext());
            v.setImageResource(R.mipmap.ic_launcher_round);
            v.setContentDescription("Quay lại Nhật ký thi công");
            int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
            final WindowManager.LayoutParams lp = new WindowManager.LayoutParams(size, size, type,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                    PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.TOP | Gravity.START;
            lp.x = BubblePlugin.prefs(this).getInt("x", dm.widthPixels - size - Math.round(8 * dm.density));
            lp.y = BubblePlugin.prefs(this).getInt("y", dm.heightPixels / 3);
            final int slop = ViewConfiguration.get(this).getScaledTouchSlop();
            v.setOnTouchListener(new View.OnTouchListener() {
                float downX, downY; int startX, startY; boolean moved;
                @Override
                public boolean onTouch(View view, MotionEvent e) {
                    switch (e.getAction()) {
                        case MotionEvent.ACTION_DOWN:
                            downX = e.getRawX(); downY = e.getRawY(); startX = lp.x; startY = lp.y; moved = false;
                            return true;
                        case MotionEvent.ACTION_MOVE:
                            float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                            if (Math.abs(dx) > slop || Math.abs(dy) > slop) moved = true;
                            if (moved) { lp.x = startX + Math.round(dx); lp.y = startY + Math.round(dy); wm.updateViewLayout(view, lp); }
                            return true;
                        case MotionEvent.ACTION_UP:
                            if (!moved) { openApp(); return true; }
                            if (e.getRawY() > dm.heightPixels - 140 * dm.density) { hideBubble(); return true; } // kéo xuống đáy để ẩn
                            lp.x = (lp.x + size / 2 < dm.widthPixels / 2) ? 0 : dm.widthPixels - size;
                            wm.updateViewLayout(view, lp);
                            BubblePlugin.prefs(MainActivity.this).edit().putInt("x", lp.x).putInt("y", lp.y).apply();
                            return true;
                    }
                    return false;
                }
            });
            wm.addView(v, lp);
            bubble = v;
        } catch (Exception ignored) {
            bubble = null;
        }
    }

    private void hideBubble() {
        if (bubble != null && wm != null) {
            try { wm.removeView(bubble); } catch (Exception ignored) {}
        }
        bubble = null;
    }

    private void openApp() {
        Intent i = new Intent(getApplicationContext(), MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        startActivity(i);
    }
}
