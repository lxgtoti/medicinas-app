package com.familia.medicinas;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Vibrator;
import androidx.core.app.NotificationCompat;

// el que suena: sonido de alarma en bucle + vibración + pantalla completa sobre el bloqueo
public class AlarmaService extends Service {
  MediaPlayer mp;
  Vibrator vib;
  Handler h = new Handler(Looper.getMainLooper());

  @Override public IBinder onBind(Intent i) { return null; }

  @Override
  public int onStartCommand(Intent i, int flags, int startId) {
    limpiar();  // si ya había una sonando, la callo
    String clave = i.getStringExtra("clave"), titulo = i.getStringExtra("titulo"), texto = i.getStringExtra("texto");
    // anoto qué toma suena; cuando JS abra, pregunta y muestra los botones Tomada / Posponer / Omitir
    getSharedPreferences(AlarmaPlugin.PREFS, 0).edit().putBoolean("sonando", true).putString("clave", clave).apply();

    String canal = "alarma_medicinas";
    NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel ch = new NotificationChannel(canal, "Alarma de medicinas", NotificationManager.IMPORTANCE_HIGH);
      ch.setSound(null, null);  // el sonido lo pongo yo con MediaPlayer (por el volumen de alarma)
      nm.createNotificationChannel(ch);
    }
    PendingIntent abrir = PendingIntent.getActivity(this, 1,
        new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    Notification n = new NotificationCompat.Builder(this, canal)
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("💊 " + titulo).setContentText(texto)
        .setCategory(NotificationCompat.CATEGORY_ALARM).setPriority(NotificationCompat.PRIORITY_MAX)
        .setFullScreenIntent(abrir, true).setContentIntent(abrir).setOngoing(true).build();
    if (Build.VERSION.SDK_INT >= 29) startForeground(77, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
    else startForeground(77, n);

    try {
      Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
      if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
      mp = new MediaPlayer();
      mp.setDataSource(this, u);
      mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
      mp.setLooping(true);
      mp.prepare();
      mp.start();
    } catch (Exception e) { e.printStackTrace(); }
    vib = (Vibrator) getSystemService(VIBRATOR_SERVICE);
    if (vib != null) vib.vibrate(new long[]{0, 800, 600}, 0);
    h.postDelayed(this::stopSelf, 90000);  // se calla sola a los 90 segundos (luego vienen las repeticiones)
    return START_NOT_STICKY;
  }

  void limpiar() {
    h.removeCallbacksAndMessages(null);
    if (mp != null) { try { mp.stop(); } catch (Exception e) {} mp.release(); mp = null; }
    if (vib != null) vib.cancel();
  }

  @Override
  public void onDestroy() {
    limpiar();
    getSharedPreferences(AlarmaPlugin.PREFS, 0).edit().putBoolean("sonando", false).apply();
    super.onDestroy();
  }
}
