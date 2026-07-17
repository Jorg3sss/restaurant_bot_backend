const { PrismaClient } = require('@prisma/client');

// Singleton: una sola instancia de PrismaClient para todo el proyecto.
// Evita crear múltiples pools de conexiones a la BD.
const prismaClient = new PrismaClient();

const prisma = prismaClient.$extends({
  result: {
    reserva: {
      hora: {
        needs: { hora: true },
        compute(reserva) {
          if (!reserva.hora) return null;
          if (reserva.hora instanceof Date) {
            // Convierte de "1970-01-01T21:00:00.000Z" a "21:00:00"
            return reserva.hora.toISOString().split('T')[1].substring(0, 8);
          }
          return reserva.hora;
        }
      }
    }
  }
});

module.exports = prisma;

