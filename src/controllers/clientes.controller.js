const clientesService = require('../services/clientes.service');

class ClientesController {
  /**
   * POST /api/webhooks/clientes/find-or-create
   * Body: { restaurante_id, telefono, nombre, apellidos }
   */
  async findOrCreate(req, res) {
    try {
      const { restaurante_id, telefono, nombre, apellidos } = req.body;

      if (!restaurante_id || !telefono) {
        return res.status(400).json({
          ok: false, error: 'DATOS_INCOMPLETOS',
          message: 'Faltan campos requeridos (restaurante_id, telefono)'
        });
      }

      const cliente = await clientesService.findOrCreate(restaurante_id, telefono, nombre, apellidos);
      return res.json({ ok: true, cliente });
    } catch (error) {
      console.error('[Clientes Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * GET /api/webhooks/clientes/:restauranteId/telefono/:telefono
   */
  async getByTelefono(req, res) {
    try {
      const { restauranteId, telefono } = req.params;
      const cliente = await clientesService.getClienteByTelefono(restauranteId, telefono);

      if (!cliente) {
        return res.status(404).json({ ok: false, error: 'RECURSO_NO_ENCONTRADO', message: 'Cliente no encontrado' });
      }

      return res.json({ ok: true, cliente });
    } catch (error) {
      console.error('[Clientes Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * GET /api/webhooks/clientes/:clienteId/direcciones
   */
  async getDirecciones(req, res) {
    try {
      const { clienteId } = req.params;
      const resultado = await clientesService.findDirections(clienteId);
      return res.json({ ok: true, ...resultado });
    } catch (error) {
      console.error('[Clientes Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * POST /api/webhooks/clientes/:clienteId/direcciones
   * Body: { restaurante_id, direccion, referencias, latitude, longitude, alias }
   */
  async insertDireccion(req, res) {
    try {
      const { clienteId } = req.params;
      const { restaurante_id, ...data } = req.body;

      if (!restaurante_id || !data.referencias) {
        return res.status(400).json({
          ok: false, error: 'DATOS_INCOMPLETOS',
          message: 'Faltan campos requeridos (restaurante_id, referencias)'
        });
      }

      const direccion = await clientesService.insertDirection(restaurante_id, clienteId, data);
      return res.status(201).json({ ok: true, direccion });
    } catch (error) {
      console.error('[Clientes Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * PATCH /api/webhooks/clientes/:clienteId/direcciones/:dirId/predeterminada
   */
  async marcarPredeterminada(req, res) {
    try {
      const { clienteId, dirId } = req.params;
      const direccion = await clientesService.marcarDireccionPredeterminada(clienteId, dirId);
      return res.json({ ok: true, direccion });
    } catch (error) {
      console.error('[Clientes Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }
}

module.exports = new ClientesController();
