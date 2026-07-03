const express = require('express');
const router = express.Router();
const n8nController = require('../controllers/n8n.controller');

// POST /api/webhooks/pedidos
router.post('/pedidos', n8nController.recibirPedido);

module.exports = router;
