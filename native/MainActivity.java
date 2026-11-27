package com.familia.medicinas;

import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

// reemplaza al MainActivity que crea Capacitor: registra mi plugin de alarma
// y deja que la app se vea encima de la pantalla bloqueada cuando suena
public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle b) {
    registerPlugin(AlarmaPlugin.class);
    super.onCreate(b);
    if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
  }
}
