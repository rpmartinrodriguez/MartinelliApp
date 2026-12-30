# Prueba del aviso de licencia

Abrir `/licencia-demo.html` en el deploy de prueba. Es una simulación sin Firebase:
10 segundos, 15 aceptaciones, 20 segundos, acceso proveedor con Ctrl+Enter
o, en celular, tocando el extremo superior derecho del encabezado (GESTIÓN COMERCIAL) e ingresando $$$ en el campo transparente, exclusivo del UID autorizado. En la demo cualquier texto
no vacío sirve para probar la confirmación. No introducir credenciales reales.

## Antes de publicar en producción

- Confirmar el acuerdo de abono, vencimiento mensual el día 4 y modalidad de aviso.
- Configurar las variables privadas de Netlify (solo producción):
  - LICENSE_PRODUCTION_HOST: hostname exacto del sitio de producción.
  - LICENSE_PROVIDER_UID: UID de Authentication de una cuenta Admin exclusiva del proveedor.
  - LICENSE_PROVIDER_PASSWORD: un secreto nuevo y fuerte; no incluirlo en GitHub.
  - FIREBASE_SERVICE_ACCOUNT_JSON: la credencial del proyecto ya usada por las funciones push.
  - LICENSE_ENFORCEMENT_ENABLED: true (activar al final, solo cuando se apruebe).
- Confirmar reglas Firestore: la colección licencia_privada y subcolecciones deben
  quedar denegadas a clientes; el Admin SDK del servidor es quien escribe.
- Opcional: habilitar política TTL para grupo de colecciones avisos, campo deleteAfter.
- Probar en dos dispositivos: cobro, operación cancelada, fallo de red, acceso
  con cuenta no autorizada y pago desde UID autorizado.
- El aviso se desactiva hasta el siguiente día 4 del mes (hora Argentina).
  Cuenta de aceptaciones compartida; cada ticket se consume una sola vez
  y la espera es comprobada en el servidor. Si falla el servicio, no se bloquea
  el trabajo. En funcionamiento normal, Aceptar es la única salida visible y se habilita al finalizar la espera.
- El modo de prueba no modifica datos reales. Antes del merge, retirar la demo si no se desea conservar.
- Los datos operativos y sus reglas permanecen intactos; el aviso no es un mecanismo
  de DRM invulnerable, sino un recordatorio en interfaz.
