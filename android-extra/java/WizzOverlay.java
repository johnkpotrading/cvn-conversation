package fr.cvnconversation.app;

import android.animation.ObjectAnimator;
import android.content.Context;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** La popup « WIZZ ! » affichée au milieu de l'écran, par-dessus les autres applis. */
final class WizzOverlay {
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static View current;
    private static Runnable autoClose;

    private WizzOverlay() {}

    static void show(Context ctx, String sender, String name) {
        final Context c = ctx.getApplicationContext();
        MAIN.post(() -> {
            try {
                showNow(c, sender, name);
            } catch (Exception e) {
                Log.w("CVN", "Popup Wizz impossible", e);
            }
        });
    }

    private static void dismiss(WindowManager wm) {
        if (autoClose != null) MAIN.removeCallbacks(autoClose);
        if (current != null) {
            try { wm.removeView(current); } catch (Exception ignored) {}
            current = null;
        }
    }

    private static int dp(Context c, float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics()));
    }

    private static void showNow(Context c, String sender, String name) {
        if (!Settings.canDrawOverlays(c)) return;
        final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return;
        dismiss(wm);

        // Fond assombri : toucher à côté ferme la popup
        FrameLayout root = new FrameLayout(c);
        root.setBackgroundColor(0x80000000);

        LinearLayout card = new LinearLayout(c);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(dp(c, 24), dp(c, 22), dp(c, 24), dp(c, 20));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{0xFF0D5FAE, 0xFF0B7D9A, 0xFF059669});
        bg.setCornerRadius(dp(c, 26));
        bg.setStroke(dp(c, 2), 0xAAFFFFFF);
        card.setBackground(bg);
        card.setElevation(dp(c, 18));
        card.setClickable(true);

        int iconId = c.getResources().getIdentifier("ic_launcher_round", "mipmap", c.getPackageName());
        if (iconId != 0) {
            ImageView logo = new ImageView(c);
            logo.setImageResource(iconId);
            card.addView(logo, new LinearLayout.LayoutParams(dp(c, 64), dp(c, 64)));
        }

        TextView title = new TextView(c);
        title.setText("WIZZ !");
        title.setTextColor(0xFFFFFFFF);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 46);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setLetterSpacing(0.06f);
        title.setShadowLayer(dp(c, 4), 0, dp(c, 2), 0x66000000);
        title.setGravity(Gravity.CENTER);
        card.addView(title);

        TextView sub = new TextView(c);
        sub.setText(name + "\nvous a envoyé un Wizz !");
        sub.setTextColor(0xFFE6FFF5);
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        sub.setGravity(Gravity.CENTER);
        sub.setPadding(0, dp(c, 4), 0, dp(c, 16));
        card.addView(sub);

        LinearLayout buttons = new LinearLayout(c);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        buttons.setGravity(Gravity.CENTER);

        TextView close = button(c, "Fermer", false);
        TextView open = button(c, "Ouvrir", true);
        LinearLayout.LayoutParams bl = new LinearLayout.LayoutParams(0, dp(c, 48), 1f);
        bl.setMargins(dp(c, 6), 0, dp(c, 6), 0);
        buttons.addView(close, bl);
        buttons.addView(open, new LinearLayout.LayoutParams(bl));
        card.addView(buttons, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        FrameLayout.LayoutParams cl = new FrameLayout.LayoutParams(dp(c, 310), FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        root.addView(card, cl);

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.CENTER;

        root.setOnClickListener(v -> dismiss(wm));
        close.setOnClickListener(v -> dismiss(wm));
        open.setOnClickListener(v -> {
            dismiss(wm);
            Intent i = new Intent(c, MainActivity.class);
            i.putExtra(CvnPlugin.EXTRA_CHAT, sender);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            try { c.startActivity(i); } catch (Exception e) { Log.w("CVN", "Ouverture impossible", e); }
        });

        wm.addView(root, lp);
        current = root;

        // Ça tremble !
        float d = dp(c, 1);
        ObjectAnimator shake = ObjectAnimator.ofFloat(card, "translationX", 0, -26 * d, 22 * d, -20 * d, 18 * d, -14 * d, 10 * d, -6 * d, 0);
        shake.setDuration(700);
        shake.start();
        MAIN.postDelayed(() -> { if (current == root) shake.start(); }, 1100);

        autoClose = () -> { if (current == root) dismiss(wm); };
        MAIN.postDelayed(autoClose, 12000);
    }

    private static TextView button(Context c, String label, boolean primary) {
        TextView b = new TextView(c);
        b.setText(label);
        b.setGravity(Gravity.CENTER);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(primary ? 0xFF047857 : 0xFFFFFFFF);
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(dp(c, 24));
        if (primary) g.setColor(0xFFFFFFFF);
        else { g.setColor(0x22FFFFFF); g.setStroke(dp(c, 1), 0xCCFFFFFF); }
        b.setBackground(g);
        b.setClickable(true);
        return b;
    }
}
