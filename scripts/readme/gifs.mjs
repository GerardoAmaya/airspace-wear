// GIF animados del README (docs/gifs/). Uso:
//   node scripts/readme/gifs.mjs                 todas las escenas
//   node scripts/readme/gifs.mjs home-hero hangar-walk
// Necesita pnpm dev corriendo (web en :3000, API en :4000). El estilista se
// simula en el navegador (como en apps/web/e2e/fixtures.ts): nunca llama a
// la API real ni a Anthropic.
import path from 'node:path';
import { BASE, GIFS, PHONE, drag, hideRobot, mockStylist, open, ready, record, toGif, warm } from './lib.mjs';

// Escribe en un campo letra por letra (se ve en el GIF).
async function type(page, locator, text) {
  await locator.click();
  for (const char of text) {
    await page.keyboard.type(char);
    await page.waitForTimeout(35);
  }
}

const out = (name) => path.join(GIFS, `${name}.gif`);

// Espera la carga de la página y un tiempo fijo para el visor 3D.
async function settle(page, ms) {
  await ready(page);
  await page.waitForTimeout(ms);
}

const scenes = {
  // Home: entrada del Jordan 4 con el humo, tema oscuro.
  async 'home-hero'() {
    await warm(['/es']);
    const { browser, page } = await open({ theme: 'dark' });
    const rec = await record(page, 'home-hero', async () => {
      await page.goto(`${BASE}/es`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(9500);
    });
    await browser.close();
    await toGif(rec, out('home-hero'), { width: 800, fps: 14, from: 0.6, duration: 8 });
  },

  // Ficha 3D: la plataforma giratoria gira para mostrar cada detalle.
  async 'product-turntable'() {
    await warm(['/es/products/air-jordan-1']);
    const { browser, page } = await open({ theme: 'dark', viewport: { width: 1440, height: 1000 } });
    await page.goto(`${BASE}/es/products/air-jordan-1`, { waitUntil: 'domcontentloaded' });
    await settle(page, 5000);
    await hideRobot(page);
    await page.evaluate(() => window.scrollTo({ top: 96, behavior: 'instant' }));
    await page.waitForTimeout(800);
    const tour = page.getByRole('region', { name: 'Detalles en 3D' });
    const items = tour.getByRole('listitem').getByRole('button');
    const rec = await record(page, 'product-turntable', async () => {
      await page.waitForTimeout(1500);
      for (const index of [0, 1, 2]) {
        await items.nth(index).click();
        await page.waitForTimeout(2600);
      }
      await tour.getByRole('button', { name: 'Vista general' }).click();
      await page.waitForTimeout(2200);
    });
    await browser.close();
    await toGif(rec, out('product-turntable'), { width: 800, fps: 14 });
  },

  // Hangar 360°: caminar, girar con arrastre y ponerle otro par.
  async 'hangar-walk'() {
    await warm(['/es/hangar']);
    const { browser, page } = await open({ theme: 'dark' });
    await page.goto(`${BASE}/es/hangar`, { waitUntil: 'domcontentloaded' });
    await ready(page);
    const stage = page.locator('[role=slider][data-ready="true"]');
    await stage.waitFor({ timeout: 60_000 });
    await hideRobot(page);
    await page.waitForTimeout(1500);
    const clips = page.getByRole('group', { name: 'Animación' });
    const box = await stage.boundingBox();
    const mid = { x: box.x + box.width / 2, y: box.y + box.height * 0.45 };
    const rec = await record(page, 'hangar-walk', async () => {
      await page.waitForTimeout(1000);
      await clips.getByRole('button', { name: 'Caminar' }).click();
      await page.waitForTimeout(2600);
      await drag(page, { x: mid.x - 160, y: mid.y }, { x: mid.x + 200, y: mid.y }, { steps: 40 });
      await page.waitForTimeout(1800);
      await page.locator('li[data-key="jordan-4-travis-scott"] button').click();
      await page.waitForTimeout(2600);
      await page.getByRole('group', { name: 'Encuadre' }).getByRole('button', { name: 'Zapatos' }).click();
      await page.waitForTimeout(3000);
    });
    await browser.close();
    await toGif(rec, out('hangar-walk'), { width: 800, fps: 12 });
  },

  // Estilista IA: el robot entra, abre el chat y recomienda dos productos.
  // La respuesta es simulada (mockStylist), igual que en las pruebas E2E.
  async 'stylist-robot'() {
    await warm(['/es/catalog']);
    const { browser, page } = await open({ theme: 'dark', robotIntro: true });
    await mockStylist(page, 'es');
    const rec = await record(page, 'stylist-robot', async () => {
      await page.goto(`${BASE}/es/catalog`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      await page.waitForTimeout(5500);
      await page.getByRole('button', { name: 'Abrir el estilista IA', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Estilista IA' });
      await dialog.waitFor();
      await page.waitForTimeout(900);
      const input = dialog.getByRole('textbox', { name: 'Escribe tu mensaje para el estilista' });
      await type(page, input, 'Algo para salir de noche');
      await page.waitForTimeout(300);
      await input.press('Enter');
      await dialog.getByRole('list', { name: /./ }).getByRole('listitem').first().waitFor({ timeout: 15_000 });
      await page.waitForTimeout(3500);
    });
    await browser.close();
    // Esquina derecha de la ventana (el screencast llega en píxeles CSS).
    await toGif(rec, out('stylist-robot'), { width: 680, fps: 14, crop: { x: 760, y: 180, w: 680, h: 720 } });
  },

  // Cambio de tema: el círculo de View Transitions sale del interruptor.
  async 'theme-switch'() {
    await warm(['/es']);
    const { browser, page } = await open({ theme: 'dark' });
    await page.goto(`${BASE}/es`, { waitUntil: 'domcontentloaded' });
    await ready(page);
    // Termina la entrada del hero antes de grabar.
    await page.waitForTimeout(9000);
    const rec = await record(page, 'theme-switch', async () => {
      await page.waitForTimeout(900);
      await page.getByRole('button', { name: 'Noche, cambiar a modo claro' }).click();
      await page.waitForTimeout(2400);
      await page.getByRole('button', { name: 'Día, cambiar a modo oscuro' }).click();
      await page.waitForTimeout(1800);
    });
    await browser.close();
    await toGif(rec, out('theme-switch'), { width: 800, fps: 15 });
  },

  // Recorrido en el teléfono: home (hero y adelanto del Hangar), ficha 3D y
  // Hangar 360°.
  async 'mobile-tour'() {
    const product = '/es/products/jordan-4-university-blue';
    await warm(['/es', product, '/es/hangar']);
    const { browser, page } = await open({ theme: 'dark', viewport: PHONE, phone: true });
    const rec = await record(page, 'mobile-tour', async () => {
      await page.goto(`${BASE}/es`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      await page.waitForTimeout(6500);
      // Salto suave al adelanto del Hangar (el ancla #hangar de la home).
      await page.evaluate(() => document.getElementById('hangar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      await page.waitForTimeout(4000);
      await page.goto(`${BASE}${product}`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      await page.waitForTimeout(3000);
      const canvas = page.locator('canvas').first();
      const box = await canvas.boundingBox();
      if (box) {
        const y = box.y + box.height * 0.55;
        await drag(page, { x: box.x + box.width * 0.2, y }, { x: box.x + box.width * 0.85, y }, { steps: 30 });
      }
      await page.waitForTimeout(2200);
      await page.goto(`${BASE}/es/hangar`, { waitUntil: 'domcontentloaded' });
      await page.locator('[role=slider][data-ready="true"]').waitFor({ timeout: 60_000 });
      await page.waitForTimeout(1500);
      await page.getByRole('group', { name: 'Animación' }).getByRole('button', { name: 'Caminar' }).click();
      await page.waitForTimeout(3500);
    });
    await browser.close();
    await toGif(rec, out('mobile-tour'), { width: 360, fps: 12 });
  },
};

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(scenes);
for (const name of names) {
  if (!scenes[name]) {
    console.log(`escena desconocida: ${name}`);
    continue;
  }
  console.log(`grabando ${name}`);
  try {
    await scenes[name]();
  } catch (error) {
    console.log(`  falló ${name}: ${error.message}`);
  }
}
