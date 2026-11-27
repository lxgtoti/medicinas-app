package com.familia.medicinas;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

// si el cel se reinicia (o actualizo la app) las alarmas se borran: aquí las vuelvo a programar
public class BootReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context c, Intent i) { AlarmaPlugin.reprogramar(c); }
}
