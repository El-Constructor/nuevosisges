// Las pruebas usan siempre una base aparte, nunca la de desarrollo ni la real.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://sisges:sisges_local@localhost:5432/sisges_test';
