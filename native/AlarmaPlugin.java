package com.familia.medicinas;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

// plugin 'Alarma': el puente entre mi app (JS) y las alarmas de Android
@CapacitorPlugin(name = "Alarma")
public class AlarmaPlugin extends Plugin {
  static final String PREFS = "alarmas";

  // JS me manda la lista de alarmas; la guardo (pa reprogramar si se reinicia el cel) y las programo
  @PluginMethod
  public void programar(PluginCall call) {
    JSArray lista = call.getArray("alarmas", new JSArray());
    getContext().getSharedPreferences(PREFS, 0).edit().putString("lista", lista.toString()).apply();
    reprogramar(getContext());
    call.resolve();
  }

  // borra las alarmas viejas y programa las de la lista con setAlarmClock (exacta, suena aunque el cel duerma)
  public static void reprogramar(Context c) {
    try {
      SharedPreferences sp = c.getSharedPreferences(PREFS, 0);
      AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
      JSONArray viejas = new JSONArray(sp.getString("ids", "[]"));
      for (int i = 0; i < viejas.length(); i++) am.cancel(pendiente(c, viejas.getInt(i), null));
      JSONArray lista = new JSONArray(sp.getString("lista", "[]")), ids = new JSONArray();
      long ahora = System.currentTimeMillis();
      for (int i = 0; i < lista.length(); i++) {
        JSONObject a = lista.getJSONObject(i);
        long cuando = a.getLong("cuando");
        if (cuando <= ahora) continue;  // si ya pasó, no la programo
        int id = a.getInt("id");
        ids.put(id);
        PendingIntent mostrar = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(cuando, mostrar), pendiente(c, id, a));
      }
      sp.edit().putString("ids", ids.toString()).apply();
    } catch (Exception e) { e.printStackTrace(); }
  }

  // lo que se ejecuta cuando llega la hora: le paso los datos de la toma al receiver
  static PendingIntent pendiente(Context c, int id, JSONObject a) {
    Intent i = new Intent(c, AlarmaReceiver.class).setAction("alarma." + id);
    if (a != null) i.putExtra("clave", a.optString("clave")).putExtra("titulo", a.optString("titulo")).putExtra("texto", a.optString("texto"));
    return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  // JS pregunta: ¿hay una alarma sonando ahorita? (así sabe qué toma mostrar)
  @PluginMethod
  public void sonando(PluginCall call) {
    SharedPreferences sp = getContext().getSharedPreferences(PREFS, 0);
    JSObject r = new JSObject();
    r.put("sonando", sp.getBoolean("sonando", false));
    r.put("clave", sp.getString("clave", ""));
    call.resolve(r);
  }

  // callar la alarma
  @PluginMethod
  public void detener(PluginCall call) {
    getContext().stopService(new Intent(getContext(), AlarmaService.class));
    call.resolve();
  }

  // abre los permisos de la app en Android (en el 14 o más abre el de 'pantalla completa')
  @PluginMethod
  public void ajustes(PluginCall call) {
    Context c = getContext();
    Uri paquete = Uri.parse("package:" + c.getPackageName());
    Intent i = Build.VERSION.SDK_INT >= 34 ? new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, paquete)
                                           : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paquete);
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    c.startActivity(i);
    call.resolve();
  }
}
