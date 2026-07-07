const express = require('express');
const router = express.Router();
const reservasController = require('../controllers/reservas.controller');

// GET /api/reservas
router.get('/', reservasController.listarReservas);

// POST /api/webhooks/reservas (Puede montarse aquí o en webhooks)
// NOTA: Para el webhook de n8n, lo registraremos en n8n-server.js 
// usando el mismo controlador pero bajo la ruta /api/webhooks/reservas
router.post('/', reservasController.crearReserva);

// PATCH /api/reservas/:id/estado
router.patch('/:id/estado', reservasController.cambiarEstado);

// GET /api/reservas/buscar/ultima (Montada bajo webhooks en n8n-server)
router.get('/buscar/ultima', reservasController.buscarUltimaReserva);

// PATCH /api/reservas/:id (Para actualizar detalles como cliente desde n8n)
router.patch('/:id', reservasController.actualizarReserva);

module.exports = router;
