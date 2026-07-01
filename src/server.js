require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Para servir archivos estáticos (ej. tests)

// Routes
const pedidosRoutes = require('./routes/pedidos.routes');
app.use('/api/pedidos', pedidosRoutes);

// Manejo global de errores
app.use((err, req, res, next) => {
  console.error('Error no capturado:', err);
  res.status(500).json({ ok: false, error: 'Error interno del servidor' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Backend de cocina corriendo en http://localhost:${PORT}`);
});
