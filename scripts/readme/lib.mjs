// Utilidades compartidas para las capturas y los GIF del README.
// - El navegador es el Chrome instalado (channel 'chrome') con la GPU activa,
//   así las escenas 3D se ven como en un equipo real.
// - Las grabaciones usan el screencast de Chrome DevTools (CDP): cuadros PNG
//   con su instante real. Después ffmpeg los reparte a fps fijos y arma el GIF
//   con una paleta propia (palettegen + paletteuse con dithering).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../..');
const requireWeb = createRequire(path.join(ROOT, 'apps/web/package.json'));
const { chromium } = requireWeb('@playwright/test');
export const sharp = requireWeb(path.join(ROOT, 'node_modules/sharp'));

// Sitio a capturar: el servidor local de pnpm dev por defecto. README_BASE
// permite apuntar a producción para las páginas de solo lectura.
export const BASE = process.env.README_BASE ?? 'http://localhost:3000';
export const IMAGES = path.join(ROOT, 'docs/images');
export const GIFS = path.join(ROOT, 'docs/gifs');
// Cuadros y PNG intermedios (no se versionan).
export const WORK = path.join(ROOT, 'scripts/readme/.work');

// Oculta los avisos del servidor de desarrollo de Next.js.
const HIDE_DEV_CSS = 'nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; }';

export const DESKTOP = { width: 1440, height: 900 };
export const PHONE = { width: 390, height: 844 };

// Abre un contexto con el tema, el tamaño y las preferencias pedidas.
// robotIntro en false da por vista la entrada del robot del estilista.
export async function open({ theme = 'dark', viewport = DESKTOP, scale = 2, phone = false, reduced = false, robotIntro = false, locale = 'es-ES' } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    isMobile: phone,
    hasTouch: phone,
    colorScheme: theme,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    locale,
  });
  await context.addInitScript(
    ({ theme, robotIntro, css }) => {
      try {
        localStorage.setItem('airspace-theme', theme);
        if (!robotIntro) localStorage.setItem('airspace-stylist-robot-intro', '1');
        else localStorage.removeItem('airspace-stylist-robot-intro');
      } catch {}
      const add = () => {
        const style = document.createElement('style');
        style.textContent = css;
        document.documentElement.appendChild(style);
      };
      if (document.documentElement) add();
      else document.addEventListener('DOMContentLoaded', add);
    },
    { theme, robotIntro, css: HIDE_DEV_CSS },
  );
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('  pageerror:', error.message));
  return { browser, context, page };
}

// Espera a que la página esté cargada, con las fuentes listas.
export async function ready(page) {
  await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 90_000 });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

// Pide una ruta una vez para que el servidor de desarrollo la compile antes
// de grabar (la primera visita tarda varios segundos).
export async function warm(paths) {
  for (const route of paths) {
    try {
      await fetch(`${BASE}${route}`);
    } catch {}
  }
}

// Oculta el robot del estilista (su contenedor fijo) cuando tapa la escena.
export async function hideRobot(page) {
  await page.addStyleTag({ content: 'div:has(> * > [data-stylist-robot]), div:has(> [data-stylist-robot]) { visibility: hidden !important; }' });
}

// Respuesta simulada del estilista en formato SSE (el mismo de la API),
// como en apps/web/e2e/fixtures.ts: nunca llama a la API ni a Anthropic.
export function sse(events) {
  return events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join('');
}

export async function mockStylist(page, locale = 'es') {
  const text =
    locale === 'es'
      ? ['Para salir de noche te propongo ', 'un clásico con presencia ', 'y una opción más ligera.']
      : ['For a night out I would go with ', 'a bold classic ', 'and a lighter option.'];
  await page.route('**/api/stylist/chat', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204 });
    // Pequeña pausa para que se vea el estado "pensando".
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' },
      body: sse([
        ...text.map((chunk) => ({ type: 'text', text: chunk })),
        {
          type: 'products',
          items: [
            { slug: 'jordan-4-travis-scott', match: 94, reason: locale === 'es' ? 'Gamuza y detalles que llaman la atención.' : 'Suede and details that stand out.' },
            { slug: 'nike-air-max-270', match: 86, reason: locale === 'es' ? 'Cómodas para toda la noche.' : 'Comfortable all night long.' },
          ],
        },
        { type: 'done' },
      ]),
    });
  });
}

// Mueve el mouse en pasos, como una persona (para arrastres y hover).
export async function drag(page, from, to, { steps = 30, pause = 16 } = {}) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    // Suavizado de entrada y salida.
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    await page.waitForTimeout(pause);
  }
  await page.mouse.up();
}

// Graba la página mientras corre fn(). Devuelve la grabación: los cuadros
// (archivo e instante real) y el tramo grabado. Chrome manda los cuadros en
// píxeles CSS (sin el deviceScaleFactor), así que crop usa esas medidas.
export async function record(page, name, fn, { maxWidth = 1600, maxHeight = 1600 } = {}) {
  const dir = path.join(WORK, 'frames', name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = path.join(dir, `f${String(frames.length).padStart(5, '0')}.png`);
    frames.push({ file, at: metadata.timestamp });
    writeFileSync(file, Buffer.from(data, 'base64'));
    try {
      await cdp.send('Page.screencastFrameAck', { sessionId });
    } catch {}
  });
  // PNG sin pérdida: con JPEG el ruido de compresión cambia todos los
  // píxeles de un cuadro al siguiente y el GIF crece varias veces.
  await cdp.send('Page.startScreencast', { format: 'png', maxWidth, maxHeight, everyNthFrame: 1 });
  const started = Date.now() / 1000;
  await fn();
  const ended = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await cdp.detach();
  if (frames.length === 0) throw new Error(`sin cuadros para ${name}`);
  console.log(`  ${name}: ${frames.length} cuadros en ${(ended - started).toFixed(1)} s`);
  return { name, dir, frames, started, ended };
}

// Convierte la grabación en GIF:
// 1. Toma el cuadro vigente en cada instante (fps fijos, desde from y por
//    duration segundos; Chrome solo manda cuadro cuando algo cambia).
// 2. Recorta (crop, en píxeles del cuadro fuente) y escala a width.
// 3. Congela los píxeles que cambian menos de hold niveles: el halo 3D y la
//    respiración del robot mueven uno o dos niveles en toda la pantalla y,
//    sin esto, el GIF no puede reutilizar nada del cuadro anterior.
// 4. ffmpeg arma una paleta común y la aplica con dithering ordenado (bayer),
//    que da el mismo resultado para el mismo píxel en cada cuadro.
export async function toGif(rec, out, { width = 800, fps = 14, crop, from = 0, duration, colors = 256, hold = 10, dither = 'bayer:bayer_scale=4' } = {}) {
  const tmp = path.join(WORK, 'gif', rec.name);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  // El primer cuadro puede ser de otro tamaño (antes de la primera pintura).
  const sizes = await Promise.all(rec.frames.map((frame) => sharp(frame.file).metadata()));
  const last = sizes.at(-1);
  const frames = rec.frames.filter((_, index) => sizes[index].width === last.width && sizes[index].height === last.height);
  const t0 = Math.min(frames[0].at, rec.started) + from;
  const t1 = duration ? t0 + duration : rec.ended;
  const count = Math.floor((t1 - t0) * fps);
  let previous = null;
  let cursor = 0;
  for (let k = 0; k < count; k++) {
    const at = t0 + k / fps;
    while (cursor + 1 < frames.length && frames[cursor + 1].at <= at) cursor++;
    let image = sharp(frames[cursor].file).removeAlpha();
    if (crop) image = image.extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h });
    const { data, info } = await image.resize({ width, kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
    if (previous) {
      // Por píxel: si ningún canal cambió más que hold, queda el anterior.
      for (let i = 0; i < data.length; i += 3) {
        if (Math.abs(data[i] - previous[i]) < hold && Math.abs(data[i + 1] - previous[i + 1]) < hold && Math.abs(data[i + 2] - previous[i + 2]) < hold) {
          data[i] = previous[i];
          data[i + 1] = previous[i + 1];
          data[i + 2] = previous[i + 2];
        }
      }
    }
    previous = data;
    await sharp(data, { raw: info }).png({ compressionLevel: 1 }).toFile(path.join(tmp, `g${String(k).padStart(5, '0')}.png`));
  }
  mkdirSync(path.dirname(out), { recursive: true });
  const graph = `split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=full[p];[b][p]paletteuse=dither=${dither}:diff_mode=rectangle`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(tmp, 'g%05d.png'), '-filter_complex', graph, '-loop', '0', out], { stdio: 'inherit' });
  // Los cuadros PNG pesan cientos de MB por escena: se borran al terminar.
  rmSync(tmp, { recursive: true, force: true });
  rmSync(rec.dir, { recursive: true, force: true });
  const size = statSync(out).size;
  console.log(`  ${path.basename(out)}: ${count} cuadros, ${(size / 1024 / 1024).toFixed(2)} MB`);
}

// Guarda una captura de pantalla como WebP con el ancho pedido.
export async function toWebp(png, out, { width = 1600, quality = 82 } = {}) {
  mkdirSync(path.dirname(out), { recursive: true });
  await sharp(png).resize({ width }).webp({ quality, effort: 6 }).toFile(out);
}
