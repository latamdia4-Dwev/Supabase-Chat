# Especificación de UI/UX v2: Notas, Navegación y Reproductor (Supabase Chat Pro)

Versión mejorada de `mejoras_ui_notas_navegacion_reproductor.md`. Cada punto tiene ahora **criterios de aceptación** comprobables y cubre los fallos que ya aparecieron en pruebas reales (menú que se perdía al hacer scroll, barra oculta que no detectaba el cursor, espacio vacío a la derecha) y los casos límite: pantallas táctiles, ventanas muy estrechas o muy bajas, teclado, capas que se tapan y estado guardado entre sesiones.

La columna **Estado** indica cómo está en la rama `v2.7.0-supabase-chat-pro`.

---

## 0. Reglas generales (aplican a todo)

| # | Regla | Estado |
|---|-------|--------|
| 0.1 | Nada se tapa: ningún botón, barra o control flotante queda encima de otro. Los controles flotantes (brillo 🌙, novedades ℹ️) tienen un hueco reservado en el header en anchos ≥ 768px y van abajo en anchos menores. | ✅ |
| 0.2 | Sin scroll horizontal en ningún ancho (`overflow-x: clip` en el contenedor, `hidden` en `body`). | ✅ |
| 0.3 | Orden de capas fijo, de abajo arriba: contenido < barras del reproductor (1, o 430 con el panel de música abierto) < header (440) < paneles internos (400–500, empiezan debajo del header vía `--panel-top`) < header auto-oculto (8990) < modo Enfoque de notas (9000) < controles flotantes (9999) < modales y visor de imágenes (≥ 10000). | ✅ |
| 0.4 | Todo lo que aparece con `hover` también aparece con **toque** (pantallas táctiles) y con **teclado** (`Tab` al entrar en la barra, `:focus-within`). | ✅ |
| 0.5 | Si el sistema pide "reducir movimiento" (`prefers-reduced-motion`), las barras aparecen sin animación. | ✅ |
| 0.6 | Las preferencias se guardan en `localStorage` y sobreviven a recargar: ancho del chat (`chatWidthMode`) y barra auto-oculta (`headerAutoHide`). El modo Enfoque **no** se guarda a propósito: se sale al cerrar Notas o volver a la lista. | ✅ |

---

## 1. Notas: espacio completo y modo Enfoque

### 1.1. Ocupar todo el espacio
* El contenedor de la nota abierta usa `flex: 1` y ocupa todo el alto y ancho libre en cualquier modo (Compacto, Cómodo, Amplio, Pantalla completa).
* Los bloques de texto de la nota usan **todo el ancho** disponible (sin el límite de 75 caracteres que dejaba un vacío a la derecha).

**Aceptación:** en Pantalla completa a 1680 px, un párrafo largo llega hasta el borde derecho de la nota (menos el margen interno).

### 1.2. Modo Enfoque (⤢)
* Botón **⤢ Enfoque** en la barra de la nota. Solo existe con una nota abierta.
* Al activarlo la nota ocupa el 100% de la ventana; se ocultan el panel de la lista y las barras superiores (título, Editar, Separador, Adjuntar, Guardar, secciones).
* **Bordes activos de 16 px**: al tocar el borde superior baja la barra; al tocar el izquierdo sale la lista. Se vuelven a ocultar al sacar el cursor.
* Mientras se escribe en el título u otro campo de esas barras, la barra **no se esconde** (`:focus-within`).
* Salir: botón ⤡ (esquina superior derecha), tecla **Esc** (salvo con el visor de imágenes abierto), volver a la lista o cerrar Notas.
* El header principal no aparece encima del modo Enfoque, para que las dos barras no compitan por el mismo borde.

**Aceptación:** con el cursor a 6 px del borde superior la barra baja en menos de 0,3 s; al llevarlo al centro se esconde. Lo mismo con el borde izquierdo y la lista.

---

## 2. Navegación directa entre vistas

* Los iconos del header son un conmutador: 🗨️ Chat general, 📒 Notas, 💬 Privados, 🎮 Juegos, 🎵 Música, ⚙️ Opciones.
* Abrir cualquiera cierra el que estaba abierto (sin pasar por la ✕). 🗨️ cierra todos y deja el chat.
* Excepción: en pantalla ancha, el panel de Música lateral convive con las demás vistas.
* Cerrar Notas guarda la nota si había cambios sin guardar.

**Aceptación:** con Notas abierto, un clic en 💬 abre Privados y Notas queda cerrado; un clic en 🗨️ deja solo el chat.

---

## 3. Ventana estrecha o baja (modo mini)

### 3.1. Menú siempre accesible
* El header con las opciones queda **pegado arriba** (`position: sticky`) aunque la página se desplace porque la ventana es más baja que el mínimo del chat (520 px).
* Las barras del reproductor se pegan **justo debajo** del header (`--header-h`), no encima de él.
* En anchos < 768 px el header puede usar dos filas; los controles de brillo y novedades van abajo para no tapar los iconos.

* **Listas largas de música en ventana baja (≤ 700 px de alto):** la lista no tiene scroll propio, crece y es la página la que se desplaza. Por eso el contenedor del chat también crece con la lista (`height: auto`). Un elemento sticky solo se pega dentro de su padre, y con el alto fijo el menú y el reproductor se iban al bajar por la lista. La barra de filtros del chat (Todos/Imágenes/Videos) no se muestra debajo de la lista.
* Si 📌 está activo, el reproductor queda pegado arriba del todo y el menú aparece al pasar el cursor por el borde superior (ver 3.2).

**Aceptación:**
* a 620 × 480 con el panel de música abierto y la página desplazada, el header queda en `top: 0` y el reproductor justo debajo;
* a 1046 × 485, en Cómodo y en Pantalla completa, con 60 canciones y la lista desplazada hasta el final, el header sigue en `top: 0` y el reproductor en `top: 59`;
* lo mismo con 📌 activo: el reproductor queda en `top: 0` y el menú aparece con el cursor en el borde.

### 3.2. Barra auto-oculta (📌)
* 📌 activa o desactiva el auto-ocultado. La preferencia se guarda.
* Con auto-ocultado, la barra es **fija al borde de la ventana** (no al borde del chat, para que no quede un hueco entre ambos) y aparece cuando:
  * el mouse llega a ≤ 16 px del borde superior de la ventana,
  * se toca esa franja con el dedo,
  * el foco de teclado entra en la barra.
* Se esconde 350 ms después de que el cursor sale de ella, salvo que siga encima o haya un selector abierto. En táctil se esconde al tocar fuera.
* Los paneles (Música, Privados, Juegos, Opciones) empiezan arriba del todo mientras la barra está oculta, y no dejan un hueco.

**Aceptación:** en Cómodo, Pantalla completa y 620 px de ancho, el header pasa de oculto a visible al acercar el cursor al borde y vuelve a ocultarse al alejarlo.

---

## 4. Reproductor: Aleatorio y Repetir

* Apagado: gris `#6b7280`, opacidad 0,6, sin fondo.
* Encendido: fondo del color de acento, icono blanco y un punto debajo.
* Repetir una pista: además, un **1** sobre el icono.
* Tooltip con el estado: `Aleatorio: Activado/Desactivado`, `Repetir: No / Lista / Una pista`.

**Aceptación:** se distingue el estado a simple vista en tema oscuro y claro.

---

## 5. Chat normal

* En Pantalla completa las burbujas pueden ocupar hasta el **85%** del ancho del chat (antes 75 caracteres, que dejaba medio chat vacío).
* En los demás modos se mantiene `min(80%, 75ch)` para que la lectura sea cómoda.
* El botón **Enviar** muestra el texto completo (píldora, no círculo).

---

## 6. Pendiente / fuera de alcance

* Marcar con un resaltado qué vista está activa en el header (Chat, Notas, Privados…).
* Recordar el modo Enfoque entre sesiones (descartado a propósito, ver 0.6).

## 7. Cómo probar

1. Pantalla completa a 1680 × 880: Enviar completo, burbujas anchas, nada tapado arriba a la derecha.
2. Notas → abrir nota → ⤢ Enfoque: bordes superior e izquierdo, Esc, ⤡.
3. Ventana de 620 × 480 con música abierta: desplazar la página, el menú sigue arriba.
4. 📌 activado: acercar y alejar el cursor del borde en Cómodo, Pantalla completa y ventana estrecha. Repetir con `Tab`.
5. Recargar la página: 📌 y el ancho del chat se mantienen.
