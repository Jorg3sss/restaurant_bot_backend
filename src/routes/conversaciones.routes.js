const express = require('express');
const router = express.Router();
const conversacionesController = require('../controllers/conversaciones.controller');

// POST /api/webhooks/conversaciones/get-or-create
router.post('/get-or-create', conversacionesController.getOrCreate);

// POST /api/webhooks/conversaciones/mensajes
router.post('/mensajes', conversacionesController.agregarMensaje);

// GET /api/webhooks/conversaciones/:restId/:clienteId/historial
router.get('/:restId/:clienteId/historial', conversacionesController.getHistorial);

// GET /api/webhooks/conversaciones/:restId/activas/count
router.get('/:restId/activas/count', conversacionesController.contarActivas);

// PATCH /api/webhooks/conversaciones/:id/cerrar
router.patch('/:id/cerrar', conversacionesController.cerrar);

// GET /api/webhooks/conversaciones/:id/mensajes/buscar
router.get('/:id/mensajes/buscar', conversacionesController.buscarMensaje);

module.exports = router;
