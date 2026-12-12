package fr.cvnconversation.app;

import android.animation.ObjectAnimator;
import android.content.Context;
import android.content.Intent;
import android.graphics.LinearGradient;
import android.graphics.PixelFormat;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** La popup « WIZZ ! » au milieu de l'écran, par-dessus les autres applis, façon fenêtre CVN. */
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

    private static int res(Context c, String name, String type) {
        return c.getResources().getIdentifier(name, type, c.getPackageName());
    }

    private static TextView text(Context c, String s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private static void showNow(Context c, String sender, String name) {
        if (!Settings.canDrawOverlays(c)) return;
        final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return;
        dismiss(wm);

        // Fond assombri : toucher à côté ferme la popup
        FrameLayout root = new FrameLayout(c);
        root.setBackgroundColor(0x99000000);

        // La fenêtre
        LinearLayout card = new LinearLayout(c);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(0xFFFFFFFF);
        cardBg.setCornerRadius(dp(c, 16));
        cardBg.setStroke(dp(c, 2), 0xFF10B981);
        card.setBackground(cardBg);
        card.setElevation(dp(c, 20));
        card.setClipToOutline(true);
        card.setClickable(true);

        // Barre de titre dégradée bleu → émeraude
        LinearLayout header = new LinearLayout(c);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(c, 12), 0, dp(c, 12), 0);
        GradientDrawable hb = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{0xFF0D5FAE, 0xFF0B7D9A, 0xFF059669});
        float r = dp(c, 14);
        hb.setCornerRadii(new float[]{r, r, r, r, 0, 0, 0, 0});
        header.setBackground(hb);
        int logoId = res(c, "ic_launcher_round", "mipmap");
        if (logoId != 0) {
            ImageView logo = new ImageView(c);
            logo.setImageResource(logoId);
            LinearLayout.LayoutParams ll = new LinearLayout.LayoutParams(dp(c, 26), dp(c, 26));
            ll.setMargins(0, 0, dp(c, 8), 0);
            header.addView(logo, ll);
        }
        TextView appName = text(c, "CVN Conversation", 15, 0xFFFFFFFF, true);
        header.addView(appName, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView badge = text(c, "WIZZ", 12, 0xFF047857, true);
        badge.setLetterSpacing(0.1f);
        badge.setPadding(dp(c, 10), dp(c, 3), dp(c, 10), dp(c, 3));
        GradientDrawable bb = new GradientDrawable();
        bb.setColor(0xFFFFFFFF);
        bb.setCornerRadius(dp(c, 12));
        badge.setBackground(bb);
        header.addView(badge);
        card.addView(header, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(c, 48)));

        // Contenu : émoticône « mal aux oreilles » + texte
        LinearLayout body = new LinearLayout(c);
        body.setOrientation(LinearLayout.HORIZONTAL);
        body.setGravity(Gravity.CENTER_VERTICAL);
        body.setPadding(dp(c, 16), dp(c, 18), dp(c, 18), dp(c, 16));
        ImageView ears = new ImageView(c);
        int earsId = res(c, "ic_wizz_ears", "drawable");
        if (earsId != 0) ears.setImageResource(earsId);
        LinearLayout.LayoutParams el = new LinearLayout.LayoutParams(dp(c, 88), dp(c, 88));
        el.setMargins(0, 0, dp(c, 14), 0);
        body.addView(ears, el);

        LinearLayout texts = new LinearLayout(c);
        texts.setOrientation(LinearLayout.VERTICAL);
        TextView title = text(c, "WIZZ !", 38, 0xFF1D6FD6, true);
        title.setLetterSpacing(0.04f);
        float tw = title.getPaint().measureText("WIZZ !");
        title.getPaint().setShader(new LinearGradient(0, 0, tw, 0, new int[]{0xFF1D6FD6, 0xFF0B7D9A, 0xFF059669}, null, Shader.TileMode.CLAMP));
        texts.addView(title);
        TextView who = text(c, name, 18, 0xFF13283A, true);
        who.setMaxLines(2);
        who.setEllipsize(TextUtils.TruncateAt.END);
        texts.addView(who);
        texts.addView(text(c, "vous a envoyé un Wizz !", 15, 0xFF4B6478, false));
        body.addView(texts, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        card.addView(body);

        View line = new View(c);
        line.setBackgroundColor(0xFFE3EDF4);
        card.addView(line, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(c, 1)));

        // Boutons
        LinearLayout buttons = new LinearLayout(c);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        buttons.setPadding(dp(c, 12), dp(c, 12), dp(c, 12), dp(c, 12));
        TextView ignore = button(c, "Ignorer", false);
        TextView reply = button(c, "Répondre", true);
        LinearLayout.LayoutParams bl = new LinearLayout.LayoutParams(0, dp(c, 46), 1f);
        bl.setMargins(dp(c, 4), 0, dp(c, 4), 0);
        buttons.addView(ignore, bl);
        buttons.addView(reply, new LinearLayout.LayoutParams(bl));
        card.addView(buttons);

        root.addView(card, new FrameLayout.LayoutParams(dp(c, 330), FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.CENTER;

        root.setOnClickListener(v -> dismiss(wm));
        ignore.setOnClickListener(v -> dismiss(wm));
        reply.setOnClickListener(v -> {
            dismiss(wm);
            Intent i = new Intent(c, MainActivity.class);
            i.putExtra(CvnPlugin.EXTRA_CHAT, sender);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            try { c.startActivity(i); } catch (Exception e) { Log.w("CVN", "Ouverture impossible", e); }
        });

        wm.addView(root, lp);
        current = root;

        // Apparition, tremblement, et l'émoticône qui se tortille
        card.setScaleX(0.6f);
        card.setScaleY(0.6f);
        ObjectAnimator sx = ObjectAnimator.ofFloat(card, "scaleX", 0.6f, 1f).setDuration(320);
        ObjectAnimator sy = ObjectAnimator.ofFloat(card, "scaleY", 0.6f, 1f).setDuration(320);
        sx.setInterpolator(new OvershootInterpolator(2.2f));
        sy.setInterpolator(new OvershootInterpolator(2.2f));
        sx.start();
        sy.start();
        float d = dp(c, 1);
        ObjectAnimator shake = ObjectAnimator.ofFloat(card, "translationX", 0, -26 * d, 22 * d, -20 * d, 18 * d, -14 * d, 10 * d, -6 * d, 0);
        shake.setDuration(700);
        MAIN.postDelayed(() -> { if (current == root) shake.start(); }, 300);
        MAIN.postDelayed(() -> { if (current == root) shake.start(); }, 1400);
        ObjectAnimator wobble = ObjectAnimator.ofFloat(ears, "rotation", 0, -14, 14, -12, 12, -8, 8, -4, 0);
        wobble.setDuration(900);
        wobble.setRepeatCount(3);
        wobble.start();

        autoClose = () -> { if (current == root) dismiss(wm); };
        MAIN.postDelayed(autoClose, 15000);
    }

    private static TextView button(Context c, String label, boolean primary) {
        TextView b = new TextView(c);
        b.setText(label);
        b.setGravity(Gravity.CENTER);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(primary ? 0xFFFFFFFF : 0xFF24425B);
        GradientDrawable g = primary
            ? new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xFF34D399, 0xFF059669})
            : new GradientDrawable();
        g.setCornerRadius(dp(c, 23));
        if (primary) g.setStroke(dp(c, 1), 0xFF047857);
        else { g.setColor(0xFFF3F8FC); g.setStroke(dp(c, 1), 0xFFB7CDDD); }
        b.setBackground(g);
        b.setClickable(true);
        return b;
    }
}
