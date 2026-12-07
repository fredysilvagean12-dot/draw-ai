package com.fredysilva.drawai;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final int REQUEST_CAMERA_PERMISSION = 1001;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);

        // Permiso nativo en runtime (además de android.permission.CAMERA en AndroidManifest.xml).
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.CAMERA}, REQUEST_CAMERA_PERMISSION);
        }

        // Permitir getUserMedia() (cámara trasera en tiempo real) en el WebView de Capacitor.
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView webView = getBridge().getWebView();
                webView.getSettings().setJavaScriptEnabled(true);
                webView.getSettings().setDomStorageEnabled(true);
                webView.getSettings().setMediaPlaybackRequiresUserGesture(false);

                webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                    @Override
                    public void onPermissionRequest(final PermissionRequest request) {
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                try {
                                    List<String> granted = new ArrayList<>();
                                    String[] resources = request.getResources();
                                    if (resources != null) {
                                        for (String resource : resources) {
                                            // Cámara para Modo Calco AR. No conceder audio si no hay permiso RECORD_AUDIO.
                                            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                                                granted.add(resource);
                                            } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)
                                                    && ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                                                granted.add(resource);
                                            }
                                        }
                                    }

                                    if (!granted.isEmpty()) {
                                        request.grant(granted.toArray(new String[0]));
                                    } else {
                                        request.deny();
                                    }
                                } catch (Exception e) {
                                    try { request.deny(); } catch (Exception ignored) { /* noop */ }
                                }
                            }
                        });
                    }
                });
            }
        } catch (Exception e) {
            // Nunca romper el arranque por permisos de WebView.
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        // No es necesario reabrir cámara aquí; la web vuelve a pedir getUserMedia con try/catch.
    }
}
