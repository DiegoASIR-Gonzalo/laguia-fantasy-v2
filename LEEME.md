# LAGUÍA Fantasy v2 · Entrega

## Un solo HTML para toda la interfaz

`public/index.html` incluye el CSS, JavaScript, imagen de estadio y una copia inicial de estadísticas públicas. Puedes abrirlo para explorar la demo. Los retratos oficiales y las fuentes se descargan de sus proveedores.

Para datos en vivo, tus ligas y el login, sirve el HTML junto al servidor HTTPS. El servidor es necesario para proteger los tokens; no basta con subir un HTML a un hosting estático.

## Vercel

1. Extrae el ZIP y despliega esta carpeta con Vercel. `vercel.json` configura `public/` como directorio estático y `api/[...route].js` atiende las rutas de un nivel y `api/auth/start.js` registra el inicio de sesión. No hay dependencias de producción.
2. Añade `SESSION_SECRET` en las variables de entorno de producción. Usa un valor aleatorio de al menos 32 bytes y mantenlo secreto. Puedes generar uno en tu ordenador con `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
3. Vuelve a desplegar tras configurar el secreto. Comprueba que `/api/health` indica `"authConfigured": true`. Abre la URL, conecta tu cuenta y elige una liga. Para editar la interfaz, modifica únicamente `public/index.html`.

## Cloudflare Workers

También se incluye `cloudflare-worker.js`, que sirve el mismo HTML y sus endpoints sin archivos estáticos adicionales. Configura `SESSION_SECRET` como secreto del Worker y usa HTTPS. Esta copia no incluye el ZIP de descarga dentro de sí misma.

## Cómo funciona el acceso

El acceso abre la página oficial de LALIGA. Conserva el flujo de la web original: el cliente nativo redirige a `authredirect://com.lfp.laligafantasy`. Copia esa URL final con `code` y `state`, y pégala en el formulario. El servidor valida el estado, canjea el código con PKCE y comprueba el acceso a la API. El primer acceso se recomienda desde ordenador, porque el móvil puede abrir la app oficial. El estado viaja sellado con `SESSION_SECRET` (AES-GCM, caduca a los 15 minutos) e incluye el verificador PKCE cifrado, así que la URL capturada en un navegador puede pegarse y completarse en otro; trata esa URL como un código de acceso y no la compartas.

Al marcar «Recordarme durante 7 días», la cookie dura como máximo una semana. Los tokens se cifran con AES-GCM, las cookies son HttpOnly/Secure/SameSite y la autorización se renueva al usar la app cuando va a caducar. Una revocación o caducidad del permiso de LALIGA obliga a conectar de nuevo. No podemos garantizar siete días si el proveedor deja de admitir la renovación. Sin «Recordarme», la sesión dura hasta 24 horas.

Cambiar `SESSION_SECRET` invalida las sesiones existentes. Cerrar sesión borra las cookies de este navegador; no cierra otras sesiones de tu cuenta LALIGA. Los tokens no se entregan al JavaScript y la contraseña no se solicita en esta web.

## Funciones incluidas

- **Resumen** avisa al entrar en una liga con recompensa diaria disponible y permite reclamarla desde la propia app. Se muestra el total pendiente (+100.000 € o +200.000 € según haya una o dos recompensas) y se cobran todas las disponibles, comprobando el estado y el saldo antes y después. En móvil también puedes abrir la app oficial desde el aviso.
- **Mi plantilla** permite cambiar entre forma, valor, jornadas, próximo rival, nacionalidad, pie dominante, goles, tarjetas, minutos, balón parado, jerarquía y situación de mercado. El escudo identifica el blindaje activo y el botón de blindar activa el blindaje desde la propia web, con confirmación previa: gratis, dos por jornada, 24 horas (48 en ligas Premium) y solo para jugadores con la cláusula activa. También se puede blindar por comandos con `accion shield`.
- **Mercado de mi liga** permite pujar por los jugadores libres y hacer ofertas por los de otros equipos. Las operaciones pasan por una confirmación de importe.
- **Rivales** abre el perfil del mánager en un cuadro central con clasificación, puntos, valor y plantilla. Las cláusulas muestran su precio y protección. Antes de pagar una cláusula, el servidor comprueba el propietario, el importe y el saldo.
- **Asistente** reúne seis acciones por botones. Puedes preparar el once, buscar fichajes en el mercado y las cláusulas, calcular ventas, revisar riesgos y sus recambios, comprobar blindajes y comparar jugadores.
- También se incluyen optimizador y guardado del once, comparador, seguimiento, histórico de valor, simulador de presupuesto, calendario ICS, radar y exportación del plan de jornada.

El asistente usa un motor estadístico local. La proyección base combina 60% media de temporada y 40% últimas cinco jornadas, ajustadas por titularidad. La demo identifica sus ligas, saldo y clasificación como ejemplos. El simulador calcula presupuestos y las operaciones reales pasan por una confirmación. Asistente, Resumen y Radar usan el mercado y la plantilla de la liga activa para las recomendaciones. El seguimiento y los avisos descartados se guardan en este navegador por cuenta y liga. Los avisos se actualizan al consultar la aplicación.

### Fichaje inteligente

- **Mercado → Mercado de mi liga → Fichaje inteligente** compara anuncios vigentes con tu once y saldo. Solo sugiere mejoras claras y muestra el precio de partida y el saldo restante; no envía pujas ni ofertas.

## Asistente por comandos (CLI)

En **Ajustes → «Vincular asistente por comandos»** la web genera un código de vinculación de 5 minutos, con la sesión ya iniciada. Es un código de acceso a tu liga: dáselo solo a tu asistente. Se canjea por un token sellado con `SESSION_SECRET`, con la misma caducidad que la sesión (máximo 7 días), que el CLI guarda en `~/.config/laguia/token.json` con permisos 0600:

```bash
node scripts/laguia.mjs vincular <codigo>
node scripts/laguia.mjs todo            # toda la liga en JSON crudo y completo
node scripts/laguia.mjs todo --rivales  # incluye las plantillas rivales
node scripts/laguia.mjs resumen --json  # resumen con todo en crudo
node scripts/laguia.mjs plantilla       # valor, cláusula y blindajes
node scripts/laguia.mjs mercado         # precios, pujas y tiempos
node scripts/laguia.mjs recompensa      # estado de la recompensa diaria
node scripts/laguia.mjs ofertas         # ofertas recibidas con importe e ID
node scripts/laguia.mjs historial-mercado # historial de operaciones
node scripts/laguia.mjs actividad 1     # actividad de la liga paginada
```

`todo` reúne sesión, ligas, clasificación, plantilla, saldo, once, mercado, actividad, recompensa, jornada, calendario, catálogo de jugadores, equipos, probabilidades de titularidad y variación diaria de valor, sin recortar campos: cláusulas, blindajes, bloqueos y expiraciones van dentro del JSON.

Las acciones que cambian la liga (`reclamar-recompensa` y `accion bid|offer|clause|list-player|raise-clause|shield|unlist-player|accept-offer|reject-offer|cancel-offer|cancel-bid|direct-offer`) y `guardar-once` exigen `--confirmar`; sin él, el CLI no ejecuta nada y explica qué haría. Ver `MUSE.md` para la guía completa del asistente y la regla de no actuar sin el sí expreso del usuario.

## Fuentes y límites de validación

El catálogo, los datos de liga y las operaciones usan la API de LALIGA Fantasy (`fantasy-api.llt-services.com/api`). La titularidad usa el endpoint público de la web original (`laguia-fantasy.vercel.app/api/titularidad`). Las estadísticas ampliadas se consultan en las alineaciones públicas de FútbolFantasy y se vinculan por equipo y nombre. La variación diaria de valor sale de FútbolFantasy y, cuando ese dato falta, del histórico de mercado de LALIGA (`/api/daily-changes`, agrupado en segundo plano para no bloquear la clasificación). Los campos sin coincidencia aparecen con un guion. Se indica fecha/jornada de las fuentes y se excluyen probabilidades de otra jornada al calcular proyecciones.

Las operaciones de mercado, cláusulas y recompensas se probaron con datos de una liga simulada. La vista de plantilla y los perfiles se comprobaron en Chromium de escritorio y móvil.

Herramienta independiente, sin afiliación oficial con LALIGA ni FútbolFantasy. Las APIs no documentadas pueden cambiar. Foto del estadio: Unsplash (photo-1522778119026-d647f0596c20).

Ejecuta `node --test` para verificar los contratos de mercado, cláusulas y estadísticas públicas sin usar una liga real.
