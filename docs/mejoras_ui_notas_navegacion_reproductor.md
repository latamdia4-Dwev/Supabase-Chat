# Especificación de UI/UX: Notas, Navegación y Reproductor - Supabase Chat Pro

Este documento describe las mejoras de interfaz, navegación entre módulos, modos de lectura enfocada para notas y ajustes visuales en el reproductor de música de **Supabase Chat Pro** (tanto en pantalla completa como en ventana reducida).

---

## 1. Módulo de Notas: Aprovechamiento de Espacio y Modo Lectura/Enfoque

### 1.1. Ocupación del Espacio Sobrante (Modo Normal y Pantalla Completa)
* **Problema actual:** En vista de *Pantalla completa* y otros modos, el contenedor del editor/lector de notas deja márgenes vacíos a los lados o abajo en lugar de aprovechar toda el área disponible.
* **Comportamiento esperado:**
  * El contenedor de la nota abierta debe expandirse dinámicamente (`flex: 1`, `width: 100%`, `height: 100%`) para ocupar todo el espacio sobrante de la ventana en cualquier modo de vista.

### 1.2. Modo Expandido Exclusivo para Notas ("Modo Enfoque / Pantalla Completa de Notas")
* **Objetivo:** Agregar una opción independiente dentro de Notas (un botón de *Expandir / Modo Enfoque*) que permita dedicar el **100% de la pantalla** exclusivamente al contenido de la nota.
* **Comportamiento de ocultamiento automático y barras flotantes (Auto-Hide / Hover):**
  * Al activar esta opción, se ocultan tanto el **panel lateral izquierdo** (lista de notas, carpetas y buscador) como la **barra superior de herramientas y cabecera** (título de la nota, botones `Editar`, `- Agregar separador`, `+ Adjuntar`, `Guardar`, pestañas `Todos/Imágenes/Videos`, etc.).
  * **Despliegue manual o flotante al pasar el cursor (`hover`):**
    * El usuario puede volver a desplegar manualmente los paneles mediante un botón de restaurar, o activar el comportamiento **flotante automático**: al acercar el cursor al borde superior o al borde izquierdo de la pantalla, la barra superior o el panel lateral de notas se deslizan como paneles flotantes (`position: fixed` / `z-index` alto) sobre la nota.
    * Al retirar el cursor fuera de dichas barras flotantes, vuelven a ocultarse automáticamente para devolver el espacio completo a la lectura o edición.

---

## 2. Navegación Directa entre Vistas (Chats, Privados y Notas)

### 2.1. Cambio Instantáneo sin Cerrar Módulos
* **Problema actual:** Actualmente, si el módulo de **Notas** está abierto, el usuario debe cerrarlo manualmente con la `X` para poder abrir el **Chat normal** o los **Chats privados** (y viceversa).
* **Solución técnica:**
  * Convertir los iconos superiores (Notas, Chat normal, Chats privados, Juegos, Música, etc.) en un **conmutador directo de vistas activas** (pestañas/rutas de estado).
  * Al hacer clic en el icono de **Chat normal** o **Chats privados** mientras **Notas** está abierto, la vista debe cambiar directamente al chat seleccionado reemplazando o alternando el contenedor principal sin exigir cerrar previamente la ventana de notas.
  * El mismo comportamiento aplica al pasar de cualquier chat hacia **Notas** o **Radio / Música**.

---

## 3. Interfaz en Ventana Reducida (Modo Mini / Responsive)

### 3.1. Barra de Navegación Accesible en Ventana Estrecha
* **Problema actual:** Al reducir el ancho de la ventana del navegador (como cuando se usa solo el reproductor en una esquina), la cabecera con el título (`Supabase Chat Pro`) y los iconos de navegación (`Notas`, `Ajustes`, `Chat`, `Privados`, `Música`) desaparecen o quedan cortados al hacer scroll hacia abajo.
* **Comportamiento esperado:**
  * Mantener accesible la barra de opciones principales (**Chat**, **Privados**, **Notas**, **Música**, etc.) junto al mini-reproductor incluso en anchos de ventana reducidos.
  * **Auto-ocultamiento en modo compacto:** Al igual que en el modo enfoque de notas, permitir que la barra de navegación superior en ventana reducida pueda ocultarse para dejar visible solo el reproductor/contenido, y reaparecer como barra flotante al pasar el cursor (`hover`) por la parte superior de la ventana.

---

## 4. Mejoras Visuales en los Controles del Reproductor

### 4.1. Estados Activos Claros para Aleatorio (Shuffle) y Repetir (Repeat)
* **Problema actual:** En la barra del reproductor (`mi_alma_es_de_metal`), los botones de **Aleatorio (Shuffle)** y **Repetir pista / lista (Repeat)** tienen muy poco contraste entre su estado apagado y encendido, por lo que no se distingue si están activos.
* **Solución visual:**
  * **Estado Inactivo:** Icono en color gris tenue (`#6b7280` o similar) sin fondo resaltado y con opacidad reducida (`opacity: 0.6`).
  * **Estado Activo (Aleatorio / Repetir Lista):** Fondo sólido o semitransparente en color de acento verde/cian (`#10b981` / `#06b6d4`), icono brillante en blanco o verde neón y un pequeño punto indicador (`•`) debajo del icono.
  * **Estado Repetir Una Pista (`Repeat One`):** Diferenciar visualmente cuando se repite solo la canción actual mostrando un badge o número `1` sobre el icono de repetir junto con el resaltado activo.
  * Añadir `title` / *tooltip* descriptivo al pasar el cursor (`Aleatorio: Activado/Desactivado`, `Repetir: No / Lista / Una pista`).

---

## 5. Resumen de Tareas (Checklist)

- [ ] **Notas (Layout):** Hacer que el área de notas ocupe el 100% del espacio sobrante en *Pantalla completa* y demás modos.
- [ ] **Notas (Modo Enfoque):** Crear opción para expandir notas a pantalla completa ocultando el panel izquierdo y la barra superior, con despliegue flotante (`hover`) al acercar el cursor a los bordes y auto-ocultamiento al retirarlo.
- [ ] **Navegación:** Permitir cambiar con un solo clic entre **Chat normal**, **Chats privados** y **Notas** sin tener que cerrar la vista abierta anteriormente.
- [ ] **Ventana Reducida:** Mostrar las opciones de navegación (Chat, Notas, etc.) junto al reproductor en ventanas estrechas, con opción de auto-ocultar y mostrar al pasar el cursor por encima.
- [ ] **Reproductor:** Rediseñar los estados visuales de los botones **Aleatorio** y **Repetir** (colores de alto contraste, fondo activo, indicador `1` para repetir pista y tooltips).
