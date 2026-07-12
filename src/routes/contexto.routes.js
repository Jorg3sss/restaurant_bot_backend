const express = require('express');
const router = express.Router();
const contextoController = require('../controllers/contexto.controller');

// GET /api/webhooks/contexto/:restauranteId/:telefono
router.get('/:restauranteId/:telefono', contextoController.obtenerContexto);

module.exports = router;
