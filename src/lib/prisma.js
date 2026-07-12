const { PrismaClient } = require('@prisma/client');

// Singleton: una sola instancia de PrismaClient para todo el proyecto.
// Evita crear múltiples pools de conexiones a la BD.
const prisma = new PrismaClient();

module.exports = prisma;
