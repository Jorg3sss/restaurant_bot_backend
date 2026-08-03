const clientesService = require('../services/clientes.service');
const conversacionesService = require('../services/conversaciones.service');
const productosService = require('../services/productos.service');
const reservasService = require('../services/reservas.service');
const pedidosN8nService = require('../services/pedidos_n8n.service');

class ContextoController {
  /**
   * GET /api/webhooks/contexto/:restauranteId/:telefono
   * Endpoint compuesto: devuelve todo el contexto que necesita la IA en un solo request.
   */
  async obtenerContexto(req, res) {
    try {
      const { restauranteId, telefono } = req.params;
      const prisma = require('../lib/prisma');

      // Buscar cliente por teléfono o crearlo si no existe
      let cliente = await prisma.cliente.findFirst({
        where: { restaurante_id: restauranteId, telefono }
      });

      if (!cliente) {
        cliente = await prisma.cliente.create({
          data: {
            restaurante_id: restauranteId,
            telefono: telefono,
            nombre: 'Cliente' // Por defecto
          }
        });
      }

      const clienteId = cliente.id;

      // Ejecutar las consultas en paralelo para máxima velocidad
      const [historial, productosNoDisponibles, conversacion, ultimaReserva, direccionesData, pedidosActivos, menuCompleto] = await Promise.all([
        conversacionesService.getHistorialActivo(restauranteId, clienteId),
        productosService.obtenerProductosNoDisponibles(restauranteId),
        conversacionesService.getOrCreateActiveConversacion(restauranteId, clienteId),
        reservasService.buscarUltimaReservaPorTelefono(restauranteId, telefono),
        clientesService.findDirections(clienteId),
        pedidosN8nService.obtenerPedidosActivosCliente(clienteId),
        productosService.obtenerMenuCompleto(restauranteId)
      ]);

      const pedidosPendientes = pedidosActivos
        .filter(p => p.estado === 'pendiente')
        .map(p => ({
          id: p.id,
          numero_pedido: p.numero_pedido,
          tipo: p.tipo,
          total: p.total,
          productos: p.pedido_detalle.map(d => `${d.cantidad}x ${d.producto?.nombre || 'Producto'}`).join(', ')
        }));

      const convertToCST = (date) => {
        const localOffset = date.getTimezoneOffset();
        const cstOffset = 360;
        return new Date(date.getTime() + (localOffset - cstOffset) * 60000);
      };
      const currentDate = new Date();
      const ahora = convertToCST(currentDate);
      const dia = ahora.getDate();          // Día del mes (1-31)
      const mes = ahora.getMonth() + 1;     // Mes (0-11, por eso sumamos 1)
      const año = ahora.getFullYear(); 
      const fecha = String(dia) +'-' + String(mes) +'-'+ String(año);

      const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

      // Formatear el menú en texto estructurado para que la IA lo entienda perfectamente
      const menuFormateado = menuCompleto.map(cat => {
        const productos = cat.producto.map(p => {
          let str = `- ${p.nombre}: $${p.precio}`;
          if (p.descripcion) str += ` (${p.descripcion})`;
          if (p.producto_modificador && p.producto_modificador.length > 0) {
            const mods = p.producto_modificador.map(m => `${m.nombre} (+$${m.precio_adicional})`).join(', ');
            str += ` [Extras disponibles: ${mods}]`;
          }
          return str;
        }).join('\n');
        return `### ${cat.nombre}\n${productos}`;
      }).join('\n\n');

      return res.json({
        ok: true,
        contexto: {
          menu_completo: menuFormateado,
          cliente_nombre: cliente ? `${cliente.nombre || ''} ${cliente.apellidos || ''}`.trim() : 'Cliente',
          cliente_telefono: cliente?.telefono || '',
          cliente_id: clienteId,
          restaurante_id: restauranteId,
          conversacion_id: conversacion.id,
          productos_no_disponibles: productosNoDisponibles.map(p => p.nombre),
          reserva_activa: ultimaReserva.mensaje === 'Reserva encontrada' ? ultimaReserva : null,
          pedidos_pendientes: pedidosPendientes,
          direcciones_guardadas: direccionesData.direcciones.map(d => ({
            id: d.id,
            direccion: d.direccion,
            referencias: d.referencias,
            alias: d.alias,
            predeterminada: d.predeterminada
          })),
          direccion_sugerida: direccionesData.direccionMasUsada?.direccion || null,
          dia_semana: dias[ahora.getDay()],
          hora_actual: `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`,
          historial: historial.map(m => ({
            remitente: m.remitente,
            resumen: m.resumen,
            created_at: m.created_at
          }))
        }
      });
    } catch (error) {
      console.error('[Contexto Error]', error.message);
      return res.status(500).json({ ok: false, error: 'ERROR_INTERNO', message: error.message });
    }
  }
}

module.exports = new ContextoController();
