package com.familia.medicinas;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

// llega la hora de la alarma: arranco el servicio que hace el ruido
public class AlarmaReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context c, Intent i) {
    Intent s = new Intent(c, AlarmaService.class).putExtras(i);
    if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(s); else c.startService(s);
  }
}
