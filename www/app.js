/* para explicarlo a las niñas definicion de datos y funciones de apoyohacer cada pantalla de la barra de abajo, conecta botones y jala archivo local
mi variable s
perfiles  : las personas { id, nombre, color }
medicinas : cada medicina { id, perfilId, nombre, dosis, instruccion, horarios, inicio, dias,
                            foto, existencias, porToma, creada }
registro  : diario de tomas Una línea por dosis fecha|idMedicina|hora
               { estado, horaReal, pospuesta, avisoEn, + copia de nombre/dosis/perfil }
              (la copia hace que el historial no cambie si luego edito o borro la medicina)
ajustes   : { avisoDias }   desde / ultimoDia: fechas que uso para armar el historial

resumen x si no aja
id          : un código único para no confundir una persona o medicina con otra
perfilId    : el id de la persona dueña de esa medicina (así sé de quién es)
horarios    : las horas del día en que se toma, por ejemplo ['08:00','14:00']
inicio/dias : el día en que empieza y cuántos días dura (dias vacío = no tiene fin)
foto        : la foto de la caja, guardada como texto
existencias : cuántas pastillas me quedan; porToma = cuántas tomo cada vez
creada      : el día en que agregué la medicina (para no marcar como olvidadas tomas de antes)
estado      : 'pendiente', 'tomada' u 'omitida'
horaReal    : a qué hora la tomé de verdad
pospuesta   : cuántos minutos la he pospuesto; avisoEn = el momento exacto en que me vuelve a avisar
avisoDias   : con cuántos días de anticipación me avisa que se acaba una medicina
desde       : el primer día que usé la app; ultimoDia = el último día que armé las tomas
*/

// nombre con el que guardo mis datos en el teléfono si lo cambias bai
// (si lo cambio, la app 'olvida' todo lo guardado porque lo busca con otro nombre)
const CLAVE = 'medicinas-familia:v2';
// colores de perfil
// los que salen para elegir al crear o editar una persona (si agrego más, aparecen solos)
const COLORES = ['#1b7f79', '#d1495b', '#c98a1a', '#5b5fc7', '#7a4fa3', '#3a7d2c', '#b5543a', '#444b55'];
// sugerencias de la barra desplegable en instrucciones
// solo son ayudas: puedo escribir otra cosa distinta en la casilla
const INSTRUCCIONES = ['Con alimentos', 'En ayunas', 'Antes de comer', 'Después de comer', 'Por la noche'];

// satanas
// atajos para no repetir código. Cada uno hace una cosita chiquita y los uso por todos lados:
const $ = id => document.getElementById(id);  // busca un elemento de la página por su id, ej. $('lista') me da la lista
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));  // cambia caracteres raros (< > & ") para que lo que escribo no rompa la página
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);  // me inventa un código único para cada medicina o perfil
const dos = n => String(n).padStart(2, '0');  // pone un cero adelante: 5 se vuelve '05'
const fechaStr = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;  // convierte una fecha a texto: '2026-11-24'
const hoyStr = () => fechaStr(new Date());  // la fecha de hoy como texto
const horaActual = () => { const d = new Date(); return `${dos(d.getHours())}:${dos(d.getMinutes())}`; };  // la hora de ahorita como '14:05'
const aMin = h => { const [a, b] = h.split(':'); return +a * 60 + +b; };  // convierte '14:05' a minutos del día (845) para poder comparar horas
const ahoraMin = () => aMin(horaActual());  // los minutos que van del día ahorita
const horaBonita = h => { const d = new Date(); d.setHours(...h.split(':').map(Number)); return d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }); };  // convierte '14:05' a '2:05 p. m.' para mostrarlo

// datos
// por primera vez de la app, eliminables
// es lo que veo al abrir la app por primera vez: 2 perfiles y 2 medicinas de prueba. Los puedo borrar sin problema.
function ejemplo() {
  // ahora (v0.7) la primera vez empiezo con UN perfil vacío y la pantalla de bienvenida me pregunta el nombre
  return { perfiles: [{ id: 'yo', nombre: 'Yo', color: COLORES[0], aviso: 'alarma' }], medicinas: [], registro: {}, bienvenida: true };
}
// Lee lo que guardé la última vez en el teléfono. Si no hay nada (primera vez) o está dañado, empiezo con el ejemplo.
// localStorage = la memoria del teléfono donde la app guarda cosas aunque la cierre.
function cargar() {
  try { const s = JSON.parse(localStorage.getItem(CLAVE)); if (s && s.perfiles) return s; } catch (e) { /* datos dañados: se empieza de cero */ }
  return ejemplo();
}
// variabl s miamor
// S es TODO lo que sé: perfiles, medicinas y mi diario de tomas. Cada vez que algo cambia, lo cambio en S y luego lo guardo.
let S = cargar();
S.ajustes = S.ajustes || { avisoDias: 5 }; // ajustes generales (aviso de existencias)
// guarda un reloj que espera 1 segundo antes de reprogramar las notificaciones (así no lo hago mil veces seguidas)
let temporizadorAvisos = null;
// guardar(): la llamo cada vez que cambio algo (agregar, editar, tomar...). Hace 3 cosas en orden:
// 1) materializar = pasa en limpio mi diario  2) guarda S en el teléfono  3) reprograma los avisos.
function guardar() {
  materializar();                                            // primero dejo al día mi diario de tomas
  localStorage.setItem(CLAVE, JSON.stringify(S));            // luego guardo todo en el teléfono
  clearTimeout(temporizadorAvisos);                          // y reprogramo las notificaciones
  temporizadorAvisos = setTimeout(programarNotificaciones, 1000);
}

// recuerdan qué estoy viendo ahorita nose grdn
// tab = la pestaña ('hoy', 'medicinas', 'perfiles' o 'ajustes'), perfilId = a quién estoy viendo,
// seleccionada = la toma que toqué para confirmar, fechaVista = el día que miro en la pantalla Hoy.
let tab = 'hoy';
let perfilId = S.perfiles[0].id;
let seleccionada = null;
let fechaVista = hoyStr(); // el día que estoy mirando en la pantalla Hoy (puede ser pasado o futuro)

// me dice si una medicina toca en cierto día. Pregunta: ¿ya empezó (inicio)? y ¿todavía no termina (inicio + dias)?
// se llama activaHoy pero sirve para cualquier fecha: la fecha va en la variable 'hoy'.
function activaHoy(m, hoy) {
  if (!tocaPorFrecuencia(m, hoy)) return false;  // primero reviso si ese día toca según su frecuencia
  if (m.inicio > hoy) return false;  // todavía no empieza: no toca
  if (!m.dias) return true;  // no tiene fecha de fin: siempre toca
  const fin = new Date(m.inicio + 'T00:00'); fin.setDate(fin.getDate() + Number(m.dias));  // calculo el día en que termina
  return hoy < fechaStr(fin);  // toca mientras no llegue el día final
}
// frecuencia: ademas de las horas, una medicina puede tocar todos los días, cada X días o solo ciertos días de la semana
// m.frec = { tipo: 'diario' | 'cada' | 'semana', cada: 2, dias: [0..6] }  (0 = domingo). las medicinas viejas no tienen frec = diario
function tocaPorFrecuencia(m, dia) {
  const f = m.frec; if (!f || f.tipo === 'diario') return true;
  const d = new Date(dia + 'T00:00');
  if (f.tipo === 'cada') return Math.round((d - new Date(m.inicio + 'T00:00')) / 864e5) % f.cada === 0;  // cuento los días desde el inicio
  return f.dias.includes(d.getDay());  // 'semana': toca si ese día de la semana está marcado
}
const textoFrec = m => { const f = m.frec; return !f || f.tipo === 'diario' ? 'todos los días' : f.tipo === 'cada' ? `cada ${f.cada} días` : [...f.dias].sort().map(i => ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][i]).join(', '); };  // el texto para mostrar la frecuencia

// registro diaxdia
// lo hago al abrir la app y cada vez que guardo algo. Así cada toma queda con una copia
// del nombre y la dosis de ese momento, y el historial no se altera si luego edito o borro.
function materializar() {
  const hoy = hoyStr();
  S.desde = S.desde || hoy;                                   // día en que empecé a usar la app
  // 1) Desde la última vez que abrí la app hasta hoy, anoto las tomas que tocaban cada día.
  const inicio = new Date((S.ultimoDia || hoy) + 'T00:00');  // empiezo desde el último día que armé (o desde hoy si es la primera vez)
  const tope = new Date(); tope.setDate(tope.getDate() - 60); // nunca reviso más de 60 días atrás
  if (inicio < tope) inicio.setTime(tope.getTime());
  // recorro cada día, uno por uno, desde 'inicio' hasta hoy
  for (let d = new Date(inicio); fechaStr(d) <= hoy; d.setDate(d.getDate() + 1)) {
    const fecha = fechaStr(d);
    // en cada día, reviso cada una de mis medicinas
    S.medicinas.forEach(m => {
      if (fecha < (m.creada || S.desde) || !activaHoy(m, fecha)) return;  // me salto la medicina si aún no existía ese día o no tocaba
      m.horarios.forEach(hora => {
        // ??= significa: solo lo anoto si todavía no existe esa línea. Empieza como 'pendiente' y guarda una copia del nombre y la dosis.
        S.registro[`${fecha}|${m.id}|${hora}`] ??= { estado: 'pendiente', horaReal: null, pospuesta: 0,
          perfilId: m.perfilId, nombre: m.nombre, dosis: m.dosis, instruccion: m.instruccion };
      });
    });
  }
  // si hoy cambié horarios o borré una medicina, quito las tomas de hoy que ya no existen
  // ahora reviso solo las tomas de HOY, por si cambié algo (k = la llave 'fecha|medicina|hora', r = lo anotado)
  for (const [k, r] of Object.entries(S.registro)) {
    if (!k.startsWith(hoy + '|')) continue;
    const [, medId, hora] = k.split('|');
    const m = S.medicinas.find(x => x.id === medId);
    // si la toma sigue pendiente y su medicina ya no existe (o ya no tiene esa hora), la borro del diario.
    // si no, solo le actualizo nombre y dosis por si los edité.
    if (r.estado === 'pendiente' && !r.pospuesta && (!m || !m.horarios.includes(hora) || !activaHoy(m, hoy))) delete S.registro[k];
    else if (m) Object.assign(r, { perfilId: m.perfilId, nombre: m.nombre, dosis: m.dosis, instruccion: m.instruccion });
  }
  S.ultimoDia = hoy;  // anoto que hoy ya armé las tomas
}

/*Me devuelve las tomas de UN perfil en UN día
hoy o pasado: las leo de mi diario (registro). Pasado = historial, solo lectura
futuro: las calculo con las medicinas actuales, solo para verlas
es la que más uso para dibujar Hoy: le digo de quién (pid) y qué día (fecha) y me da la lista de tomas de ese día, ordenadas por hora*/
function tomasDelDia(pid, fecha) {
  const hoy = hoyStr(), out = [];
  // día FUTURO: todavía no hay nada en el diario, así que lo calculo con mis medicinas
  if (fecha > hoy) {
    S.medicinas.filter(m => m.perfilId === pid && activaHoy(m, fecha)).forEach(m => m.horarios.forEach(hora =>
      out.push({ k: `${fecha}|${m.id}|${hora}`, fecha, hora, medId: m.id, m, estado: 'pendiente', horaReal: null, pospuesta: 0 })));
  } else {
    // hoy o pasado: recorro el diario y me quedo solo con las líneas de esa fecha y de esa persona
    for (const [k, r] of Object.entries(S.registro)) {
      if (!k.startsWith(fecha + '|')) continue;
      const [, medId, hora] = k.split('|');
      const m = S.medicinas.find(x => x.id === medId);
      if ((r.perfilId || m?.perfilId) !== pid) continue;  // si es de otra persona, la salto
      // uso la copia guardada (r.nombre...) y, si es un registro viejo sin copia, la medicina actual
      out.push({ ...r, k, fecha, hora, medId, m: { nombre: r.nombre ?? m?.nombre ?? 'Medicina',
        dosis: r.dosis ?? m?.dosis ?? '', instruccion: r.instruccion ?? m?.instruccion ?? '', foto: m?.foto } });
    }
  }
  return out.sort((a, b) => aMin(a.hora) - aMin(b.hora));  // las ordeno de la hora más temprana a la más tarde
}

// rsm un día con una palabra; la uso para el puntito de color bajo cada día de la tira.
function estadoDia(pid, fecha) {
  const ts = tomasDelDia(pid, fecha); if (!ts.length) return '';
  const hoy = hoyStr(), tomadas = ts.filter(t => t.estado === 'tomada').length;
  if (fecha > hoy) return 'futuro';
  if (tomadas === ts.length) return 'bien';  // me tomé todas = verde
  if (tomadas > 0) return 'parcial';  // me tome algunas = ámbar
  return fecha < hoy || ts.some(x => atrasada(x)) ? 'mal' : '';  // nada: rojo si el día ya pasó o ya hay alguna atrasada
}
// una toma está atrasada si es de hoy, sigue pendiente y ya pasó su hora mas lo q pospuse
const atrasada = t => t.fecha === hoyStr() && t.estado === 'pendiente' && ahoraMin() > aMin(t.hora) + t.pospuesta;
// etiqueta le toca a cada toma según el día: 'programada' si es futuro, 'sinconfirmar' si es pasado y nunca la marqué,
// atrasada o pendiente si es hoy, o el estado que ya tiene
function claveEstado(t) {
  const hoy = hoyStr();
  if (t.fecha > hoy) return 'programada';
  if (t.estado === 'pendiente') return t.fecha < hoy ? 'sinconfirmar' : atrasada(t) ? 'atrasada' : 'pendiente';
  return t.estado;
}
// como se ve cada estado de una toma: su símbolo, su texto y su color
// los nombres de la izquierda son los que devuelve claveEstado; 'var(--verde)' son colores definidos en styles.css
const ESTADOS = {
  tomada: { icono: '✔', texto: 'Tomada', color: 'var(--verde)' },
  omitida: { icono: '✖', texto: 'Omitida', color: 'var(--gris)' },
  pendiente: { icono: '⏰', texto: 'Pendiente', color: 'var(--azul)' },
  atrasada: { icono: '⚠', texto: 'Atrasada', color: 'var(--rojo)' },
  sinconfirmar: { icono: '?', texto: 'Sin confirmar', color: 'var(--gris)' },
  programada: { icono: '⏰', texto: 'Programada', color: 'var(--azul)' },
};

/*stock
una medicina controla existencias si tiene el campo "existencias" con número
se descuentan "porToma" unidades cada vez que se marca una toma como Tomada
control de existencias: solo cuento las pastillas de las medicinas que tienen número en "existencias"*/
const tieneStock = m => m.existencias !== '' && m.existencias != null;  // ¿esta medicina lleva control de pastillas? (si el campo está vacío, no)
const porToma = m => Number(m.porToma) || 1;  // cuántas unidades tomo cada vez (si no puse nada, 1)
const diasRestantes = m => tieneStock(m) ? Math.floor(m.existencias / (porToma(m) * m.horarios.length)) : null;  // existencias ÷ (unidades por toma × tomas al día) = para cuántos días me alcanza
const porResurtir = m => { const d = diasRestantes(m); return d !== null && d <= S.ajustes.avisoDias; };  // true si me alcanza para menos días que el aviso que puse en Ajustes (avisoDias)
const textoDias = m => { const d = diasRestantes(m); return d === null ? '' : d <= 0 ? 'Sin existencias' : `Alcanza para ${d} día${d === 1 ? '' : 's'}`; };  // el texto bonito: 'Alcanza para 3 días' o 'Sin existencias'
const miniatura = m => m.foto ? `<img class="foto" src="${m.foto}" alt="">` : '';  // si la medicina tiene foto, da el <img> chiquito; si no, nada

// cuando compro más medicina, aquí sumo las unidades nuevas
function resurtir(m) {
  const n = parseInt(prompt(`¿Cuántas unidades agregas a «${m.nombre}»?`), 10);  // prompt = cuadrito que me pregunta cuántas unidades compré
  if (!n || n < 1) return;
  m.existencias = Number(m.existencias) + n; guardar(); pintar();  // las sumo, guardo y vuelvo a dibujar
}
// redflag de "se está acabando" arriba de la pantalla Hoy
function pintarAvisos() {
  const box = $('avisos'); box.innerHTML = ''; box.hidden = tab !== 'hoy';
  // por cada medicina que se está acabando hago un botón rojo; si lo toco, me lleva a Medicinas para resurtir
  S.medicinas.filter(m => porResurtir(m)).forEach(m => {
    const p = S.perfiles.find(x => x.id === m.perfilId);
    const b = document.createElement('button');
    b.className = 'aviso';
    b.innerHTML = `⚠ <span><b>${esc(m.nombre)}</b> (${esc(p.nombre)}): ${esc(textoDias(m).toLowerCase())}. Toca para resurtir.</span>`;
    b.onclick = () => { perfilId = m.perfilId; tab = 'medicinas'; pintar(); };  // al tocarlo cambio de persona y de pestaña
    box.append(b);
  });
}

// mascotatamochatgpt
const MASCOTA = `<svg class="mascota" viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke="#2a3b57" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="28" cy="80" rx="8" ry="6" fill="#4d6f8f"/><ellipse cx="92" cy="80" rx="8" ry="6" fill="#4d6f8f"/>
  <ellipse cx="48" cy="104" rx="9" ry="5" fill="#4d6f8f"/><ellipse cx="72" cy="104" rx="9" ry="5" fill="#4d6f8f"/>
  <ellipse cx="60" cy="72" rx="34" ry="32" fill="#fff6d6"/>
  <path d="M60 36 C52 22 32 24 32 36 C32 48 52 50 60 36 C68 22 88 24 88 36 C88 48 68 50 60 36 Z" fill="#fff6d6"/>
  <ellipse cx="48" cy="68" rx="3" ry="5" fill="#2a3b57"/><ellipse cx="72" cy="68" rx="3" ry="5" fill="#2a3b57"/>
  <path d="M52 80 Q60 88 68 80"/></svg>`;
const vacioHTML = texto => `<div class="vacio">${MASCOTA}<p>${texto}</p></div>`;  // arma el mensaje de 'no hay nada' con la mascota y un texto

const etiquetaFecha = f => new Date(f + 'T00:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });  // convierte '2026-11-24' a 'martes, 24 de noviembre'

// la tira de arriba es mi historial: flechas para cambiar de semana, un día para verlo,
// y un puntito de color (verde = todo tomado, ámbar = parcial, rojo = faltaron).
function pintarSemana() {
  const box = $('semana'); box.hidden = tab !== 'hoy'; box.innerHTML = '';  // la tira solo se ve en la pestaña Hoy
  if (tab !== 'hoy') return;
  const ref = new Date(fechaVista + 'T00:00'), hoy = hoyStr();  // ref = el día que estoy viendo; con él saco a qué semana pertenece
  const lun = new Date(ref); lun.setDate(ref.getDate() - ((ref.getDay() + 6) % 7)); // la semana empieza en lunes
  let html = '<div class="tira"><button class="flecha" data-mover="-7" aria-label="Semana anterior">‹</button>';
  // armo los 7 botones de los días (lunes a domingo)
  for (let i = 0; i < 7; i++) {
    const d = new Date(lun); d.setDate(lun.getDate() + i);
    const f = fechaStr(d);
    // cada botón lleva el número del día, la letra y un puntito de color (según estadoDia).
    // 'sel' = el día que estoy viendo, 'hoy' = el día de hoy
    html += `<button class="dia${f === fechaVista ? ' sel' : ''}${f === hoy ? ' hoy' : ''}" data-fecha="${f}"><b>${d.getDate()}</b>${'LMMJVSD'[i]}<i class="punto" data-e="${estadoDia(perfilId, f)}"></i></button>`;
  }
  html += '<button class="flecha" data-mover="7" aria-label="Semana siguiente">›</button></div>';
  if (fechaVista !== hoy) html += '<button class="texto volver" data-hoy>Volver a hoy</button>';
  box.innerHTML = html;  // ahora sí pongo todo en la pantalla
  box.querySelectorAll('[data-fecha]').forEach(b => b.onclick = () => { fechaVista = b.dataset.fecha; pintar(); });  // tocar un día = ir a verlo
  box.querySelectorAll('[data-mover]').forEach(b => b.onclick = () => {  // las flechas mueven la semana (7 días atrás o adelante)
    const d = new Date(fechaVista + 'T00:00'); d.setDate(d.getDate() + Number(b.dataset.mover)); fechaVista = fechaStr(d); pintar();
  });
  const volver = box.querySelector('[data-hoy]'); if (volver) volver.onclick = () => { fechaVista = hoy; pintar(); };  // el botón 'Volver a hoy' me regresa al día de hoy
}

// pantallas
// Dibuja los botones redondos con los perfiles; al tocar uno, cambio de persona.
function pintarPerfiles() {
  const nav = $('perfiles'); nav.innerHTML = '';
  nav.hidden = tab === 'perfiles' || tab === 'ajustes';  // en Perfiles y Ajustes no hace falta elegir persona, así que escondo los botones
  S.perfiles.forEach(p => {
    const b = document.createElement('button');
    // un botón redondo por cada perfil, con su color y su inicial; al tocarlo cambio de persona
    b.className = 'chip' + (p.id === perfilId ? ' activo' : '');
    b.style.setProperty('--c', p.color);
    b.innerHTML = `<span class="avatar">${esc(p.nombre[0]?.toUpperCase())}</span>${esc(p.nombre)}`;
    b.onclick = () => { perfilId = p.id; pintar(); };
    nav.append(b);
  });
}
// pntalla hoy muestra las tomas del día elegido. Si es hoy, puedo confirmarlas; si es otro día, solo las veo.
function vistaHoy() {
  const lista = tomasDelDia(perfilId, fechaVista);  // las tomas de la persona y del día que estoy viendo
  const hechas = lista.filter(t => t.estado === 'tomada').length;  // cuántas ya me tomé
  const pct = lista.length ? Math.round((hechas / lista.length) * 100) : 0;  // el porcentaje para el circulito de arriba
  $('insignia').style.setProperty('--p', pct); $('insignia').firstElementChild.textContent = pct + '%';  // pinto el circulito
  const hoy = hoyStr(), esHoy = fechaVista === hoy;  // esHoy me dice si estoy viendo hoy o algún otro día
  // el texto chiquito de arriba: cambia si es hoy, un día pasado (historial) o uno futuro (programado)
  $('subtitulo').textContent = esHoy
    ? (lista.length ? `¿Qué toca hoy? · ${hechas} de ${lista.length}` : '¿Qué toca hoy?')
    : `${etiquetaFecha(fechaVista)} · ${fechaVista > hoy ? 'programado' : 'historial'}${lista.length ? ` · ${hechas} de ${lista.length}` : ''}`;
  // si no hay tomas, pongo la mascota con un mensaje; si sí hay, dejo la lista vacía y la lleno abajo
  $('lista').innerHTML = lista.length ? '' : vacioHTML(esHoy
    ? '¡Empecemos!<br>Toca el + para agregar la primera medicina.'
    : fechaVista < S.desde ? 'Este día es anterior a que empezara a usar la app, no hay registro.' : 'No hay tomas este día.');
  // ahora hago una tarjeta por cada toma
  lista.forEach(t => {
    const clave = claveEstado(t), e = ESTADOS[clave];  // clave = en qué estado está; e = su símbolo, texto y color
    const el = document.createElement('button');
    el.className = 'toma' + (e === ESTADOS.atrasada ? ' atrasada' : '') + (t.estado === 'tomada' || t.estado === 'omitida' ? ' hecha' : '');
    el.style.setProperty('--c', e.color);
    const clic = t.estado === 'pendiente' && t.fecha === hoy; // solo hoy se puede confirmar
    el.classList.toggle('solo', !clic);
    // dentro de la tarjeta: el circulito, la foto, el nombre y la dosis, y a la derecha la hora y el estado
    el.innerHTML = `<span class="marca">${{ tomada: '✓', omitida: '–', atrasada: '!', sinconfirmar: '?' }[clave] ?? ''}</span>${miniatura(t.m)}
      <span class="info"><div class="nombre">${esc(t.m.nombre)}</div><div class="detalle">${esc([t.m.dosis, t.m.instruccion].filter(Boolean).join(' · '))}</div></span>
      <span class="lado"><b class="hora">${horaBonita(t.hora)}</b><small>${e.texto}${t.estado === 'tomada' && t.horaReal ? ' · ' + horaBonita(t.horaReal) : ''}</small></span>`;
    if (clic) el.onclick = () => abrirHoja(t);  // solo las de hoy que están pendientes abren la hoja de Tomada / Posponer / Omitir
    $('lista').append(el);
  });
}
// Pantalla meds: la lista de medicinas del perfil con sus botones Editar, Resurtir y Eliminar
function vistaMedicinas() {
  const ms = S.medicinas.filter(m => m.perfilId === perfilId);  // ms = las medicinas de la persona que estoy viendo
  const p = S.perfiles.find(x => x.id === perfilId);
  $('lista').innerHTML = ms.length ? '' : vacioHTML('Aún no hay medicinas para este perfil.');
  // una tarjeta por cada medicina
  ms.forEach(m => {
    const dur = m.dias ? `${m.dias} días desde ${m.inicio}` : 'Sin fecha de fin';  // el texto de cuánto dura
    const stock = tieneStock(m)  // si controla existencias, muestro cuántas quedan (en rojo si ya hay que resurtir)
      ? `<div class="detalle${porResurtir(m) ? ' alerta' : ''}">📦 ${m.existencias} unidades · ${textoDias(m)}</div>` : '';
    const el = document.createElement('div');
    el.className = 'gestion'; el.style.setProperty('--c', p.color);
    el.innerHTML = `${miniatura(m)}<span class="info"><div class="nombre">${esc(m.nombre)}</div>
      <div class="detalle">${esc([m.dosis, m.instruccion].filter(Boolean).join(' · '))}</div>
      <div class="detalle">🕒 ${m.horarios.map(horaBonita).join(', ')} · ${esc(textoFrec(m))} · ${esc(dur)}</div>${stock}</span>
      <span class="acciones"><button class="texto" data-ed>Editar</button>${tieneStock(m) ? '<button class="texto" data-res>Resurtir</button>' : ''}<button class="texto rojo" data-del>Eliminar</button></span>`;
    el.querySelector('[data-ed]').onclick = () => formMedicina(m.id);  // Editar abre el formulario con los datos de esa medicina
    el.querySelector('[data-del]').onclick = () => borrarMedicina(m.id);  // Eliminar la borra (antes pregunta si estoy segura)
    const r = el.querySelector('[data-res]'); if (r) r.onclick = () => resurtir(m);
    $('lista').append(el);
  });
}
// Pantalla perfiles: la lista de personas de mi familia
function vistaPerfiles() {
  $('lista').innerHTML = '';
  S.perfiles.forEach(p => {
    const n = S.medicinas.filter(m => m.perfilId === p.id).length;  // n = cuántas medicinas tiene esa persona
    const el = document.createElement('div');
    el.className = 'gestion'; el.style.setProperty('--c', p.color);
    el.innerHTML = `<span class="avatar">${esc(p.nombre[0]?.toUpperCase())}</span>
      <span class="info"><div class="nombre">${esc(p.nombre)}</div><div class="detalle">${n} medicina${n === 1 ? '' : 's'}</div></span>
      <span class="acciones"><button class="texto" data-ed>Editar</button><button class="texto rojo" data-del>Eliminar</button></span>`;
    el.querySelector('[data-ed]').onclick = () => formPerfil(p.id);
    el.querySelector('[data-del]').onclick = () => borrarPerfil(p.id);
    $('lista').append(el);
  });
}
// la función principal de dibujo: la llamo cada vez que algo cambia para volver a pintar la pantalla.
// pone títulos, tira, perfiles y avisos, y llama a la pantalla de la pestaña activa
function pintar() {
  const perfil = S.perfiles.find(x => x.id === perfilId);  // la persona que estoy viendo
  $('titulo').textContent = { hoy: perfil.nombre, medicinas: perfil.nombre, perfiles: 'Perfiles', ajustes: 'Ajustes' }[tab];
  $('subtitulo').textContent = { hoy: '¿Qué toca hoy?', medicinas: 'Medicinas de', perfiles: 'Tu familia', ajustes: 'Configuración' }[tab];
  // ahora dibujo cada parte, de arriba hacia abajo
  pintarSemana();
  $('insignia').hidden = tab !== 'hoy';
  $('agregar').setAttribute('aria-label', tab === 'perfiles' ? 'Nuevo perfil' : 'Agregar medicina');
  $('agregar').hidden = tab === 'ajustes';
  document.querySelectorAll('#tabs [data-tab]').forEach(b => b.classList.toggle('activo', b.dataset.tab === tab));
  pintarPerfiles();
  pintarAvisos();
  ({ hoy: vistaHoy, medicinas: vistaMedicinas, perfiles: vistaPerfiles, ajustes: vistaAjustes })[tab]();  // es como un menú: según la pestaña (tab) elijo cuál pantalla dibujar y la ejecuto
}

// menudetoma
// abre la hoja de abajo con los botones desplgbls para la toma que toqué.
function abrirHoja(t) {
  seleccionada = t;
  $('hoja-nombre').textContent = t.m.nombre;
  $('hoja-detalle').textContent = [t.m.dosis, t.m.instruccion].filter(Boolean).join(' · ');
  $('hoja').hidden = $('fondo').hidden = false;
}
// Cierra esa hoja.
function cerrarHoja() { $('hoja').hidden = $('fondo').hidden = true; seleccionada = null; plugin('Alarma')?.detener?.(); }
$('fondo').onclick = cerrarHoja;  // tocar el fondo oscuro también cierra la hoja
// Lo que pasa al tocar un botón de la hoja: anoto el resultado en mi diario y, si tomé, descuento existencias.
$('hoja').onclick = e => {
  // a = el botón que toqué: 'tomada', 'posponer' u 'omitida' (viene escrito en el HTML como data-accion)
  const a = e.target.dataset.accion;
  if (!a || !seleccionada) return;
  const r = { ...S.registro[seleccionada.k] }; // copio la línea del diario (con su copia de nombre y dosis)
  if (a === 'posponer') { r.pospuesta += 10; r.avisoEn = Date.now() + 10 * 60000; } // pospuesta suma 10 min y avisoEn = cuándo me vuelve a avisar (la hora de la toma NO se mueve)
  else {
    r.estado = a; r.horaReal = horaActual();  // se guarda la hora real de la toma
    const m = S.medicinas.find(x => x.id === seleccionada.medId) || {}; // busco la medicina real para descontarle pastillas
    if (a === 'tomada' && tieneStock(m)) m.existencias = Math.max(0, Number(m.existencias) - porToma(m));
  }
  // guardo la línea ya cambiada en el diario, guardo todo, cierro la hoja y vuelvo a dibujar
  S.registro[seleccionada.k] = r;
  guardar(); cerrarHoja(); pintar();
};

// altaybajademedicinassolas
// pide confrm para borrar la md lo que ya tomé en días pasados se queda en el historial
function borrarMedicina(id) {
  const m = S.medicinas.find(x => x.id === id);
  if (!confirm(`¿Eliminar «${m.nombre}»? Se borrarán sus horarios.`)) return false;  // confirm = cuadrito de Aceptar/Cancelar; si cancelo, no hago nada
  S.medicinas = S.medicinas.filter(x => x.id !== id);  // me quedo con todas las medicinas MENOS la que borro
  guardar(); pintar(); return true;
}
// crrar formlol
function cerrarForm() { $('form').hidden = true; $('form').innerHTML = ''; }

// agg y edt Si recibo un id, edito; si no, creo una nueva.
function formMedicina(id) {
  // orig = la medicina que estoy editando (si es nueva, no existe)
  const orig = S.medicinas.find(x => x.id === id);
  // d = el borrador del formulario: copio los datos de orig (o pongo vacíos si es nueva) para no cambiar nada hasta tocar Guardar
  const d = { foto: '', existencias: '', porToma: 1, frec: { tipo: 'diario', cada: 2, dias: [1, 2, 3, 4, 5, 6, 0] }, ...(orig ? { ...orig, horarios: [...orig.horarios] }
    : { perfilId, nombre: '', dosis: '', instruccion: '', horarios: ['08:00'], inicio: hoyStr(), dias: '' }) };
  const f = $('form');
  // leer copia lo que escribí en las casillas al borrador d. La uso antes de volver a dibujar el formulario para no perder lo escrito.
  // dibujar (abajo) arma todo el formulario con lo que hay en d.
  const leer = () => {
    d.nombre = $('f-nombre').value; d.dosis = $('f-dosis').value; d.instruccion = $('f-instr').value;
    d.perfilId = $('f-perfil').value; d.inicio = $('f-inicio').value; d.dias = $('f-dias').value;
    d.existencias = $('f-exist').value; d.porToma = $('f-porToma').value;
    const cb = [...f.querySelectorAll('.f-dia')];  // las casillas de los días de la semana (si están en pantalla)
    d.frec = { tipo: $('f-frec').value, cada: Math.max(2, Number($('f-cada')?.value) || d.frec.cada), dias: cb.length ? cb.filter(c => c.checked).map(c => +c.value) : d.frec.dias };
    d.horarios = [...f.querySelectorAll('.f-hora')].map(i => i.value);
  };
  //12:02 odiolavidaquierodormir
  const dibujar = () => {
    f.innerHTML = `
      <button class="texto" id="f-volver">← Volver</button>
      <h2>${id ? 'Editar medicina' : 'Nueva medicina'}</h2>
      <div class="foto-bloque">
        ${d.foto ? `<img class="foto grande-foto" src="${d.foto}" alt="Foto de la medicina">` : '<div class="sin-foto">📷</div>'}
        <div><button class="texto" id="f-camara">Tomar foto</button><button class="texto" id="f-galeria">Elegir de la galería</button>
        ${d.foto ? '<button class="texto rojo" id="f-quitarfoto">Quitar foto</button>' : ''}</div>
      </div>
      <label>Nombre de la medicina<input id="f-nombre" value="${esc(d.nombre)}" placeholder="Ej. Metformina"></label>
      <label>Dosis<input id="f-dosis" value="${esc(d.dosis)}" placeholder="Ej. 850 mg · 1 tableta"></label>
      <label>Instrucciones<input id="f-instr" list="instrs" value="${esc(d.instruccion)}" placeholder="Ej. Con alimentos"></label>
      <datalist id="instrs">${INSTRUCCIONES.map(i => `<option value="${i}">`).join('')}</datalist>
      <label>¿Para quién es?<select id="f-perfil">${S.perfiles.map(p => `<option value="${p.id}" ${p.id === d.perfilId ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label>
      <fieldset><legend>Horarios</legend>
        ${d.horarios.map((h, i) => `<div class="fila"><input type="time" class="f-hora" value="${h}"><button class="texto rojo" data-quitar="${i}">Quitar</button></div>`).join('')}
        <button class="texto" id="f-mas">+ Agregar horario</button></fieldset>
      <label>¿Cada cuánto la tomo?<select id="f-frec">
        <option value="diario" ${d.frec.tipo === 'diario' ? 'selected' : ''}>Todos los días</option>
        <option value="cada" ${d.frec.tipo === 'cada' ? 'selected' : ''}>Cada cierto número de días</option>
        <option value="semana" ${d.frec.tipo === 'semana' ? 'selected' : ''}>Solo ciertos días de la semana</option></select></label>
      ${d.frec.tipo === 'cada' ? `<label>Tomarla cada cuántos días<input type="number" min="2" id="f-cada" value="${d.frec.cada}"></label>` : ''}
      ${d.frec.tipo === 'semana' ? `<fieldset><legend>Días</legend><div class="dias-sem">${['D', 'L', 'M', 'X', 'J', 'V', 'S'].map((l, i) => `<label><input type="checkbox" class="f-dia" value="${i}" ${d.frec.dias.includes(i) ? 'checked' : ''}>${l}</label>`).join('')}</div></fieldset>` : ''}
      <label>Atajo: horarios cada (horas) a partir del primero<input type="number" min="1" max="23" id="f-horas" placeholder="Ej. 8"></label>
      <button class="texto" id="f-gen">Generar horarios</button>
      <label>Fecha de inicio<input type="date" id="f-inicio" value="${d.inicio}"></label>
      <label>Duración en días (déjalo vacío si no tiene fin)<input type="number" min="1" id="f-dias" value="${d.dias}" placeholder="Ej. 7"></label>
      <label>Existencias actuales, en unidades (vacío si no las controlas)<input type="number" min="0" id="f-exist" value="${d.existencias}" placeholder="Ej. 30"></label>
      <label>Unidades por toma<input type="number" min="1" id="f-porToma" value="${d.porToma}"></label>
      <p class="error" id="f-error"></p>
      <button class="grande verde" id="f-guardar">Guardar</button>
      ${id ? '<button class="grande rojo" id="f-eliminar">Eliminar medicina</button>' : ''}`;
    $('f-volver').onclick = cerrarForm;
    // elegirFoto: abre la cámara (captura = true) o la galería. La foto se achica con reducirFoto antes de guardarla.
    const elegirFoto = captura => {
      leer();
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
      if (captura) i.capture = 'environment';
      i.onchange = async () => {
        if (!i.files[0]) return;
        try { d.foto = await reducirFoto(i.files[0]); } catch (e) { alert('No se pudo leer la foto.'); }
        dibujar();
      };
      i.click();
    };
    $('f-camara').onclick = () => elegirFoto(true);
    $('f-galeria').onclick = () => elegirFoto(false);
    if (d.foto) $('f-quitarfoto').onclick = () => { leer(); d.foto = ''; dibujar(); };
    $('f-frec').onchange = () => { leer(); dibujar(); };  // si cambio el tipo de frecuencia, se redibuja con las casillas que toquen
    $('f-gen').onclick = () => {  // atajo 'cada 8 horas': desde la primera hora voy sumando de 8 en 8 hasta completar el día
      leer(); const paso = Number($('f-horas').value); if (!paso) return;
      const ini = aMin(d.horarios[0] || '08:00'); d.horarios = [];
      for (let x = 0; x < 1440; x += paso * 60) { const m = (ini + x) % 1440; d.horarios.push(`${dos(Math.floor(m / 60))}:${dos(m % 60)}`); }
      dibujar();
    };
    $('f-mas').onclick = () => { leer(); d.horarios.push('12:00'); dibujar(); };  // + Agregar horario: agrego una hora más (12:00) para que la cambie
    f.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => { leer(); d.horarios.splice(+b.dataset.quitar, 1); dibujar(); });  // Quitar: borra ese horario de la lista
    $('f-guardar').onclick = () => {
      leer();
      const hs = [...new Set(d.horarios.filter(Boolean))].sort();  // hs = las horas sin repetir y ordenadas
      const error = t => { $('f-error').textContent = t; };
      if (!d.nombre.trim()) return error('Escribe el nombre de la medicina.');  // validaciones: si falta algo muestro el error y no guardo
      if (!hs.length) return error('Agrega al menos un horario.');
      if (d.frec.tipo === 'semana' && !d.frec.dias.length) return error('Elige al menos un día de la semana.');
      // obj = la medicina ya terminada. Si estoy editando conservo su id; si es nueva le invento uno.
      const obj = { id: id || nuevoId(), perfilId: d.perfilId, nombre: d.nombre.trim(), dosis: d.dosis.trim(),
        instruccion: d.instruccion.trim(), horarios: hs, inicio: d.inicio || hoyStr(), dias: d.dias ? Number(d.dias) : '',
        foto: d.foto, frec: d.frec, existencias: d.existencias === '' ? '' : Math.max(0, Number(d.existencias)), porToma: Math.max(1, Number(d.porToma) || 1), creada: orig?.creada || hoyStr() };
      if (id) S.medicinas = S.medicinas.map(x => x.id === id ? obj : x); else S.medicinas.push(obj);  // si edito, cambio la vieja por la nueva; si es nueva, la agrego a la lista
      perfilId = obj.perfilId; guardar(); cerrarForm(); pintar();  // me cambio a la persona de esa medicina, guardo, cierro y vuelvo a dibujar
    };
    if (id) $('f-eliminar').onclick = () => { if (borrarMedicina(id)) cerrarForm(); };
  };
  dibujar(); f.hidden = false;
}

// satatnas2
// altas y bajas de perfil si brras prfil brras las mds
function borrarPerfil(id) {
  if (S.perfiles.length <= 1) { alert('Debe quedar al menos un perfil.'); return false; }  // no dejo borrar al último perfil
  const p = S.perfiles.find(x => x.id === id);
  const n = S.medicinas.filter(m => m.perfilId === id).length;
  if (!confirm(`¿Eliminar el perfil «${p.nombre}»?` + (n ? ` También se borrarán sus ${n} medicina(s).` : ''))) return false;
  S.perfiles = S.perfiles.filter(x => x.id !== id);  // me quedo con todos los perfiles MENOS el que borro
  S.medicinas = S.medicinas.filter(m => m.perfilId !== id);  // y también borro las medicinas de esa persona
  if (perfilId === id) perfilId = S.perfiles[0].id;
  guardar(); pintar(); return true;
}
// form para crear o editar un perfil: nombre y color.
function formPerfil(id) {
  const orig = S.perfiles.find(x => x.id === id);
  // d = borrador del formulario; si el perfil es nuevo le doy un color que va rotando de la lista COLORES
  const d = { aviso: 'alarma', ...(orig ? { ...orig } : { nombre: '', color: COLORES[S.perfiles.length % COLORES.length] }) };
  const f = $('form');
  const dibujar = () => {
    f.innerHTML = `
      <button class="texto" id="f-volver">← Volver</button>
      <h2>${id ? 'Editar perfil' : 'Nuevo perfil'}</h2>
      <label>Nombre<input id="f-nombre" value="${esc(d.nombre)}" placeholder="Ej. Papá"></label>
      <label>Tipo de aviso<select id="f-aviso"><option value="alarma" ${d.aviso !== 'notificacion' ? 'selected' : ''}>⏰ Alarma (suena fuerte)</option><option value="notificacion" ${d.aviso === 'notificacion' ? 'selected' : ''}>🔔 Notificación normal</option></select></label>
      <fieldset><legend>Color</legend><div class="colores">
        ${COLORES.map(c => `<button data-color="${c}" style="--c:${c}" class="${c === d.color ? 'activo' : ''}" aria-label="Color"></button>`).join('')}
      </div></fieldset>
      <p class="error" id="f-error"></p>
      <button class="grande verde" id="f-guardar">Guardar</button>
      ${id ? '<button class="grande rojo" id="f-eliminar">Eliminar perfil</button>' : ''}`;
    $('f-volver').onclick = cerrarForm;
    f.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { d.nombre = $('f-nombre').value; d.aviso = $('f-aviso').value; d.color = b.dataset.color; dibujar(); });
    $('f-guardar').onclick = () => {
      d.nombre = $('f-nombre').value.trim(); d.aviso = $('f-aviso').value;
      if (!d.nombre) { $('f-error').textContent = 'Escribe un nombre.'; return; }
      if (id) S.perfiles = S.perfiles.map(x => x.id === id ? { ...x, nombre: d.nombre, color: d.color, aviso: d.aviso } : x);
      else { const n = { id: nuevoId(), nombre: d.nombre, color: d.color, aviso: d.aviso }; S.perfiles.push(n); perfilId = n.id; }  // perfil nuevo: le invento id, lo agrego a la lista y me cambio a él
      guardar(); cerrarForm(); pintar();
    };
    if (id) $('f-eliminar').onclick = () => { if (borrarPerfil(id)) cerrarForm(); };
  };
  dibujar(); f.hidden = false;
}

// foto red a 480 p ahorrar
function reducirFoto(file) {
  return new Promise((ok, fallo) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 480 / Math.max(img.width, img.height));  // k = cuánto la achico para que su lado más largo mida 480 px (si ya es chica, no la agrando)
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);  // la dibujo en un lienzo (canvas) más chico
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.7));  // la convierto a JPG calidad 70% en forma de texto (base64) para guardarla dentro de S
    };
    img.onerror = fallo; img.src = url;
  });
}

//json
async function exportarRespaldo() {
  const json = JSON.stringify({ app: 'medicinas-familia', version: 2, fecha: new Date().toISOString(), datos: S }, null, 2);  // convierto todo S a texto para meterlo en un archivo
  const nombre = `respaldo-medicinas-${hoyStr()}.json`;
  const P = { Filesystem: plugin('Filesystem'), Share: plugin('Share') };  // P = los plugins de la app; en el navegador no existen
  try {
    if (P?.Filesystem && P?.Share) {  // dentro de la app: se comparte por WhatsApp, correo, Drive...
      const r = await P.Filesystem.writeFile({ path: nombre, data: json, directory: 'CACHE', encoding: 'utf8' });
      await P.Share.share({ title: 'Respaldo de medicinas', url: r.uri });
    } else {                          // en el navegador: descarga normal
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = nombre; a.click();
    }
  } catch (e) {
    const msg = String(e?.message || e);
    if (!/cancel/i.test(msg)) alert('No se pudo exportar: ' + msg);
  }
}
// lee un archivo de respaldo y lo pone en la app, reemplazando lo actual (primero me pregunta).
function importarRespaldo(file) {
  if (!file) return;
  const lector = new FileReader();
  lector.onload = () => {
    try {
      const j = JSON.parse(lector.result), d = j.datos || j;  // leo el texto del archivo y lo convierto a datos
      if (!Array.isArray(d.perfiles) || !d.perfiles.length || !Array.isArray(d.medicinas)) throw new Error('formato');  // reviso que sí sea un respaldo mío (que tenga perfiles y medicinas)
      if (!confirm(`Este respaldo tiene ${d.perfiles.length} perfil(es) y ${d.medicinas.length} medicina(s). Reemplazará TODO lo que hay ahora en la app. ¿Continuar?`)) return;
      S = { perfiles: d.perfiles, medicinas: d.medicinas, registro: d.registro || {}, ajustes: d.ajustes || { avisoDias: 5 }, desde: d.desde, ultimoDia: d.ultimoDia };  // aquí reemplazo TODO lo que tenía por lo del respaldo
      perfilId = S.perfiles[0].id; guardar(); pintar();
      alert('Respaldo restaurado.');
    } catch (e) { alert('El archivo no es un respaldo válido.'); }
  };
  lector.readAsText(file);
}

// respaldo, aviso de existencias y prueba de notificaciones.
function vistaAjustes() {
  $('lista').innerHTML = `
    <div class="bloque"><h3>🔠 Tamaño de letra</h3><p>Para leer más cómodo.</p>
      <div class="fila">${Object.keys(LETRAS).map(k => `<button class="chip${(S.ajustes.letra || 'normal') === k ? ' activo' : ''}" data-letra="${k}">${{ normal: 'Normal', grande: 'Grande', enorme: 'Enorme' }[k]}</button>`).join('')}</div></div>
    <div class="bloque"><h3>💾 Respaldo</h3>
      <p>Guarda tus datos en un archivo y envíalo por WhatsApp, correo o Drive. Si cambias de teléfono o desinstalas la app, impórtalo para recuperar todo.</p>
      <button class="grande azul" id="exp">Exportar respaldo</button>
      <button class="grande gris" id="imp">Importar respaldo</button></div>
    <div class="bloque"><h3>📦 Existencias</h3>
      <label>Avisar cuando falten estos días de medicina
        <input type="number" min="1" max="60" id="aviso-dias" value="${S.ajustes.avisoDias}"></label></div>
    <div class="bloque"><h3>🔔 Notificaciones</h3>
      <p>Recibo un aviso a la hora de cada toma. Si no llegan, reviso que la app no esté en ahorro de batería.</p>
      <button class="grande azul" id="prueba">Probar notificación (en 5 segundos)</button>
      <button class="grande gris" id="diag">Revisar avisos</button>
      <pre id="diag-out"></pre></div>
    <div class="bloque"><h3>⏰ Alarma tipo despertador</h3>
      <p>Suena fuerte y prende la pantalla aunque esté bloqueada. En Android 14 o más, activa «pantalla completa» en Permisos.</p>
      <button class="grande azul" id="prueba-alarma">Probar alarma (en 10 segundos)</button>
      <button class="grande gris" id="permisos-alarma">Permisos de alarma</button></div>
    <div class="bloque"><h3>🔋 Si tu teléfono es Xiaomi, Redmi o Poco</h3>
      <p>1) Ajustes > Aplicaciones > Administrar aplicaciones > Medicinas en Familia.</p>
      <p>2) Activa «Inicio automático».</p>
      <p>3) En «Ahorro de batería» elige «Sin restricciones».</p>
      <p>4) En «Notificaciones» permite todas, incluida «Mostrar en pantalla de bloqueo».</p>
      <p>5) En la pantalla de apps recientes, mantén presionada la app y toca el candado para que no se cierre sola.</p></div>`;
  $('lista').querySelectorAll('[data-letra]').forEach(b => b.onclick = () => { S.ajustes.letra = b.dataset.letra; guardar(); aplicarLetra(); pintar(); });  // elegir el tamaño de letra
  $('exp').onclick = exportarRespaldo;
  $('prueba').onclick = probarNotificacion;
  $('prueba-alarma').onclick = probarAlarma;  // prueba de la alarma
  $('permisos-alarma').onclick = () => plugin('Alarma')?.ajustes?.();  // abre los permisos de android
  $('diag').onclick = diagnosticarAvisos;  // el botón revisar avisos
  $('imp').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.onchange = () => importarRespaldo(i.files[0]); i.click(); };  // importar: abro el selector de archivos y le paso el que elija a importarRespaldo
  $('aviso-dias').onchange = e => { S.ajustes.avisoDias = Math.max(1, Number(e.target.value) || 5); guardar(); pintarAvisos(); };  // al cambiar el número de días lo guardo y actualizo los avisos rojos
}

// notis
// alarmas dsps
// instalalaapplena
const DIAS_AVISO = 3;  // programo los avisos de hoy y los 2 días siguientes
const CANAL = { id: 'tomas', name: 'Recordatorios de medicinas', importance: 5, visibility: 1, vibration: true };  // el 'canal' es el tipo de notificación en Android; importance 5 = que suene y se vea. Se puede ajustar en el teléfono
// busca un plugin (notis, compartir, archivos) de 3 formas xq mi app no usa empaquetador
// y a veces el plugin no aparece solito en Capacitor.Plugins
function plugin(nombre) {
  const C = window.Capacitor;
  if (!C) return undefined;  // no estoy en la app, estoy en el navegador
  if (C.Plugins?.[nombre]) return C.Plugins[nombre];  // 1) ya viene listo
  if (typeof C.registerPlugin === 'function') {  // 2) lo registro yo
    try { return C.registerPlugin(nombre); } catch (e) { /* sigo con la otra forma */ }
  }
  if (typeof C.nativePromise === 'function' && C.isNativePlatform?.()) {  // 3) le hablo directo a android
    return new Proxy({}, { get: (_, metodo) => {
      if (metodo === 'then') return undefined;  // pa q no lo confundan con una promesa
      if (metodo === 'addListener') return async () => ({ remove() {} });
      return opciones => C.nativePromise(nombre, String(metodo), opciones || {});
    } });
  }
  return undefined;
}
const pluginAvisos = () => plugin('LocalNotifications');  // el plugin solo existe dentro del APK; en el navegador no hay nada, por eso reviso antes de usarlo

// pide permiso para mostrar notificaciones
async function permisoAvisos(LN) {
  let p = await LN.checkPermissions();  // ¿ya me dieron permiso?
  if (p.display !== 'granted') p = await LN.requestPermissions();  // si no, se lo pido a la persona
  return p.display === 'granted';
}

// borro los avisos pendientes y vuelvo a programar los de los próximos días.
// salto las tomas que ya marqué como tomadas u omitidas. Si pospuse una, aviso a la hora nueva.
async function programarNotificaciones() {
  const LN = pluginAvisos(); if (!LN) return;
  try {
    if (!(await permisoAvisos(LN))) return;
    await LN.createChannel(CANAL);
    const pendientes = await LN.getPending();
    if (pendientes.notifications.length) await LN.cancel({ notifications: pendientes.notifications.map(n => ({ id: n.id })) });  // primero borro los avisos viejos para no repetirlos
    const ahora = Date.now(), avisos = [], alarmas = []; let id = 1;  // avisos = la lista nueva que voy armando; id = el número que necesita cada aviso
    for (let i = 0; i < DIAS_AVISO; i++) {  // por cada uno de los próximos días
      const dia = new Date(); dia.setDate(dia.getDate() + i);
      const fecha = fechaStr(dia);
      S.medicinas.filter(m => activaHoy(m, fecha)).forEach(m => m.horarios.forEach(hora => {
        const r = S.registro[`${fecha}|${m.id}|${hora}`];
        if (r && r.estado !== 'pendiente') return;  // ya la tomé u omiti, no hace falta avisar
        let cuando = new Date(`${fecha}T${hora}:00`).getTime();  // cuando = el momento exacto del aviso (la hora de la toma)
        if (r?.avisoEn > ahora) cuando = r.avisoEn;  // si la pospuse, el aviso es a la hora nueva
        if (cuando <= ahora) return;  // si esa hora ya pasó, no programo nada
        const perfil = S.perfiles.find(p => p.id === m.perfilId);
        if (perfil?.aviso !== 'notificacion') {  // si el perfil usa alarma: va al plugin nativo, con 3 repeticiones (+5, +10 y +15 min) por si no la atiendo
          [0, 5, 10, 15].forEach(min => alarmas.push({ id: alarmas.length + 1, cuando: cuando + min * 60000, clave: `${fecha}|${m.id}|${hora}`,
            titulo: m.nombre, texto: [perfil?.nombre, m.dosis, m.instruccion].filter(Boolean).join(' · ') }));
          return;
        }
        avisos.push({ id: id++, channelId: CANAL.id, title: `💊 ${m.nombre}`,  // armo un aviso: título = nombre de la medicina, texto = persona · dosis · instrucciones
          body: [perfil?.nombre, m.dosis, m.instruccion].filter(Boolean).join(' · '),
          schedule: { at: new Date(cuando), allowWhileIdle: true } });
      }));
    }
    await plugin('Alarma')?.programar({ alarmas });  // las alarmas (despertador) van al plugin nativo; si la lista va vacía, borra las viejas
    if (avisos.length) await LN.schedule({ notifications: avisos });  // le entrego todos los avisos juntos a Android para que suenen aunque cierre la app
  } catch (e) { ultimoErrorAvisos = String(e?.message || e); console.warn('No pude programar los avisos:', e); }
}

// boton de ajustes me manda un aviso de prueba en 5 segundos para comprobar que todo funciona.
async function probarNotificacion() {
  const LN = pluginAvisos();
  if (!LN) return alert("No encuentro el plugin de notificaciones. Toca 'Revisar avisos' para ver el detalle.");
  try {
    if (!(await permisoAvisos(LN))) return alert('Falta el permiso. Actívalo en Ajustes de Android > Apps > Medicinas en Familia > Notificaciones.');
    await LN.createChannel(CANAL);
    await LN.schedule({ notifications: [{ id: 999999, channelId: CANAL.id, title: '💊 Prueba', body: 'Si ves esto, los avisos funcionan.',
      schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }] });
    alert('Listo. En unos 5 segundos debe llegar un aviso; puedes salir de la app para verlo.');
  } catch (e) { alert('No se pudo programar el aviso: ' + (e?.message || e)); }  // si algo truena, me dice qué fue
}

// letra ajustable: cambia el tamaño de TODO el texto. como casi todo se mide en rem (relativo a la página),
// basta con cambiar el tamaño base de la página. se guarda en S.ajustes.letra
const LETRAS = { normal: 16, grande: 19, enorme: 22 };
function aplicarLetra() {
  const px = LETRAS[S.ajustes.letra] || 16;
  document.documentElement.style.fontSize = px + 'px';
  document.documentElement.style.setProperty('--letra', (px + 1) + 'px');
}

// bienvenida: solo sale la primera vez (S.bienvenida). me pide el nombre y deja listo el primer perfil
function bienvenida() {
  const f = $('form'); let nombre = '', color = COLORES[0];
  const dibujar = () => {
    f.innerHTML = `<div style="text-align:center">${MASCOTA}</div><h2>¡Hola! 👋</h2>
      <p>Vamos a crear el primer perfil: la persona que va a tomar las medicinas. Después puedo agregar más.</p>
      <label>Nombre<input id="f-nombre" value="${esc(nombre)}" placeholder="Ej. Mamá"></label>
      <fieldset><legend>Color</legend><div class="colores">${COLORES.map(c => `<button data-color="${c}" style="--c:${c}" class="${c === color ? 'activo' : ''}" aria-label="Color"></button>`).join('')}</div></fieldset>
      <p class="error" id="f-error"></p><button class="grande verde" id="f-guardar">Empezar</button>`;
    f.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { nombre = $('f-nombre').value; color = b.dataset.color; dibujar(); });
    $('f-guardar').onclick = () => {
      nombre = $('f-nombre').value.trim();
      if (!nombre) { $('f-error').textContent = 'Escribe un nombre.'; return; }
      Object.assign(S.perfiles[0], { nombre, color }); delete S.bienvenida;  // ya no vuelve a salir
      guardar(); cerrarForm(); pintar();
    };
  };
  dibujar(); f.hidden = false;
}

// alarma despertador: la mayoría está en codigo nativo (carpeta native/). aqui solo reviso si suena una
// y abro la hoja de Tomada / Posponer / Omitir de esa toma
async function revisarAlarma() {
  const A = plugin('Alarma'); if (!A) return;
  try {
    const r = await A.sonando(); if (!r?.sonando) return;
    if (r.clave.startsWith('prueba')) { alert('¡La alarma funciona!'); A.detener(); return; }  // era la alarma de prueba
    const fecha = r.clave.split('|')[0];
    for (const p of S.perfiles) {
      const t = tomasDelDia(p.id, fecha).find(x => x.k === r.clave);
      if (t && t.estado === 'pendiente') { perfilId = p.id; tab = 'hoy'; fechaVista = fecha; pintar(); abrirHoja(t); return; }
    }
    A.detener();  // esa toma ya no está pendiente: la callo
  } catch (e) { /* sin alarma */ }
}

// boton de ajustes: alarma de prueba en 10 segundos (bloquea la pantalla pa ver si prende sola)
async function probarAlarma() {
  const A = plugin('Alarma');
  if (!A) return alert('No encuentro el plugin de alarma. Revisa que el APK sea el nuevo.');
  try {
    await A.programar({ alarmas: [{ id: 1, cuando: Date.now() + 10000, clave: 'prueba|x|00:00', titulo: 'Prueba', texto: 'Si suena, funciona' }] });
    alert('Listo. Bloquea la pantalla: en 10 segundos debe sonar.');
  } catch (e) { alert('No se pudo: ' + (e?.message || e)); }
}

// diagnostico
// guarda el último error al programar avisos pa enseñármelo en Ajustes
let ultimoErrorAvisos = '';

// boton 'Revisar avisos': escribe en pantalla qué está bien y qué mal con las notis.
// si algo falla, copio ese texto y se lo mando a quien me ayuda
async function diagnosticarAvisos() {
  const C = window.Capacitor, s = [];  // s = las líneas que voy a mostrar
  s.push(`Capacitor: ${C ? 'sí' : 'NO'} · app nativa: ${C?.isNativePlatform?.() ? 'sí' : 'NO'} · plataforma: ${C?.getPlatform?.() ?? '?'}`);
  s.push(`Plugins que veo: ${Object.keys(C?.Plugins || {}).join(', ') || 'ninguno'}`);
  const LN = pluginAvisos();
  s.push(`Plugin de notificaciones: ${LN ? 'encontrado' : 'NO encontrado'}`);
  if (LN) {  // si lo encontré, le pregunto cómo está todo
    try { s.push(`Permiso de notificaciones: ${(await LN.checkPermissions()).display}`); } catch (e) { s.push('Permiso: error → ' + (e?.message || e)); }
    try { s.push(`Alarmas exactas: ${(await LN.checkExactNotificationSetting()).exact_alarm}`); } catch (e) { s.push('Alarmas exactas: no disponible en este Android'); }
    try { s.push(`Avisos programados ahorita: ${(await LN.getPending()).notifications.length}`); } catch (e) { s.push('Avisos programados: error → ' + (e?.message || e)); }
  }
  s.push(`Plugin de alarma: ${plugin('Alarma') ? 'encontrado' : 'NO encontrado'}`);
  s.push(`Último error al programar: ${ultimoErrorAvisos || 'ninguno'}`);
  $('diag-out').textContent = s.join('\n');
}

// navegacion
// los botones de la barra de abajo cambian de pestaña.
document.querySelectorAll('#tabs [data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; pintar(); });
// el botón + agrega un perfil ouna med
$('agregar').onclick = () => (tab === 'perfiles' ? formPerfil() : formMedicina());

// td listo
aplicarLetra();  // pongo el tamaño de letra que elegí
guardar(); // arma las tomas de hoy y programa los avisos
pintar();
// cada minuto: si cambió el día armo las tomas nuevas, y si estoy viendo Hoy repinto para que atrasada se actualice solo
setTimeout(revisarAlarma, 800);  // al abrir la app reviso si había una alarma sonando
if (S.bienvenida) bienvenida();  // primera vez: pantalla de bienvenida
setInterval(() => {
  if (S.ultimoDia !== hoyStr()) guardar();                       // cambió el día: armo las tomas nuevas
  if (tab === 'hoy' && $('form').hidden) { pintarSemana(); vistaHoy(); }
}, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { guardar(); pintar(); revisarAlarma(); } }); // al volver a la app
// Si toco una notificación, la app abre en Hoy.
try { pluginAvisos()?.addListener('localNotificationActionPerformed', () => { tab = 'hoy'; fechaVista = hoyStr(); pintar(); }); } catch (e) { /* sin plugin: no pasa nada */ }