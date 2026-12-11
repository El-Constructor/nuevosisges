import { PrismaClient } from '@prisma/client';

// Una sola conexión por proceso (en desarrollo Next recarga los módulos).
const global = globalThis as unknown as { prisma?: PrismaClient };

export const db = global.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') global.prisma = db;
