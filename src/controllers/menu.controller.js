const productosService = require('../services/productos.service');

class MenuController {
  /**
   * GET /api/menu/:restauranteId
   */
  async obtenerMenuCompleto(req, res) {
    try {
      const { restauranteId } = req.params;
      const menu = await productosService.obtenerMenuCompleto(restauranteId);
      return res.json({ ok: true, categorias: menu });
    } catch (error) {
      console.error('[Menu Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * GET /api/productos/admin/:restauranteId
   * Devuelve TODOS los productos (activos e inactivos) para el panel admin.
   */
  async obtenerMenuCompletoAdmin(req, res) {
    try {
      const { restauranteId } = req.params;
      const menu = await productosService.obtenerMenuCompletoAdmin(restauranteId);
      return res.json({ ok: true, categorias: menu });
    } catch (error) {
      console.error('[Menu Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * GET /api/productos/no-disponibles/:restauranteId
   */
  async obtenerNoDisponibles(req, res) {
    try {
      const { restauranteId } = req.params;
      const productos = await productosService.obtenerProductosNoDisponibles(restauranteId);
      return res.json({ ok: true, productos });
    } catch (error) {
      console.error('[Menu Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * PATCH /api/productos/:id/disponibilidad
   * Body: { activo: boolean }
   */
  async toggleDisponibilidad(req, res) {
    try {
      const { id } = req.params;
      const { activo } = req.body;

      if (typeof activo !== 'boolean') {
        return res.status(400).json({ 
          ok: false, error: 'DATOS_INCOMPLETOS', 
          message: 'El campo "activo" debe ser un booleano' 
        });
      }

      const producto = await productosService.toggleDisponibilidad(id, activo);
      return res.json({ ok: true, producto });
    } catch (error) {
      console.error('[Menu Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }

  /**
   * GET /api/productos/buscar/:restauranteId
   * Buscar un producto específico (usando query ?q=...)
   */
  async buscarProducto(req, res) {
    try {
      const { restauranteId } = req.params;
      const { q } = req.query;

      if (!q) {
        return res.status(400).json({ ok: false, error: 'DATOS_INCOMPLETOS', message: 'Falta el parámetro q' });
      }

      const producto = await productosService.obtenerInformacionProducto(restauranteId, q);

      if (!producto) {
        return res.status(404).json({ ok: false, error: 'NO_ENCONTRADO', message: 'Producto no encontrado' });
      }

      return res.json({ ok: true, producto });
    } catch (error) {
      console.error('[Menu Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }
}

module.exports = new MenuController();
