package fr.cvnconversation.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import java.util.Arrays;

/** Crée et affiche les notifications CVN (messages, Wizz, appels). */
final class Notifier {
    // « 2 » : nouveaux canaux avec les sons CVN Rétro (Android ne permet pas de changer le son d'un canal existant)
    static final String CH_MESSAGES = "cvn_messages2";
    static final String CH_WIZZ = "cvn_wizz2";
    static final String CH_WIZZ_POPUP = "cvn_wizz_popup2";
    static final String CH_WIZZ_SILENT = "cvn_wizz_silent2";
    static final String CH_CALLS = "cvn_calls2";
    static final String[] OLD_CHANNELS = {"cvn_messages", "cvn_wizz", "cvn_wizz_popup", "cvn_wizz_silent", "cvn_calls"};
    static final long[] WIZZ_PATTERN = {0, 140, 70, 140, 70, 140, 70, 450};
    static final long[] CALL_PATTERN = {0, 600, 400, 600, 400, 600};

    private Notifier() {}

    static void createChannels(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        AudioAttributes audio = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        for (String old : OLD_CHANNELS) { try { nm.deleteNotificationChannel(old); } catch (Exception ignored) {} }
        AudioAttributes ring = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        Uri sMsg = sound(c, "cvn_message"), sWizz = sound(c, "cvn_wizz"), sCall = sound(c, "cvn_call");

        NotificationChannel messages = new NotificationChannel(CH_MESSAGES, "Messages", NotificationManager.IMPORTANCE_HIGH);
        messages.setDescription("Nouveaux messages de tes amis");
        messages.enableVibration(true);
        messages.setSound(sMsg, audio);

        NotificationChannel wizz = new NotificationChannel(CH_WIZZ, "Wizz", NotificationManager.IMPORTANCE_HIGH);
        wizz.setDescription("Notification « WIZZ » quand la popup est désactivée");
        wizz.enableVibration(true);
        wizz.setVibrationPattern(WIZZ_PATTERN);
        wizz.setSound(sWizz, audio);

        NotificationChannel wizzPopup = new NotificationChannel(CH_WIZZ_POPUP, "Wizz (avec popup)", NotificationManager.IMPORTANCE_DEFAULT);
        wizzPopup.setDescription("Vibration accompagnant la popup Wizz au milieu de l'écran");
        wizzPopup.enableVibration(true);
        wizzPopup.setVibrationPattern(WIZZ_PATTERN);
        wizzPopup.setSound(sWizz, audio);

        NotificationChannel wizzSilent = new NotificationChannel(CH_WIZZ_SILENT, "Wizz sans vibration", NotificationManager.IMPORTANCE_HIGH);
        wizzSilent.setDescription("Wizz quand la vibration est désactivée dans CVN");
        wizzSilent.enableVibration(false);
        wizzSilent.setSound(sWizz, audio);

        NotificationChannel calls = new NotificationChannel(CH_CALLS, "Appels", NotificationManager.IMPORTANCE_HIGH);
        calls.setDescription("Appels audio et vidéo entrants");
        calls.enableVibration(true);
        calls.setVibrationPattern(CALL_PATTERN);
        calls.setSound(sCall, ring);

        nm.createNotificationChannels(Arrays.asList(messages, wizz, wizzPopup, wizzSilent, calls));
    }

    static Uri sound(Context c, String name) {
        return Uri.parse("android.resource://" + c.getPackageName() + "/raw/" + name);
    }

    /**
     * @param force true pour le bouton « Tester » des réglages (affiche même si l'app est ouverte)
     */
    static void handle(Context c, String type, String sender, String name, String body, boolean force) {
        createChannels(c);
        if (type == null) type = "message";
        if (sender == null) sender = "";
        if (name == null || name.isEmpty()) name = "CVN";
        if (body == null) body = "";
        SharedPreferences p = CvnPlugin.prefs(c);
        boolean vibrate = p.getBoolean("vibrate", true);

        switch (type) {
            case "wizz": {
                boolean popup = p.getBoolean("wizzPopup", true) && Settings.canDrawOverlays(c);
                if (popup) {
                    WizzOverlay.show(c, sender, name);
                    post(c, vibrate ? CH_WIZZ_POPUP : CH_WIZZ_SILENT, sender, "wizz", name, "vous a envoyé un Wizz !", Notification.CATEGORY_MESSAGE);
                } else {
                    post(c, vibrate ? CH_WIZZ : CH_WIZZ_SILENT, sender, "wizz", "WIZZ !", name + " vous a envoyé un Wizz !", Notification.CATEGORY_MESSAGE);
                }
                break;
            }
            case "call":
                post(c, CH_CALLS, sender, "call", name, body, Notification.CATEGORY_CALL);
                break;
            default:
                if (!p.getBoolean("messages", true) && !force) return;
                post(c, CH_MESSAGES, sender, "msg", name, body, Notification.CATEGORY_MESSAGE);
        }
    }

    static PendingIntent openIntent(Context c, String sender, int requestCode) {
        Intent open = new Intent(c, MainActivity.class);
        open.putExtra(CvnPlugin.EXTRA_CHAT, sender);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, requestCode, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void post(Context c, String channel, String sender, String kind, String title, String text, String category) {
        if (Build.VERSION.SDK_INT >= 33
            && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        int id = (kind + ":" + sender).hashCode();
        int icon = c.getResources().getIdentifier("ic_stat_cvn", "drawable", c.getPackageName());
        if (icon == 0) icon = c.getApplicationInfo().icon;
        Notification.Builder b = new Notification.Builder(c, channel)
            .setSmallIcon(icon)
            .setColor(0xFF059669)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text))
            .setCategory(category)
            .setAutoCancel(true)
            .setShowWhen(true)
            .setContentIntent(openIntent(c, sender, id));
        nm.notify(id, b.build());
    }
}
