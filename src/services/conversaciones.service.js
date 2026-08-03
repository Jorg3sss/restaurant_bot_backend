const prisma = require('../lib/prisma');

class ConversacionesService {
  /**
   * Obtiene la conversación activa de un cliente.
   * Si no tiene activa, crea una nueva.
   */
  async getOrCreateActiveConversacion(restauranteId, clienteId) {
    let conversacion = await prisma.conversacion.findFirst({
      where: {
        cliente_id: clienteId,
        restaurante_id: restauranteId,
        estado: 'activa'
      },
      orderBy: { created_at: 'desc' }
    });

    if (conversacion) {
      const horasInactividad = (new Date() - new Date(conversacion.updated_at)) / (1000 * 60 * 60);
      if (horasInactividad >= 24) {
        await this.cerrarConversacion(conversacion.id);
        conversacion = null;
      }
    }

    if (!conversacion) {
      conversacion = await prisma.conversacion.create({
        data: {
          restaurante_id: restauranteId,
          cliente_id: clienteId,
          estado: 'activa',
          canal: 'WhatsApp'
        }
      });
    }

    return conversacion;
  }

  /**
   * Obtiene todas las conversaciones de un cliente, incluyendo todos sus mensajes.
   * Útil para auditoría o historial completo.
   */
  async getAllConversaciones(restauranteId, clienteId) {
    return await prisma.conversacion.findMany({
      where: {
        cliente_id: clienteId,
        restaurante_id: restauranteId
      },
      include: {
        mensaje: {
          orderBy: { created_at: 'asc' }
        }
      },
      orderBy: { created_at: 'desc' }
    });
  }

  /**
   * Agrega un nuevo mensaje. Si hay conversación activa lo mete ahí, 
   * si no, crea una nueva conversación automáticamente.
   */
  async agregarMensaje(restauranteId, clienteId, remitente, resumen, metadata = {}) {
    const conversacion = await this.getOrCreateActiveConversacion(restauranteId, clienteId);

    const resumenTruncado = resumen && resumen.length > 500 ? resumen.substring(0, 497) + '...' : resumen;

    const nuevoMensaje = await prisma.mensaje.create({
      data: {
        restaurante_id: restauranteId,
        conversacion_id: conversacion.id,
        remitente: remitente, // 'cliente', 'bot', 'sistema'
        resumen: resumenTruncado,
        metadata: metadata
      }
    });

    // Actualizamos el updated_at de la conversación
    await prisma.conversacion.update({
      where: { id: conversacion.id },
      data: { updated_at: new Date() }
    });

    return nuevoMensaje;
  }

  /**
   * Obtiene el historial reciente para pasárselo a la IA.
   * Solo devuelve los últimos N mensajes de la conversación activa.
   */
  async getHistorialActivo(restauranteId, clienteId, limite = 10) {
    const conversacion = await prisma.conversacion.findFirst({
      where: {
        cliente_id: clienteId,
        restaurante_id: restauranteId,
        estado: 'activa'
      },
      orderBy: { created_at: 'desc' }
    });

    if (!conversacion) return [];

    const mensajes = await prisma.mensaje.findMany({
      where: { conversacion_id: conversacion.id },
      orderBy: { created_at: 'desc' },
      take: limite
    });

    // Los devolvemos en orden cronológico para que la IA los lea bien
    return mensajes.reverse();
  }

  /**
   * Cierra una conversación activa. 
   * Se puede llamar cuando un pedido se entrega o tras 24h de inactividad.
   */
  async cerrarConversacion(conversacionId) {
    // Verificar que la conversación existe antes de cerrarla
    const conversacion = await prisma.conversacion.findUnique({
      where: { id: conversacionId }
    });

    if (!conversacion) {
      throw new Error(`Conversación no encontrada: ${conversacionId}`);
    }

    if (conversacion.estado === 'cerrada') {
      return conversacion; // Ya está cerrada, no hacer nada
    }

    return await prisma.conversacion.update({
      where: { id: conversacionId },
      data: { estado: 'cerrada', updated_at: new Date() }
    });
  }

  /**
   * Cierra automáticamente conversaciones sin actividad por N horas.
   * Regla del negocio: 24h máximo (definido en AGENTS.md).
   */
  async cerrarConversacionesInactivas(restauranteId, horasLimite = 24) {
    const fechaLimite = new Date();
    fechaLimite.setHours(fechaLimite.getHours() - horasLimite);

    const resultado = await prisma.conversacion.updateMany({
      where: {
        restaurante_id: restauranteId,
        estado: 'activa',
        updated_at: { lt: fechaLimite }
      },
      data: { estado: 'cerrada', updated_at: new Date() }
    });

    return resultado.count; // Número de conversaciones cerradas
  }

  /**
   * Cuenta las conversaciones activas de un restaurante. Útil para métricas.
   */
  async contarConversacionesActivas(restauranteId) {
    return await prisma.conversacion.count({
      where: {
        restaurante_id: restauranteId,
        estado: 'activa'
      }
    });
  }
  /**
   * Busca un solo mensaje dentro de una conversación específica.
   * Permite filtrar por fecha, rango de fechas, texto en el resumen y remitente.
   */
  async buscarMensaje(conversacionId, filtros = {}) {
    const where = { conversacion_id: conversacionId };

    if (filtros.fechaInicio || filtros.fechaFin) {
      where.created_at = {};
      if (filtros.fechaInicio) where.created_at.gte = new Date(filtros.fechaInicio);
      if (filtros.fechaFin) where.created_at.lte = new Date(filtros.fechaFin);
    }

    if (filtros.texto) {
      where.resumen = {
        contains: filtros.texto,
        mode: 'insensitive'
      };
    }

    if (filtros.remitente) {
      where.remitente = filtros.remitente;
    }

    return await prisma.mensaje.findFirst({
      where,
      orderBy: { created_at: 'desc' } // Traer el más reciente que coincida
    });
  }
}

module.exports = new ConversacionesService();
