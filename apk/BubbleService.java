package vn.baixep.nhatky;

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
import android.widget.TextView;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.drawable.GradientDrawable;
import android.view.ViewOutlineProvider;
import androidx.core.app.NotificationCompat;

/**
 * Foreground service that owns the floating chat bubble. Running as a foreground service keeps the
 * process from being frozen while the user is in another app, so the bubble stays touchable.
 */
public class BubbleService extends Service {
    static BubbleService instance;
    private ImageView bubble;
    private WindowManager wm;
    private TextView closeX;
    private WindowManager.LayoutParams closeLp;
    private boolean overX = false;

    // Dấu X ở đáy màn hình (kiểu Zalo): hiện khi đang kéo bong bóng, thả lên đó để tắt.
    private void showX(DisplayMetrics dm) {
        if (closeX != null || wm == null) return;
        int s = Math.round(60 * dm.density);
        TextView t = new TextView(this);
        t.setText("\u2715"); t.setTextColor(Color.WHITE); t.setTextSize(24); t.setGravity(Gravity.CENTER);
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL);
        g.setColor(0x99000000); g.setStroke(Math.round(2 * dm.density), Color.WHITE);
        t.setBackground(g);
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        closeLp = new WindowManager.LayoutParams(s, s, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        closeLp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        closeLp.y = Math.round(56 * dm.density);
        try { wm.addView(t, closeLp); closeX = t; } catch (Exception e) { closeX = null; }
    }

    private void hideX() {
        if (closeX != null && wm != null) { try { wm.removeView(closeX); } catch (Exception ignored) {} }
        closeX = null; overX = false;
    }

    // Tâm dấu X trên màn hình (toạ độ tuyệt đối).
    private float[] xCenter(DisplayMetrics dm) {
        int s = Math.round(60 * dm.density);
        if (closeX != null && closeX.getWidth() > 0) {
            int[] l = new int[2]; closeX.getLocationOnScreen(l);
            return new float[] { l[0] + closeX.getWidth() / 2f, l[1] + closeX.getHeight() / 2f };
        }
        return new float[] { dm.widthPixels / 2f, dm.heightPixels - Math.round(56 * dm.density) - s / 2f };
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
        if (intent != null && "stop".equals(intent.getAction())) {
            hide();
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
            stopSelf(startId); // chỉ tắt nếu không có lệnh mở mới đang chờ
            return START_NOT_STICKY;
        }
        if (!MainActivity.visible) show();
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
                .setContentTitle("Nhật ký thi công")
                .setContentText("Bong bóng chat nổi · chạm để quay lại app")
                .setContentIntent(pi)
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(7, n);
    }

    @SuppressLint("ClickableViewAccessibility")
    void show() {
        if (bubble != null || !BubblePlugin.canDraw(this)) return;
        try {
            wm = (WindowManager) getSystemService(WINDOW_SERVICE);
            final DisplayMetrics dm = getResources().getDisplayMetrics();
            final int size = Math.round(58 * dm.density);
            ImageView v = new ImageView(this);
            v.setImageResource(R.drawable.nk_bubble); // logo bong bóng riêng, không đổi theo biểu tượng app
            v.setScaleType(ImageView.ScaleType.CENTER_CROP);
            v.setContentDescription("Quay lại Nhật ký thi công");
            // Bong bóng tròn: nền trắng hình tròn + cắt ảnh theo hình tròn.
            GradientDrawable bg = new GradientDrawable(); bg.setShape(GradientDrawable.OVAL); bg.setColor(Color.WHITE);
            bg.setStroke(Math.max(1, Math.round(1 * dm.density)), 0x33000000);
            v.setBackground(bg);
            v.setOutlineProvider(new ViewOutlineProvider() {
                @Override public void getOutline(View view, Outline o) { o.setOval(0, 0, view.getWidth(), view.getHeight()); }
            });
            v.setClipToOutline(true);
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
                                showX(dm);
                                float[] c = xCenter(dm);
                                int[] l = new int[2]; view.getLocationOnScreen(l);
                                int ox = l[0] - lp.x, oy = l[1] - lp.y; // lệch giữa toạ độ cửa sổ và màn hình
                                float fx = e.getRawX(), fy = e.getRawY();
                                boolean near = Math.hypot(fx - c[0], fy - c[1]) < 80 * dm.density;
                                if (near) { // hút vào dấu X
                                    lp.x = Math.round(c[0] - size / 2f) - ox; lp.y = Math.round(c[1] - size / 2f) - oy;
                                } else {
                                    lp.x = startX + Math.round(dx);
                                    lp.y = startY + Math.round(dy);
                                }
                                if (near != overX && closeX != null) {
                                    overX = near;
                                    closeX.animate().scaleX(near ? 1.25f : 1f).scaleY(near ? 1.25f : 1f).setDuration(120).start();
                                    if (near) view.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
                                }
                                try { wm.updateViewLayout(view, lp); } catch (Exception ignored) {}
                            }
                            return true;
                        case MotionEvent.ACTION_UP:
                            if (!moved) { openApp(); return true; }
                            boolean close = overX;
                            hideX();
                            if (close) { stopSelf(); return true; } // thả lên dấu X để tắt
                            lp.x = (lp.x + size / 2 < dm.widthPixels / 2) ? 0 : dm.widthPixels - size;
                            try { wm.updateViewLayout(view, lp); } catch (Exception ignored) {}
                            BubblePlugin.prefs(BubbleService.this).edit().putInt("x", lp.x).putInt("y", lp.y).apply();
                            return true;
                        case MotionEvent.ACTION_CANCEL:
                            hideX();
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
        hideX();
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
        MainActivity.svcRequested = false;
        super.onDestroy();
    }
}
