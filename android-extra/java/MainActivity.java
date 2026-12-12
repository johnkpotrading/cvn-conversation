package fr.cvnconversation.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CvnPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        // Notification ou popup Wizz touchée : on retient la conversation à ouvrir
        CvnPlugin.takeIntent(intent);
        super.onNewIntent(intent);
    }
}
