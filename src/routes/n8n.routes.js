const express = require('express');
const router = express.Router();
const n8nController = require('../controllers/n8n.controller');

// POST /api/webhooks/pedidos
router.post('/pedidos', n8nController.recibirPedido);

// PATCH /api/webhooks/pedidos/:id
router.patch('/pedidos/:id', n8nController.actualizarPedido);

// PATCH /api/webhooks/pedidos/:id/cancelar
router.patch('/pedidos/:id/cancelar', n8nController.cancelarPedido);

module.exports = router;
