const conversacionesService = require('../services/conversaciones.service');

class ConversacionesController {
  /**
   * POST /api/webhooks/conversaciones/get-or-create
   * Body: { restaurante_id, cliente_id }
   */
  async getOrCreate(req, res) {
    try {
      const { restaurante_id, cliente_id } = req.body;

      if (!restaurante_id || !cliente_id) {
        return res.status(400).json({
          ok: false, error: 'DATOS_INCOMPLETOS',
          message: 'Faltan campos requeridos (restaurante_id, cliente_id)'
        });
      }

      const conversacion = await conversacionesService.getOrCreateActiveConversacion(restaurante_id, cliente_id);
      return res.json({ ok: true, conversacion });
    } catch (error) {
      console.error('[Conversaciones Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * POST /api/webhooks/mensajes
   * Body: { restaurante_id, cliente_id, remitente, resumen, metadata }
   */
  async agregarMensaje(req, res) {
    try {
      const { restaurante_id, cliente_id, remitente, resumen, metadata } = req.body;

      if (!restaurante_id || !cliente_id || !remitente) {
        return res.status(400).json({
          ok: false, error: 'DATOS_INCOMPLETOS',
          message: 'Faltan campos requeridos (restaurante_id, cliente_id, remitente)'
        });
      }

      const mensaje = await conversacionesService.agregarMensaje(
        restaurante_id, cliente_id, remitente, resumen, metadata || {}
      );
      return res.status(201).json({ ok: true, mensaje });
    } catch (error) {
      console.error('[Mensajes Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * GET /api/webhooks/conversaciones/:restId/:clienteId/historial
   * Query: ?limite=10
   */
  async getHistorial(req, res) {
    try {
      const { restId, clienteId } = req.params;
      const limite = parseInt(req.query.limite) || 10;

      const historial = await conversacionesService.getHistorialActivo(restId, clienteId, limite);
      return res.json({ ok: true, historial });
    } catch (error) {
      console.error('[Historial Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * GET /api/webhooks/conversaciones/:restId/activas/count
   */
  async contarActivas(req, res) {
    try {
      const { restId } = req.params;
      const activas = await conversacionesService.contarConversacionesActivas(restId);
      return res.json({ ok: true, activas });
    } catch (error) {
      console.error('[Contar Activas Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * PATCH /api/webhooks/conversaciones/:id/cerrar
   */
  async cerrar(req, res) {
    try {
      const { id } = req.params;
      const conversacion = await conversacionesService.cerrarConversacion(id);
      return res.json({ ok: true, conversacion });
    } catch (error) {
      console.error('[Cerrar Conversación Error]', error.message);
      return res.status(400).json({ ok: false, error: 'VALIDACION_FALLIDA', message: error.message });
    }
  }
  /**
   * GET /api/webhooks/conversaciones/:id/mensajes/buscar
   * Permite buscar un mensaje filtrando por texto, fechaInicio, fechaFin o remitente a través de Query Params.
   */
  async buscarMensaje(req, res) {
    try {
      const { id } = req.params;
      const { texto, fechaInicio, fechaFin, remitente } = req.query;

      const mensaje = await conversacionesService.buscarMensaje(id, {
        texto,
        fechaInicio,
        fechaFin,
        remitente
      });

      if (!mensaje) {
        return res.status(404).json({ 
          ok: false, 
          error: 'RECURSO_NO_ENCONTRADO', 
          message: 'No se encontró ningún mensaje que coincida con los filtros especificados' 
        });
      }

      return res.json({ ok: true, mensaje });
    } catch (error) {
      console.error('[Buscar Mensaje Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }
}

module.exports = new ConversacionesController();
