require('dotenv').config();
const express = require('express');
const cors = require('cors');

const n8nRoutes = require('./routes/n8n.routes');
const clientesRoutes = require('./routes/clientes.routes');
const conversacionesRoutes = require('./routes/conversaciones.routes');
const contextoRoutes = require('./routes/contexto.routes');
const reservasRoutes = require('./routes/reservas.routes');

const app = express();
const PORT = process.env.N8N_PORT || 3002;

// Middlewares
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/webhooks', n8nRoutes); // mantiene la ruta de pedidos anterior
app.use('/api/webhooks/clientes', clientesRoutes);
app.use('/api/webhooks/conversaciones', conversacionesRoutes);
app.use('/api/webhooks/contexto', contextoRoutes);
app.use('/api/webhooks/reservas', reservasRoutes);

// Error Handler global
app.use((err, req, res, next) => {
  console.error('[N8N Server Error]', err);
  res.status(500).json({
    ok: false,
    error: 'ERROR_INTERNO',
    message: err.message || 'Error interno del servidor'
  });
});

app.listen(PORT, (err) => {
  if (err) {
    console.error(`Error al iniciar: El puerto ${PORT} podría estar en uso.`);
    process.exit(1);
  }
  console.log(`🚀 N8N Webhook Backend corriendo en http://localhost:${PORT}`);
}).on('error', (err) => {
  console.error(`Error en el servidor N8N: ${err.message}`);
  process.exit(1);
});
