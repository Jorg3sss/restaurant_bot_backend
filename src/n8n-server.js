require('dotenv').config();
const express = require('express');
const cors = require('cors');

const n8nRoutes = require('./routes/n8n.routes');

const app = express();
const PORT = process.env.N8N_PORT || 3002;

// Middlewares
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/webhooks', n8nRoutes);

// Error Handler global
app.use((err, req, res, next) => {
  console.error('[N8N Server Error]', err);
  res.status(500).json({
    ok: false,
    error: 'ERROR_INTERNO',
    message: err.message || 'Error interno del servidor'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 N8N Webhook Backend corriendo en http://localhost:${PORT}`);
});
