package vn.baixep.chuploi;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.IBinder;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.widget.ImageView;
import androidx.core.app.NotificationCompat;

/**
 * Foreground service that owns the floating chat bubble. Running as a foreground service keeps the
 * process from being frozen while the user is in another app, so the bubble stays touchable.
 */
public class BubbleService extends Service {
    static BubbleService instance;
    private ImageView bubble;
    private WindowManager wm;
    private android.widget.TextView closeT;

    /** Vòng tròn có dấu X ở cuối màn hình, hiện khi đang kéo bong bóng (giống Messenger). */
    private void showClose() {
        if (closeT != null || wm == null) return;
        try {
            DisplayMetrics dm = getResources().getDisplayMetrics();
            int sz = Math.round(64 * dm.density);
            android.widget.TextView t = new android.widget.TextView(this);
            t.setText("\u2715");
            t.setTextColor(0xFFFFFFFF);
            t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 26);
            t.setGravity(Gravity.CENTER);
            android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable();
            g.setShape(android.graphics.drawable.GradientDrawable.OVAL);
            g.setColor(0xCC1F2937);
            g.setStroke(Math.round(2 * dm.density), 0xFFFFFFFF);
            t.setBackground(g);
            int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
            WindowManager.LayoutParams lp = new WindowManager.LayoutParams(sz, sz, type,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                    PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
            lp.y = Math.round(64 * dm.density);
            wm.addView(t, lp);
            closeT = t;
        } catch (Exception ignored) { closeT = null; }
    }

    private void removeClose() {
        if (closeT != null && wm != null) { try { wm.removeView(closeT); } catch (Exception ignored) {} }
        closeT = null;
    }

    /** Ngón tay (toạ độ màn hình) có đang ở gần dấu X không. */
    private boolean nearClose(float rx, float ry) {
        if (closeT == null || closeT.getWidth() == 0) return false;
        int[] loc = new int[2];
        closeT.getLocationOnScreen(loc);
        float cx = loc[0] + closeT.getWidth() / 2f, cy = loc[1] + closeT.getHeight() / 2f;
        return Math.hypot(rx - cx, ry - cy) < 80 * getResources().getDisplayMetrics().density;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        goForeground();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        goForeground();
        if (!MainActivity.visible) show();
        else if (MainActivity.resumed) stopSelf(); // app đã quay lại trước khi dịch vụ kịp chạy (vd. vừa nhận file chia sẻ)
        return START_NOT_STICKY;
    }

    private void goForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel("bubble") == null) {
            NotificationChannel ch = new NotificationChannel("bubble", "Bong bóng nổi", NotificationManager.IMPORTANCE_MIN);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, "bubble")
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Chụp lỗi nhanh")
                .setContentText("Bong bóng nổi · chạm để quay lại app")
                .setContentIntent(pi)
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(7, n);
    }

    @SuppressLint("ClickableViewAccessibility")
    void show() {
        if (bubble != null || MainActivity.picking || !BubblePlugin.canDraw(this)) return;
        try {
            wm = (WindowManager) getSystemService(WINDOW_SERVICE);
            final DisplayMetrics dm = getResources().getDisplayMetrics();
            final int size = Math.round(58 * dm.density);
            ImageView v = new ImageView(this);
            v.setImageResource(R.mipmap.ic_launcher_round);
            // logo tràn kín vòng tròn (ảnh riêng trong www/logo-bubble.png)
            try (java.io.InputStream in = getAssets().open("public/logo-bubble.png")) {
                v.setImageBitmap(android.graphics.BitmapFactory.decodeStream(in));
            } catch (Exception ignored) {}
            // luôn là hình tròn: nền tròn trắng, viền navy, cắt ảnh theo hình tròn
            android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
            bg.setShape(android.graphics.drawable.GradientDrawable.OVAL);
            bg.setColor(0xFFFFFFFF);
            bg.setStroke(Math.round(1.5f * dm.density), 0xFF1D4971);
            v.setBackground(bg);
            v.setScaleType(ImageView.ScaleType.CENTER_CROP);

            v.setOutlineProvider(new android.view.ViewOutlineProvider() {
                @Override
                public void getOutline(View view, android.graphics.Outline o) { o.setOval(0, 0, view.getWidth(), view.getHeight()); }
            });
            v.setClipToOutline(true);
            v.setContentDescription("Quay lại Chụp lỗi nhanh");
            v.setElevation(8 * dm.density);
            int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
            final WindowManager.LayoutParams lp = new WindowManager.LayoutParams(size, size, type,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                    PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.TOP | Gravity.START;
            lp.x = BubblePlugin.prefs(this).getInt("x", dm.widthPixels - size - Math.round(8 * dm.density));
            lp.y = BubblePlugin.prefs(this).getInt("y", dm.heightPixels / 3);
            lp.x = Math.max(0, Math.min(lp.x, dm.widthPixels - size));
            lp.y = Math.max(0, Math.min(lp.y, dm.heightPixels - size));
            final int slop = ViewConfiguration.get(this).getScaledTouchSlop();
            v.setOnTouchListener(new View.OnTouchListener() {
                float downX, downY;
                int startX, startY;
                boolean moved;

                @Override
                public boolean onTouch(View view, MotionEvent e) {
                    switch (e.getAction()) {
                        case MotionEvent.ACTION_DOWN:
                            downX = e.getRawX(); downY = e.getRawY(); startX = lp.x; startY = lp.y; moved = false;
                            return true;
                        case MotionEvent.ACTION_MOVE:
                            float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                            if (Math.abs(dx) > slop || Math.abs(dy) > slop) moved = true;
                            if (moved) {
                                showClose();
                                boolean near = nearClose(e.getRawX(), e.getRawY());
                                if (closeT != null) { closeT.setScaleX(near ? 1.3f : 1f); closeT.setScaleY(near ? 1.3f : 1f); }
                                lp.x = startX + Math.round(dx);
                                lp.y = startY + Math.round(dy);
                                try { wm.updateViewLayout(view, lp); } catch (Exception ignored) {}
                            }
                            return true;
                        case MotionEvent.ACTION_UP:
                            if (!moved) { openApp(); return true; }
                            boolean drop = nearClose(e.getRawX(), e.getRawY());
                            removeClose();
                            if (drop) { hide(); stopSelf(); return true; } // thả vào dấu X để tắt bong bóng
                            lp.x = (lp.x + size / 2 < dm.widthPixels / 2) ? 0 : dm.widthPixels - size;
                            try { wm.updateViewLayout(view, lp); } catch (Exception ignored) {}
                            BubblePlugin.prefs(BubbleService.this).edit().putInt("x", lp.x).putInt("y", lp.y).apply();
                            return true;
                        case MotionEvent.ACTION_CANCEL:
                            removeClose();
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

    void hide() {
        removeClose();
        if (bubble != null && wm != null) {
            try { wm.removeView(bubble); } catch (Exception ignored) {}
        }
        bubble = null;
    }

    private void openApp() {
        Intent i = new Intent(this, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        try {
            startActivity(i);
        } catch (Exception e) {
            try {
                PendingIntent.getActivity(this, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT).send();
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void onDestroy() {
        hide();
        instance = null;
        super.onDestroy();
    }
}
