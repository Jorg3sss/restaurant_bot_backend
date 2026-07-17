const prisma = require('../lib/prisma');

class ReservasService {
  /**
   * Crea una nueva reservación.
   * Valida disponibilidad de mesas si se proporciona mesa_id.
   */
  async crearReserva(data) {
    const { restaurante_id, cliente_id, fecha, hora, num_personas, notas, mesa_id, conversacion_id } = data;

    // Validación de fecha (no permitir fechas pasadas)
    const convertToCST = (date) => {
      const localOffset = date.getTimezoneOffset();
      const cstOffset = 360;
      return new Date(date.getTime() + (localOffset - cstOffset) * 60000);
    };
    const currentDate = new Date();
    const ahora = convertToCST(currentDate);
    const dia = ahora.getDate();          // Día del mes (1-31)
    const mes = ahora.getMonth() + 1;     // Mes (0-11, por eso sumamos 1)
    const año = ahora.getFullYear(); 
    const fechaActualStr = String(dia) +'-' + String(mes) +'-'+ String(año);

    const fechaReserva = convertToCST(new Date(fecha + 'T' + hora));
    if (fechaReserva < ahora) {
      throw new Error('La fecha de reserva no puede ser en el pasado.');
    }

    return prisma.$transaction(async (tx) => {
      // 1. Si se provee mesa_id, validar que exista, esté activa y tenga capacidad
      if (mesa_id) {
        const mesa = await tx.mesa.findUnique({
          where: { id: mesa_id }
        });

        if (!mesa) throw new Error('Mesa no encontrada.');
        if (!mesa.activo) throw new Error('La mesa especificada no está activa.');
        if (mesa.capacidad < num_personas) throw new Error(`La mesa no tiene capacidad suficiente. Capacidad: ${mesa.capacidad}, Personas: ${num_personas}`);

        // Verificar solapamiento (asumimos 2 horas por reserva como regla general)
        const fechaInicioStr = fechaReserva.toISOString().split('T')[0];
        
        // Esta es una validación simple. Una validación real requeriría cálculos complejos de solapamiento de horas
        const reservasMismaMesaYDia = await tx.reserva.findMany({
          where: {
            restaurante_id,
            mesa_id,
            fecha: fechaInicioStr, // Suponiendo formato string YYYY-MM-DD
            estado: { in: ['pendiente', 'confirmada'] }
          }
        });

        // Validar que no haya una reserva 2 horas antes o después
        for (const res of reservasMismaMesaYDia) {
          const fechaStr = res.fecha instanceof Date ? res.fecha.toISOString().split('T')[0] : res.fecha.split('T')[0];
          const horaStr = typeof res.hora === 'string' ? res.hora : res.hora.toISOString().split('T')[1].substring(0, 8);
          const horaExistente = new Date(`${fechaStr}T${horaStr}`);
          const diffMinutos = Math.abs((fechaReserva - horaExistente) / 60000);
          if (diffMinutos < 120) {
            throw new Error(`La mesa ${mesa.numero} ya está reservada o tiene un conflicto de horario (margen de 2 horas).`);
          }
        }
      }

      // 2. Crear la reserva
      // Convertir fechas a objetos Date requeridos por Prisma
      const fechaParseada = new Date(fecha);
      const horaParseada = new Date(`1970-01-01T${hora}Z`);

      const nuevaReserva = await tx.reserva.create({
        data: {
          restaurante_id,
          cliente_id,
          fecha: fechaParseada,
          hora: horaParseada,
          num_personas,
          notas,
          mesa_id,
          conversacion_id,
          estado: 'pendiente'
        },
        include: {
          cliente: {
            select: {
              id: true,
              nombre: true,
              telefono: true
            }
          },
          mesa: {
            select: {
              id: true,
              numero: true,
              capacidad: true,
              ubicacion: true
            }
          }
        }
      });

      return nuevaReserva;
    });
  }



  /**
   * Listar reservas con filtros.
   */
  async listarReservas(filtros) {
    const { restaurante_id, fecha, estado, cliente_id, limit = 50, offset = 0 } = filtros;
    
    const where = {};
    if (restaurante_id) where.restaurante_id = restaurante_id;
    if (fecha) {
      where.fecha = fecha instanceof Date ? fecha : new Date(fecha);
    }
    if (estado) where.estado = estado;
    if (cliente_id) where.cliente_id = cliente_id;

    const [total, reservas] = await Promise.all([
      prisma.reserva.count({ where }),
      prisma.reserva.findMany({
        where,
        take: Number(limit),
        skip: Number(offset),
        orderBy: [
          { fecha: 'asc' },
          { hora: 'asc' }
        ],
        include: {
          cliente: {
            select: {
              id: true,
              nombre: true,
              apellidos: true,
              telefono: true
            }
          },
          mesa: {
            select: {
              id: true,
              numero: true,
              ubicacion: true
            }
          }
        }
      })
    ]);

    return { total, reservas };
  }

  /**
   * Actualiza una reserva existente.
   * Regla de negocio: Solo se puede actualizar si faltan al menos 5 horas para la reserva.
   * Esto previene que se modifiquen reservas que ya pasaron o que están muy próximas.
   */
  async actualizarReserva(id, data) {
    const reserva = await prisma.reserva.findUnique({
      where: { id }
    });

    if (!reserva) {
      throw new Error('Reserva no encontrada');
    }

    // Extraemos solo los campos permitidos para actualizar
    const { fecha, hora, num_personas, notas, mesa_id, estado } = data;

    // Solo aplicar la regla de 5 horas si se intentan cambiar datos sensibles
    const modificaDatosSensibles = fecha || hora || num_personas || mesa_id;

    if (modificaDatosSensibles) {
      // Calcular horas restantes para la reserva
      const fechaDateStr = reserva.fecha instanceof Date ? reserva.fecha.toISOString().split('T')[0] : reserva.fecha.split('T')[0];
      const horaTimeStr = typeof reserva.hora === 'string' ? reserva.hora : reserva.hora.toISOString().split('T')[1].substring(0, 8);
      
      const convertToCST = (date) => {
        const localOffset = date.getTimezoneOffset();
        const cstOffset = 360;
        return new Date(date.getTime() + (localOffset - cstOffset) * 60000);
      };
      const currentDate = new Date();
      const ahora = convertToCST(currentDate);
      const dia = ahora.getDate();          // Día del mes (1-31)
      const mes = ahora.getMonth() + 1;     // Mes (0-11, por eso sumamos 1)
      const año = ahora.getFullYear(); 
      const fechaActualStr = String(dia) +'-' + String(mes) +'-'+ String(año);

      const fechaReserva = convertToCST(new Date(`${fechaDateStr}T${horaTimeStr}`));
      
      // Diferencia en horas
      const diffHoras = (fechaReserva - ahora) / (1000 * 60 * 60);

      if (diffHoras < 5) {
        throw new Error('No se puede modificar fecha/hora/mesa/personas de la reserva con menos de 5 horas de anticipación.');
      }
    }
    const updateData = {};
    if (fecha) updateData.fecha = new Date(fecha);
    if (hora) updateData.hora = new Date(`1970-01-01T${hora}Z`); // Depende de cómo venga de n8n
    if (num_personas) updateData.num_personas = num_personas;
    if (notas !== undefined) updateData.notas = notas;
    if (mesa_id) updateData.mesa_id = mesa_id;
    if (estado) {
      const estadosValidos = ['pendiente', 'confirmada', 'cancelada', 'completada'];
      if (!estadosValidos.includes(estado)) {
        throw new Error(`Estado inválido. Estados permitidos: ${estadosValidos.join(', ')}`);
      }
      updateData.estado = estado;
    }
    
    updateData.updated_at = new Date();

    return await prisma.reserva.update({
      where: { id },
      data: updateData
    });
  }

  /**
   * Busca la última reserva de un cliente basado en su teléfono.
   * Retorna información estructurada para que la IA responda fácilmente.
   */
  async buscarUltimaReservaPorTelefono(restauranteId, telefono) {
    const cliente = await prisma.cliente.findFirst({
      where: { restaurante_id: restauranteId, telefono }
    });

    if (!cliente) {
      return { mensaje: 'El cliente no está registrado ni ha hecho reservas.' };
    }

    const ultimaReserva = await prisma.reserva.findFirst({
      where: {
        restaurante_id: restauranteId,
        cliente_id: cliente.id
      },
      orderBy: [
        { fecha: 'desc' },
        { hora: 'desc' }
      ],
      include: {
        mesa: {
          select: { numero: true, ubicacion: true }
        }
      }
    });

    if (!ultimaReserva) {
      return { mensaje: 'El cliente está registrado pero no ha hecho reservas.' };
    }

    return {
      mensaje: 'Reserva encontrada',
      fecha: ultimaReserva.fecha instanceof Date ? ultimaReserva.fecha.toISOString().split('T')[0] : ultimaReserva.fecha.split('T')[0],
      hora: typeof ultimaReserva.hora === 'string' ? ultimaReserva.hora.substring(0, 5) : ultimaReserva.hora.toISOString().split('T')[1].substring(0, 5),
      estado: ultimaReserva.estado,
      num_personas: ultimaReserva.num_personas,
      reserva_id: ultimaReserva.id,
      mesa: ultimaReserva.mesa ? ultimaReserva.mesa.numero : null
    };
  }
}

module.exports = new ReservasService();
