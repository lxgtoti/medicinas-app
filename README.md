# Medicinas en Familia

App Android (JavaScript + HTML + CSS, empaquetada con Capacitor) para llevar el control de medicinas por receta en la familia.

## Estructura
- `www/` — la app: `index.html` (estructura), `styles.css` (estilos), `app.js` (lógica).
- `capacitor.config.json` — nombre e identificador de la app.
- `.github/workflows/build-apk.yml` — compila el APK automáticamente en GitHub.
- La carpeta `android/` NO se guarda: se genera durante la compilación.

## Obtener el APK
1. Sube los cambios a la rama `main`.
2. En GitHub: pestaña **Actions** > última ejecución > **Artifacts** > `medicinas-familia-apk`.
3. O crea una etiqueta (`git tag v0.1.0 && git push --tags`) y el APK aparece en **Releases**.
4. Pasa el APK al teléfono e instálalo (permitir "orígenes desconocidos").

## Probar sin compilar
Abre `www/index.html` en el navegador (mejor en vista móvil con F12).

## Ajustes comunes
- Colores y tamaño de letra: variables al inicio de `www/styles.css`.
- Perfiles y datos de ejemplo: inicio de `www/app.js`.

## Funciones (v0.2)
- **Hoy:** tomas del día por perfil; confirmar, posponer u omitir.
- **Medicinas:** agregar, editar y eliminar (nombre, dosis, instrucciones, varios horarios, inicio y duración).
- **Perfiles:** crear, editar (nombre y color) y eliminar. Siempre debe quedar al menos uno.

## Modelo de datos (localStorage, clave `medicinas-familia:v2`)
- `perfiles`: `{ id, nombre, color }`
- `medicinas`: `{ id, perfilId, nombre, dosis, instruccion, horarios[], inicio, dias }`
- `registro`: `{ "fecha|idMedicina|hora": { estado, horaReal, pospuesta } }` — historial de cada toma.
Las tomas de «Hoy» se calculan a partir de las medicinas; no se guardan hasta que se confirman.
Al editar los horarios de una medicina, lo ya confirmado hoy en un horario anterior se conserva en el registro pero deja de mostrarse.

## Novedades (v0.3)
- **Foto** de la caja o pastilla en cada medicina (se reduce a ~480 px y se guarda dentro de los datos).
- **Existencias:** campos «existencias» y «unidades por toma». Se descuentan al marcar una toma como *Tomada*. Cuando alcanzan para pocos días (por defecto 5, se cambia en Ajustes) aparece un aviso en *Hoy* y un botón *Resurtir* en *Medicinas*.
- **Respaldo:** Ajustes > Exportar / Importar (archivo `.json`). Dentro de la app se comparte con el menú de Android (plugins `@capacitor/filesystem` y `@capacitor/share`). Las fotos van incluidas en el respaldo.
- Campos nuevos en `medicinas`: `foto` (imagen en base64), `existencias`, `porToma`. Nuevo bloque `ajustes: { avisoDias }`.
- El workflow agrega el permiso de cámara al `AndroidManifest.xml` al compilar.

## Novedades (v0.5)
- **Historial:** la tira de la semana en *Hoy* es navegable. Flechas ‹ › cambian de semana; tocar un día pasado muestra qué se tomó, omitió o quedó sin confirmar (solo lectura); un día futuro muestra lo programado. Puntito verde / ámbar / rojo = todo / parcial / faltaron.
- **Diario de tomas (`materializar`)**: cada día se anotan las tomas en `registro` con una copia del nombre y la dosis, así que editar o borrar una medicina no cambia el pasado. El historial empieza el día que se abre la v0.5 por primera vez (`desde`).
- **Notificaciones** (no son alarmas despertador): se programan las de hoy y 2 días más con `@capacitor/local-notifications`, se reprograman al guardar y al volver a la app, y *Posponer* mueve el aviso 10 min. Ajustes > *Probar notificación* sirve para comprobar que funcionan.

## Guía rápida de ajustes (para mí)
- Cambiar colores/letra: variables de `:root` en `www/styles.css`.
- Cuántos días de avisos se programan: `DIAS_AVISO` en `www/app.js`.
- Qué pasa al tocar Tomada/Posponer/Omitir: `$('hoja').onclick` en `www/app.js`.
- Campos de una medicina: formulario `formMedicina` (y el modelo, en el encabezado de `app.js`).

## Arreglo (v0.5.1)
- Los plugins de Capacitor (notificaciones, compartir, archivos) se buscan con `plugin(nombre)` en `app.js`, que prueba 3 formas porque la app no usa empaquetador.
- Ajustes > *Revisar avisos* muestra el estado de permisos, plugin y avisos programados, y la guía de batería para Xiaomi.

## v0.7
- **Letra ajustable** (Ajustes > Tamaño de letra), **bienvenida** en el primer arranque, **horarios flexibles** (cada X días, días de la semana, atajo "cada N horas").
- **Alarma despertador**: código nativo en `native/` (plugin `Alarma`). El workflow lo copia al proyecto Android y edita el manifest. Cada perfil elige Alarma o Notificación normal. La alarma se repite a los +5, +10 y +15 min si no se atiende.
