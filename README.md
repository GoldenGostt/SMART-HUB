# SMART HUB

*Your entertainment. One place.*

Centro multimedia para convertir un PC con Windows (conectado por HDMI a la tele) en una Smart TV: pantalla completa, navegación con teclado o ratón, aplicaciones, películas y series, música y ajustes.

## Cómo conseguir la app para Windows (con GitHub)

1. Crea un repositorio en GitHub y sube **todo el contenido** de esta carpeta (incluida la carpeta oculta `.github`). Lo más fácil es con **GitHub Desktop**: *File › Add local repository › Publish repository*.
2. Entra en la pestaña **Actions** del repositorio. Se ejecuta solo «Build SMART HUB (Windows)» (si no, pulsa *Run workflow*).
3. Cuando termine (unos 3-5 minutos), abre la ejecución y descarga **SMART-HUB-Windows** en *Artifacts*. Dentro hay:
   - `SMART-HUB-Setup-1.0.0.exe`: instalador.
   - `SMART-HUB-Portable-1.0.0.exe`: versión sin instalar.

**Descarga permanente en Releases:** crea una etiqueta con `git tag v1.0.0 && git push --tags` (o desde GitHub: *Releases › Draft a new release*, etiqueta `v1.0.0`). El `.exe` aparecerá en la sección **Releases** del repositorio.

> Windows SmartScreen puede avisar de «aplicación no reconocida» porque el instalador no está firmado. Pulsa *Más información › Ejecutar de todas formas*.

## Probarlo en tu PC (sin GitHub)

Con [Node.js](https://nodejs.org) instalado:

```bash
npm install
npm start               # pantalla completa
npm run start:windowed  # en ventana, para probar
npm run dist            # crea los instaladores en la carpeta dist/
```

También puedes abrir `src/index.html` directamente en el navegador (modo web, con menos funciones).

## Controles

| Tecla | Acción |
|---|---|
| ← ↑ ↓ → | Moverse |
| Enter | Abrir |
| Esc | Volver / cerrar |
| Inicio (Home) | Pantalla principal |
| Supr | Quitar el elemento seleccionado (si lo añadiste tú) |
| F11 | Pantalla completa |
| Alt + F4 | Cerrar SMART HUB y volver a Windows |

El ratón también funciona.

### Mando (Xbox, PlayStation 4 y PlayStation 5)

Conéctalo al PC (USB o Bluetooth) y pulsa cualquier botón.

| En SMART HUB | Xbox | PlayStation |
|---|---|---|
| Mover | Cruceta / palanca izq. | Cruceta / palanca izq. |
| Abrir | A | ✕ |
| Volver | B | ○ |
| Quitar elemento | X | □ |
| Pantalla principal | Menú (Start) | Options |
| Cambiar de sección | LB / RB | L1 / R1 |

**Dentro de una aplicación** (Netflix, YouTube…): palanca izq. = cursor, palanca der. = desplazar, A/✕ = clic, B/○ = atrás, X/□ = pausa, Y/△ = pantalla completa, cruceta = flechas, **View + Menú** (PlayStation: **Share/Create + Options**) = volver a SMART HUB.

**Con teclado, dentro de una aplicación:** pulsa **Esc dos veces** para volver a SMART HUB (también vale Alt + Inicio).

## Qué hace y qué no

- Las aplicaciones se abren **dentro de SMART HUB** (se vuelve con **Esc dos veces** o con el mando; Alt + ← / → para atrás y adelante). En Ajustes › Aplicaciones puedes cambiar a «En el navegador». También puedes añadir un **programa instalado** con su ruta (`C:\...\app.exe`).
- **Protección de contenido:** Netflix, Disney+, Prime Video y Spotify pueden no reproducir dentro de la app (Electron no trae el descifrado Widevine). Si pasa, usa «En el navegador».
- **Apariencia (Ajustes):** 12 colores de fondo (cada uno aplica su paleta recomendada), 12 paletas, colores propios, e imágenes de fondo desde tu equipo, arrastrándolas a la ventana o con un enlace; se puede oscurecer y desenfocar la imagen.
- **Logos:** se usa el archivo de `src/assets/logos/` (ver `LEEME.txt`), si no el icono de la web, y si no una letra.
- **Mi lista** (en Películas y series) contiene solo lo que tú añades. No hay catálogos falsos ni reproducción de contenido.
- **Volumen:** envía las teclas de volumen de Windows (no muestra el nivel).
- **Resolución:** abre los ajustes de pantalla de Windows; una app no puede cambiarla por su cuenta.
- **Inicio automático:** solo en la versión instalada.

## Estructura

```
main.js / preload.js     Envoltorio de Electron
src/                     Interfaz (HTML, CSS, JS)
.github/workflows/       Compilación automática del .exe
```
