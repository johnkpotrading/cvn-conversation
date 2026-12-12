package fr.cvnconversation.app;

import android.app.ActivityManager;
import android.content.Context;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.List;
import java.util.Map;

/** Reçoit les notifications envoyées par Firebase, même quand CVN est fermée. */
public class CvnMessagingService extends FirebaseMessagingService {
    @Override
    public void onNewToken(String token) {
        // L'app renvoie son jeton au serveur à chaque ouverture : rien d'autre à faire ici.
        CvnPlugin.prefs(this).edit().putString("token", token).apply();
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> d = message.getData();
        if (d == null || d.isEmpty()) return;
        // App ouverte à l'écran : c'est elle qui affiche (tremblement, son…)
        if (isForeground(this)) return;
        Notifier.handle(this, d.get("type"), d.get("sender"), d.get("name"), d.get("body"), false);
    }

    static boolean isForeground(Context c) {
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        if (am == null) return false;
        List<ActivityManager.RunningAppProcessInfo> list = am.getRunningAppProcesses();
        if (list == null) return false;
        for (ActivityManager.RunningAppProcessInfo p : list) {
            if (c.getPackageName().equals(p.processName)) {
                return p.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
            }
        }
        return false;
    }
}
