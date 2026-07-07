const reservasService = require('../services/reservas.service');

class ReservasController {
  /**
   * POST /api/webhooks/reservas
   * Crea una nueva reserva desde n8n
   */
  async crearReserva(req, res) {
    try {
      const { restaurante_id, cliente_id, fecha, hora, num_personas, notas, mesa_id, conversacion_id } = req.body;

      if (!restaurante_id || !cliente_id || !fecha || !hora || !num_personas) {
        return res.status(400).json({
          ok: false, error: 'DATOS_INCOMPLETOS',
          message: 'Faltan campos requeridos (restaurante_id, cliente_id, fecha, hora, num_personas)'
        });
      }

      const reserva = await reservasService.crearReserva({
        restaurante_id, cliente_id, fecha, hora, num_personas, notas, mesa_id, conversacion_id
      });

      return res.status(201).json({ ok: true, reserva });
    } catch (error) {
      console.error('[Reservas Error]', error.message);
      
      // Si el error es de mesa o fecha, es validación (400)
      if (error.message.includes('Mesa') || error.message.includes('fecha')) {
        return res.status(400).json({ ok: false, error: 'MESA_NO_DISPONIBLE', message: error.message });
      }

      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * GET /api/reservas
   * Lista reservas con filtros (usado por el panel admin)
   */
  async listarReservas(req, res) {
    try {
      // Extraer filtros de query params
      const { restaurante_id, fecha, estado, cliente_id, limit, offset } = req.query;
      
      const resultado = await reservasService.listarReservas({
        restaurante_id, fecha, estado, cliente_id, limit, offset
      });

      return res.json({ ok: true, ...resultado });
    } catch (error) {
      console.error('[Reservas Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * PATCH /api/reservas/:id/estado
   * Cambiar estado de una reserva (usado por el panel admin)
   */
  async cambiarEstado(req, res) {
    try {
      const { id } = req.params;
      const { estado } = req.body;

      if (!estado) {
        return res.status(400).json({ ok: false, error: 'DATOS_INCOMPLETOS', message: 'Falta el estado' });
      }

      const reserva = await reservasService.cambiarEstado(id, estado);
      return res.json({ ok: true, reserva });
    } catch (error) {
      console.error('[Reservas Error]', error.message);
      return res.status(400).json({ ok: false, error: 'TRANSICION_INVALIDA', message: error.message });
    }
  }

  /**
   * GET /api/webhooks/reservas/buscar/ultima
   * Busca la última reserva por teléfono
   */
  async buscarUltimaReserva(req, res) {
    try {
      const { restaurante_id, telefono } = req.query;

      if (!restaurante_id || !telefono) {
        return res.status(400).json({ ok: false, error: 'DATOS_INCOMPLETOS', message: 'Faltan restaurante_id o telefono' });
      }

      const resultado = await reservasService.buscarUltimaReservaPorTelefono(restaurante_id, telefono);
      return res.json({ ok: true, data: resultado });
    } catch (error) {
      console.error('[Reservas Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * PATCH /api/webhooks/reservas/:id
   * Actualiza datos de la reserva desde n8n
   */
  async actualizarReserva(req, res) {
    try {
      const { id } = req.params;
      const data = req.body;

      const reserva = await reservasService.actualizarReserva(id, data);
      return res.json({ ok: true, reserva });
    } catch (error) {
      console.error('[Reservas Error]', error.message);
      return res.status(400).json({ ok: false, error: 'ACTUALIZACION_RECHAZADA', message: error.message });
    }
  }
}

module.exports = new ReservasController();
