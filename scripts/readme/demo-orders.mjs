// Usuario y pedidos de demostración para las capturas de "Mis pedidos".
// Solo datos inventados en la base local: nunca una cuenta real de Google.
// La sesión se crea igual que en apps/web/e2e/auth.ts: fila en "session" y
// la cookie que Better Auth habría puesto (token firmado con
// BETTER_AUTH_SECRET, que se lee del .env en tiempo de ejecución y nunca se
// imprime).
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const rootEnv = path.join(ROOT, '.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const { Pool } = createRequire(path.join(ROOT, 'apps/web/package.json'))('pg');
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://airspace:airspace@127.0.0.1:5434/airspace';

const USER_ID = 'readme-demo-user';
export const DEMO_ORDER_ID = '7e3f1a52-0b6c-4d2e-9a41-5c8b2f0d9e11';

// Crea el usuario de demostración con dos pedidos y devuelve la cookie.
export async function seedDemo() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('Falta BETTER_AUTH_SECRET en .env: sin él no hay sesiones locales.');
  const pool = new Pool({ connectionString: DATABASE_URL, max: 1 });
  const token = randomBytes(24).toString('base64url').replace(/[-_]/g, 'x').slice(0, 32);
  try {
    await pool.query('DELETE FROM "user" WHERE id = $1', [USER_ID]);
    await pool.query('INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, $2, $3, true)', [USER_ID, 'Ada Demo', 'ada.demo@example.com']);
    await pool.query('INSERT INTO "session" (id, token, "expiresAt", "userId") VALUES ($1, $2, now() + interval \'1 hour\', $3)', [`${USER_ID}-session`, token, USER_ID]);
    // Pedido reciente (pagado hace 12 minutos: va por el tercer paso del
    // seguimiento simulado) y uno de hace dos días (entregado).
    const orders = [
      { id: DEMO_ORDER_ID, minutes: 12, cents: 61000, tracking: 'ASW482019573311' },
      { id: '2c9d4e71-8f3a-4b5c-a6d7-e8f9a0b1c2d3', minutes: 2 * 24 * 60, cents: 15000, tracking: 'ASW173920084455' },
    ];
    for (const order of orders) {
      await pool.query(
        `INSERT INTO "Order" (id, "userId", status, "subtotalCents", "totalCents", locale, "paidAt", "trackingNumber", "createdAt")
         VALUES ($1, $2, 'paid', $3, $3, 'en', now() - make_interval(mins => $4), $5, now() - make_interval(mins => $4 + 1))`,
        [order.id, USER_ID, order.cents, order.minutes, order.tracking],
      );
    }
    // Artículos: copia de nombre, precio y póster del catálogo sembrado.
    const items = [
      [DEMO_ORDER_ID, 'jordan-4-travis-scott', 'Jordan', 'Jordan 4 Retro Travis Scott', '42', 45000, 0],
      [DEMO_ORDER_ID, 'nike-air-max-270', 'Nike', 'Nike Air Max 270', '43', 16000, 1],
      [orders[1].id, 'adidas-teamgeist-2006', 'Adidas', 'Adidas Teamgeist', '5', 15000, 0],
    ];
    for (const [orderId, slug, brand, name, size, cents, sort] of items) {
      await pool.query(
        `INSERT INTO "OrderItem" ("orderId", "productId", slug, brand, "nameEs", "nameEn", size, "unitPriceCents", quantity, "imageDarkUrl", "imageLightUrl", "sortOrder")
         SELECT $1, p.id, p.slug, $3, $4, $4, $5, $6, 1, m."posterDarkUrl", m."posterLightUrl", $7
         FROM "Product" p LEFT JOIN "Model3D" m ON m.id = p."modelId" WHERE p.slug = $2`,
        [orderId, slug, brand, name, size, cents, sort],
      );
    }
  } finally {
    await pool.end();
  }
  const signature = createHmac('sha256', secret).update(token).digest('base64');
  return encodeURIComponent(`${token}.${signature}`);
}

// Borra el usuario de demostración (sesión y pedidos caen en cascada).
export async function cleanupDemo() {
  const pool = new Pool({ connectionString: DATABASE_URL, max: 1 });
  try {
    await pool.query('DELETE FROM "user" WHERE id = $1', [USER_ID]);
  } finally {
    await pool.end();
  }
}
