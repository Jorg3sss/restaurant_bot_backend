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
const menuRoutes = require('./routes/menu.routes');
const reservasRoutes = require('./routes/reservas.routes');
const authRoutes = require('./routes/auth.routes');
const { verifyToken } = require('./middlewares/auth.middleware');
const sseService = require('./services/sse.service');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

app.use('/api/auth', authRoutes);

app.use('/api/pedidos', verifyToken, pedidosRoutes);
app.use('/api/menu', verifyToken, menuRoutes);
app.use('/api/productos', verifyToken, menuRoutes); // Reutilizamos el router para las sub-rutas de productos
app.use('/api/reservas', verifyToken, reservasRoutes);

// Internal route for n8n microservice notification
app.post('/api/internal/webhook-notify', async (req, res) => {
  const { tipo, pedido_id } = req.body;
  if (tipo === 'NUEVO_PEDIDO' && pedido_id) {
    try {
      // Opcional: Podríamos reconsultar el pedido de la BD o simplemente emitir un evento genérico
      const pedidoCompletado = await prisma.pedido.findUnique({
        where: { id: pedido_id },
        include: {
          cliente: true,
          direccion: true,
          pedido_detalle: {
            include: {
              producto: true,
              pedido_detalle_modificador: true
            }
          }
        }
      });
      if (pedidoCompletado) {
        sseService.broadcast('nuevo_pedido', pedidoCompletado);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  } else {
    res.status(400).json({ ok: false });
  }
});

// Manejo global de errores
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ ok: false, error: 'JSON inválido o mal formado en la petición' });
  }
  
  console.error('Error no capturado:', err);
  res.status(500).json({ ok: false, error: 'Error interno del servidor' });
});

// Start server
app.listen(PORT, (err) => {
  if (err) {
    console.error(`Error al iniciar: El puerto ${PORT} podría estar en uso.`);
    process.exit(1);
  }
  console.log(`Backend de cocina corriendo en http://localhost:${PORT}`);
}).on('error', (err) => {
  console.error(`Error en el servidor: ${err.message}`);
  process.exit(1);
});
