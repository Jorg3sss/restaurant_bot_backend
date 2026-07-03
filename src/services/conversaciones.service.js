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

    const nuevoMensaje = await prisma.mensaje.create({
      data: {
        restaurante_id: restauranteId,
        conversacion_id: conversacion.id,
        remitente: remitente, // 'cliente', 'bot', 'sistema'
        resumen: resumen,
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
}

module.exports = new ConversacionesService();
