const express = require('express');
const router = express.Router();
const menuController = require('../controllers/menu.controller');

// GET /api/menu/:restauranteId
// NOTA: Esta ruta puede estar montada tanto en /api/menu como en /api/webhooks/menu dependiendo de quién la llame.
router.get('/:restauranteId', menuController.obtenerMenuCompleto);

// GET /api/productos/admin/:restauranteId (todos los productos, activos e inactivos)
router.get('/admin/:restauranteId', menuController.obtenerMenuCompletoAdmin);

// GET /api/productos/no-disponibles/:restauranteId
// (Montaremos esto bajo /api/productos en el servidor principal, o en /api/webhooks)
router.get('/no-disponibles/:restauranteId', menuController.obtenerNoDisponibles);

// PATCH /api/productos/:id/disponibilidad
router.patch('/:id/disponibilidad', menuController.toggleDisponibilidad);

// GET /api/productos/buscar/:restauranteId
router.get('/buscar/:restauranteId', menuController.buscarProducto);

module.exports = router;
