package fr.cvnconversation.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CvnPlugin.class);
        super.onCreate(savedInstanceState);
        // CVN gère elle-même ses thèmes clair et sombre : Android ne doit pas les « assombrir » de force
        if (Build.VERSION.SDK_INT >= 29) try {
            getWindow().getDecorView().setForceDarkAllowed(false);
            WebView web = getBridge().getWebView();
            web.setForceDarkAllowed(false);
            if (Build.VERSION.SDK_INT >= 33) web.getSettings().setAlgorithmicDarkeningAllowed(false);
            else web.getSettings().setForceDark(WebSettings.FORCE_DARK_OFF);
        } catch (Exception ignored) {}
    }

    @Override
    protected void onNewIntent(Intent intent) {
        // Notification ou popup Wizz touchée : on retient la conversation à ouvrir
        CvnPlugin.takeIntent(intent);
        super.onNewIntent(intent);
    }
}
