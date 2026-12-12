package fr.cvnconversation.app;

import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import java.util.List;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Pont entre l'app web et Android : popup Wizz, réglages, conversation à ouvrir. */
@CapacitorPlugin(name = "Cvn")
public class CvnPlugin extends Plugin {
    static final String EXTRA_CHAT = "cvn_chat";
    private static volatile String pendingChat;
    private static CvnPlugin instance;

    static void takeIntent(Intent intent) {
        if (intent == null) return;
        String chat = intent.getStringExtra(EXTRA_CHAT);
        if (chat == null || chat.isEmpty()) return;
        intent.removeExtra(EXTRA_CHAT);
        pendingChat = chat;
        CvnPlugin p = instance;
        if (p != null) {
            JSObject data = new JSObject();
            data.put("chat", chat);
            p.notifyListeners("openChat", data, true);
        }
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("cvn", Context.MODE_PRIVATE);
    }

    @Override
    public void load() {
        instance = this;
        Notifier.createChannels(getContext());
    }

    @PluginMethod
    public void getLaunchChat(PluginCall call) {
        JSObject r = new JSObject();
        r.put("chat", pendingChat);
        pendingChat = null;
        call.resolve(r);
    }

    @PluginMethod
    public void canDrawOverlays(PluginCall call) {
        JSObject r = new JSObject();
        r.put("value", Settings.canDrawOverlays(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
        i.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void setPrefs(PluginCall call) {
        JSObject d = call.getData();
        SharedPreferences.Editor e = prefs(getContext()).edit();
        if (d.has("wizzPopup")) e.putBoolean("wizzPopup", Boolean.TRUE.equals(call.getBoolean("wizzPopup", true)));
        if (d.has("vibrate")) e.putBoolean("vibrate", Boolean.TRUE.equals(call.getBoolean("vibrate", true)));
        if (d.has("messages")) e.putBoolean("messages", Boolean.TRUE.equals(call.getBoolean("messages", true)));
        e.apply();
        call.resolve();
    }

    @PluginMethod
    public void testWizz(PluginCall call) {
        Notifier.handle(getContext(), "wizz", "", call.getString("name", "CVN"), "vous a envoyé un Wizz !", true);
        call.resolve();
    }

    // ---------- « Ce que j'écoute » ----------
    private boolean hasMusicAccess() {
        String enabled = Settings.Secure.getString(getContext().getContentResolver(), "enabled_notification_listeners");
        return enabled != null && enabled.contains(getContext().getPackageName());
    }

    @PluginMethod
    public void musicAccess(PluginCall call) {
        JSObject r = new JSObject();
        r.put("value", hasMusicAccess());
        call.resolve(r);
    }

    @PluginMethod
    public void openMusicAccessSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void getNowPlaying(PluginCall call) {
        JSObject r = new JSObject();
        r.put("access", hasMusicAccess());
        r.put("playing", false);
        if (!hasMusicAccess()) { call.resolve(r); return; }
        try {
            MediaSessionManager msm = (MediaSessionManager) getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
            List<MediaController> list = msm.getActiveSessions(new ComponentName(getContext(), CvnMediaListener.class));
            for (MediaController mc : list) {
                PlaybackState st = mc.getPlaybackState();
                MediaMetadata md = mc.getMetadata();
                if (st == null || md == null || st.getState() != PlaybackState.STATE_PLAYING) continue;
                String title = md.getString(MediaMetadata.METADATA_KEY_TITLE);
                String artist = md.getString(MediaMetadata.METADATA_KEY_ARTIST);
                if (artist == null || artist.isEmpty()) artist = md.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST);
                if (title == null || title.isEmpty()) continue;
                r.put("playing", true);
                r.put("title", title);
                r.put("artist", artist == null ? "" : artist);
                r.put("app", mc.getPackageName());
                break;
            }
        } catch (SecurityException e) {
            r.put("access", false);
        } catch (Exception ignored) {}
        call.resolve(r);
    }

    @PluginMethod
    public void clearNotifications(PluginCall call) {
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancelAll();
        call.resolve();
    }
}
