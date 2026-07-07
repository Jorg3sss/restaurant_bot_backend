const pedidosN8nService = require('../services/pedidos_n8n.service');
const axios = require('axios');

class N8nController {
  async recibirPedido(req, res) {
    try {
      const payload = req.body;

      // La validación completa la hace el servicio (validarPayload)
      // Crear pedido usando el servicio orquestador
      const pedidoCreado = await pedidosN8nService.crearPedidoDesdeWebhook(payload);

      // Notificar al Backend de Cocina (puerto 3001) internamente
      try {
        await axios.post('http://localhost:3001/api/internal/webhook-notify', {
          tipo: 'NUEVO_PEDIDO',
          pedido_id: pedidoCreado.id
        });
      } catch (notifyErr) {
        console.error('⚠️ No se pudo notificar a la cocina (puerto 3001)', notifyErr.message);
      }

      // Responder a n8n
      return res.status(201).json({
        ok: true,
        pedido: pedidoCreado
      });

    } catch (error) {
      console.error('[Webhook N8N Error]', error.message);

      const codigosEspeciales = ['CONFIRMAR_DIRECCION', 'DIRECCION_FALTANTE', 'VALIDACION_PAYLOAD'];

      if (codigosEspeciales.includes(error.code)) {
        return res.status(400).json({
          ok: false,
          error: error.code,
          message: error.message,
          ...(error.direccionSugerida && { direccion_sugerida: error.direccionSugerida })
        });
      }

      return res.status(400).json({
        ok: false,
        error: 'VALIDACION_FALLIDA',
        message: error.message
      });
    }
  }

  // PATCH /api/webhooks/pedidos/:id
  async actualizarPedido(req, res) {
    try {
      const { id } = req.params;
      const payload = req.body;

      const pedidoActualizado = await pedidosN8nService.actualizarPedidoDesdeWebhook(id, payload);

      // Notificar a la Cocina del cambio
      try {
        await axios.post('http://localhost:3001/api/internal/webhook-notify', {
          tipo: 'NUEVO_PEDIDO', // Podemos usar un evento general para que recargue o uno nuevo
          pedido_id: pedidoActualizado.id
        });
      } catch (notifyErr) {
        console.error('⚠️ No se pudo notificar a la cocina', notifyErr.message);
      }

      return res.json({ ok: true, pedido: pedidoActualizado });
    } catch (error) {
      console.error('[Webhook N8N Update Error]', error.message);
      return res.status(error.code === 'RECURSO_NO_ENCONTRADO' ? 404 : 400).json({
        ok: false,
        error: error.code || 'ERROR_ACTUALIZACION',
        message: error.message
      });
    }
  }
}

module.exports = new N8nController();
