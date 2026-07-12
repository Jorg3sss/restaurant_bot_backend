const express = require('express');
const router = express.Router();
const pedidosController = require('../controllers/pedidos.controller');

// Obtener pedidos del día
router.get('/', pedidosController.obtenerPedidos);

// Conectarse a SSE para tiempo real (Pantalla de cocina)
// IMPORTANTE: Esta ruta debe definirse antes de las rutas con :id para que no se confunda 'stream' con un ID.
router.get('/stream', pedidosController.conectarSSE);

// Obtener un pedido específico
router.get('/:id', pedidosController.obtenerUnPedido);

// Crear pedido de prueba para la UI
router.post('/test-create', pedidosController.crearPedidoPrueba);

// Actualizar un pedido dinámicamente (incluyendo estado)
router.patch('/:id', pedidosController.actualizarPedido);

// Eliminar un pedido
router.delete('/:id', pedidosController.eliminarPedido);

module.exports = router;
