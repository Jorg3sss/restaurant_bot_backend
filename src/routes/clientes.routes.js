const express = require('express');
const router = express.Router();
const clientesController = require('../controllers/clientes.controller');

// POST /api/webhooks/clientes/find-or-create
router.post('/find-or-create', clientesController.findOrCreate);

// GET /api/webhooks/clientes/:restauranteId/telefono/:telefono
router.get('/:restauranteId/telefono/:telefono', clientesController.getByTelefono);

// GET /api/webhooks/clientes/:clienteId/direcciones
router.get('/:clienteId/direcciones', clientesController.getDirecciones);

// POST /api/webhooks/clientes/:clienteId/direcciones
router.post('/:clienteId/direcciones', clientesController.insertDireccion);

// PATCH /api/webhooks/clientes/:clienteId/direcciones/:dirId/predeterminada
router.patch('/:clienteId/direcciones/:dirId/predeterminada', clientesController.marcarPredeterminada);

module.exports = router;
