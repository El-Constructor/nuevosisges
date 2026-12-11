import { execSync } from 'node:child_process';

/** Antes de las pruebas, deja la base de pruebas con todas las migraciones aplicadas. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://sisges:sisges_local@localhost:5432/sisges_test';
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'inherit' });
}
