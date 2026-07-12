const pedidosService = require('../services/pedidos.service');
const sseService = require('../services/sse.service');

class PedidosController {
  // GET /api/pedidos
  async obtenerPedidos(req, res, next) {
    try {
      const pedidos = await pedidosService.getPedidosDelDia();
      res.json({ ok: true, data: pedidos });
    } catch (error) {
      next(error);
    }
  }

  // GET /api/pedidos/stream
  conectarSSE(req, res) {
    sseService.addClient(req, res);
  }

  // GET /api/pedidos/:id
  async obtenerUnPedido(req, res, next) {
    try {
      const { id } = req.params;
      const pedido = await pedidosService.getOne(id);
      res.json({ ok: true, data: pedido });
    } catch (error) {
      if (error.message.includes('no encontrado')) {
        return res.status(404).json({ ok: false, error: error.message });
      }
      next(error);
    }
  }

  // PATCH /api/pedidos/:id
  async actualizarPedido(req, res, next) {
    try {
      const { id } = req.params;
      const dataToUpdate = req.body;
      
      if (!dataToUpdate || Object.keys(dataToUpdate).length === 0) {
        return res.status(400).json({ ok: false, error: 'No se enviaron datos para actualizar' });
      }

      const pedidoActualizado = await pedidosService.updatePedido(id, dataToUpdate);
      
      // Notificar a todos los clientes SSE
      sseService.broadcast('pedido_actualizado', pedidoActualizado);

      res.json({ ok: true, data: pedidoActualizado });
    } catch (error) {
      if (error.message.includes('inválido') || error.message.includes('no encontrado') || error.message.includes('válidos')) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      next(error);
    }
  }

  // DELETE /api/pedidos/:id
  async eliminarPedido(req, res, next) {
    try {
      const { id } = req.params;
      const eliminado = await pedidosService.deletePedido(id);
      
      // Opcional: Notificar eliminación
      sseService.broadcast('pedido_eliminado', eliminado);

      res.json({ ok: true, data: eliminado, message: 'Pedido eliminado exitosamente' });
    } catch (error) {
      if (error.message.includes('no encontrado')) {
        return res.status(404).json({ ok: false, error: error.message });
      }
      next(error);
    }
  }

  // POST /api/pedidos/test-create
  async crearPedidoPrueba(req, res, next) {
    try {
      const nuevoPedido = await pedidosService.createTestPedido();
      sseService.broadcast('pedido_actualizado', nuevoPedido);
      res.json({ ok: true, data: nuevoPedido });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PedidosController();
