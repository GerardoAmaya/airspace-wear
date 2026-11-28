// Capturas fijas del README (docs/images/, WebP). Uso:
//   node scripts/readme/shots.mjs                todas
//   node scripts/readme/shots.mjs hangar orders
// Necesita pnpm dev corriendo (web en :3000, API en :4000) y la base local.
// Los pedidos usan un usuario inventado (demo-orders.mjs) que se borra al
// terminar; el estilista responde con una respuesta simulada.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { BASE, IMAGES, PHONE, WORK, hideRobot, mockStylist, open, ready, sharp, toWebp, warm } from './lib.mjs';
import { DEMO_ORDER_ID, cleanupDemo, seedDemo } from './demo-orders.mjs';

const PNG = path.join(WORK, 'shots');
mkdirSync(PNG, { recursive: true });
const png = (name) => path.join(PNG, `${name}.png`);
const webp = (name) => path.join(IMAGES, `${name}.webp`);

// Espera a que el avatar del Hangar quede casi de frente (lectura "ROT").
async function waitFront(page) {
  for (let i = 0; i < 300; i++) {
    const value = Number(await page.locator('[role=slider]').getAttribute('aria-valuenow'));
    const deg = ((value % 360) + 360) % 360;
    if (deg >= 10 && deg <= 30) return;
    await page.waitForTimeout(100);
  }
}

// Ficha 3D con un detalle abierto (para la mezcla de temas).
async function productShot(theme) {
  const { browser, page } = await open({ theme });
  await page.goto(`${BASE}/en/products/air-jordan-1`, { waitUntil: 'domcontentloaded' });
  await ready(page);
  await page.waitForTimeout(4500);
  await hideRobot(page);
  await page.getByRole('region', { name: '3D details' }).getByRole('listitem').getByRole('button').first().click();
  await page.waitForTimeout(3500);
  await page.screenshot({ path: png(`product-${theme}`) });
  await browser.close();
}

// Tres teléfonos lado a lado sobre la superficie de la marca.
async function phones(names, out) {
  const pw = 420;
  const ph = Math.round((pw * PHONE.height) / PHONE.width);
  const gap = 48;
  const radius = 40;
  const mask = Buffer.from(`<svg width="${pw}" height="${ph}"><rect width="${pw}" height="${ph}" rx="${radius}" ry="${radius}"/></svg>`);
  const layers = [];
  for (const [index, name] of names.entries()) {
    const input = await sharp(png(name)).resize({ width: pw }).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    layers.push({ input, left: gap + index * (pw + gap), top: gap });
  }
  const width = pw * names.length + gap * (names.length + 1);
  // Superficie oscura de la marca (#1C1C21).
  await sharp({ create: { width, height: ph + gap * 2, channels: 3, background: { r: 28, g: 28, b: 33 } } })
    .composite(layers)
    .webp({ quality: 80, effort: 6 })
    .toFile(out);
}

const shots = {
  async hero() {
    const { browser, page } = await open({ theme: 'dark' });
    await page.goto(`${BASE}/en`, { waitUntil: 'domcontentloaded' });
    await ready(page);
    await page.waitForTimeout(11_000);
    await hideRobot(page);
    await page.screenshot({ path: png('hero') });
    await browser.close();
    await toWebp(png('hero'), webp('hero'));
  },

  // La misma ficha en oscuro y en claro, con un corte diagonal.
  async product() {
    await productShot('dark');
    await productShot('light');
    const W = 1600;
    const H = 1000;
    const dark = await sharp(png('product-dark')).resize({ width: W }).toBuffer();
    const cut = Buffer.from(`<svg width="${W}" height="${H}"><polygon points="980,0 ${W},0 ${W},${H} 620,${H}"/></svg>`);
    const light = await sharp(png('product-light')).resize({ width: W }).composite([{ input: cut, blend: 'dest-in' }]).png().toBuffer();
    // Línea del corte en el lima de la marca (#C6FF3D).
    const edge = Buffer.from(`<svg width="${W}" height="${H}"><line x1="980" y1="0" x2="620" y2="${H}" stroke="rgb(198,255,61)" stroke-width="3"/></svg>`);
    await sharp(dark).composite([{ input: light }, { input: edge }]).webp({ quality: 80, effort: 6 }).toFile(webp('product-3d-themes'));
  },

  async hangar() {
    const { browser, page } = await open({ theme: 'dark' });
    await page.goto(`${BASE}/en/hangar`, { waitUntil: 'domcontentloaded' });
    await ready(page);
    await page.locator('[role=slider][data-ready="true"]').waitFor({ timeout: 60_000 });
    await hideRobot(page);
    await page.waitForTimeout(2500);
    await waitFront(page);
    await page.screenshot({ path: png('hangar') });
    await browser.close();
    await toWebp(png('hangar'), webp('hangar-360'));
  },

  async stylist() {
    const { browser, page } = await open({ theme: 'dark' });
    await mockStylist(page, 'en');
    await page.goto(`${BASE}/en/catalog`, { waitUntil: 'domcontentloaded' });
    await ready(page);
    await page.waitForTimeout(3000);
    await page.getByRole('button', { name: 'Open the AI stylist', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'AI stylist' });
    await dialog.waitFor();
    const input = dialog.getByRole('textbox').first();
    await input.fill('Something for a night out');
    await input.press('Enter');
    await dialog.getByRole('listitem').first().waitFor({ timeout: 15_000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: png('stylist') });
    await browser.close();
    await toWebp(png('stylist'), webp('ai-stylist'));
  },

  async catalog() {
    const { browser, page } = await open({ theme: 'light' });
    await page.goto(`${BASE}/en/catalog`, { waitUntil: 'domcontentloaded' });
    await ready(page);
    await page.waitForTimeout(5000);
    await hideRobot(page);
    await page.screenshot({ path: png('catalog') });
    await browser.close();
    await toWebp(png('catalog'), webp('catalog-light'));
  },

  async balls() {
    const { browser, page } = await open({ theme: 'dark' });
    await page.goto(`${BASE}/en#balones`, { waitUntil: 'domcontentloaded' });
    await ready(page);
    await page.evaluate(() => document.getElementById('balones')?.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(8000);
    await hideRobot(page);
    await page.screenshot({ path: png('balls') });
    await browser.close();
    await toWebp(png('balls'), webp('balls'));
  },

  async mobile() {
    const shot = async (name, route, theme, wait) => {
      const { browser, page } = await open({ theme, viewport: PHONE, phone: true, scale: 3 });
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      await wait(page);
      await hideRobot(page);
      await page.screenshot({ path: png(name) });
      await browser.close();
    };
    await shot('m-home', '/en', 'dark', (page) => page.waitForTimeout(11_000));
    await shot('m-product', '/en/products/adidas-gazelle', 'light', (page) => page.waitForTimeout(7000));
    await shot('m-hangar', '/en/hangar', 'dark', async (page) => {
      await page.locator('[role=slider][data-ready="true"]').waitFor({ timeout: 60_000 });
      await page.waitForTimeout(2000);
      await waitFront(page);
    });
    await phones(['m-home', 'm-product', 'm-hangar'], webp('mobile'));
  },

  // Carrito con la tarjeta de prueba de Stripe y un pedido con su
  // seguimiento, con el usuario inventado.
  async orders() {
    const cookie = await seedDemo();
    try {
      const { browser, context, page } = await open({ theme: 'dark' });
      await context.addCookies([{ name: 'better-auth.session_token', value: cookie, domain: new URL(BASE).hostname, path: '/', httpOnly: true, sameSite: 'Lax' }]);
      await context.addInitScript(() => {
        const items = [
          { id: 'jordan-4-travis-scott:42', slug: 'jordan-4-travis-scott', size: '42', quantity: 1 },
          { id: 'adidas-trionda-2026:5', slug: 'adidas-trionda-2026', size: '5', quantity: 1 },
        ];
        try {
          localStorage.setItem('airspace-cart', JSON.stringify({ state: { items }, version: 1 }));
        } catch {}
      });
      await page.goto(`${BASE}/en/catalog?cart=open`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      await page.waitForTimeout(3500);
      await page.screenshot({ path: png('cart') });
      await page.goto(`${BASE}/en/orders/${DEMO_ORDER_ID}`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      await page.waitForTimeout(3000);
      await hideRobot(page);
      await page.screenshot({ path: png('order') });
      await browser.close();
    } finally {
      await cleanupDemo();
    }
    await toWebp(png('cart'), webp('cart-test-card'));
    await toWebp(png('order'), webp('order-tracking'));
  },
};

await warm(['/en', '/en/catalog', '/en/hangar', '/en/products/air-jordan-1']);
const wanted = process.argv.slice(2);
for (const name of wanted.length ? wanted : Object.keys(shots)) {
  if (!shots[name]) {
    console.log(`captura desconocida: ${name}`);
    continue;
  }
  console.log(`capturando ${name}`);
  try {
    await shots[name]();
  } catch (error) {
    console.log(`  falló ${name}: ${error.message}`);
  }
}
