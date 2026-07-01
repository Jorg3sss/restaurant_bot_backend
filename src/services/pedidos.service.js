const prisma = require('../config/db');

class PedidosService {
  async getPedidosDelDia() {
    // Obtenemos inicio del día de hoy
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const pedidos = await prisma.pedido.findMany({
      where: {
        created_at: {
          gte: today,
        },
      },
      include: {
        cliente: true,
        pedido_detalle: {
          include: {
            producto: true,
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    // Mapeamos el resultado para respetar el contrato JSON previo
    return pedidos.map(p => ({
      id: p.id,
      estado: p.estado,
      tipo: p.tipo,
      numero_pedido: p.numero_pedido,
      subtotal: p.subtotal,
      total: p.total,
      metodo_pago: p.metodo_pago,
      created_at: p.created_at,
      cliente_telefono: p.cliente?.telefono || null,
      cliente_nombre: p.cliente?.nombre || null,
      productos: p.pedido_detalle.map(pd => ({
        producto_id: pd.producto_id,
        nombre: pd.producto.nombre,
        cantidad: pd.cantidad,
        notas: pd.notas,
        precio_unitario: pd.precio_unitario,
        subtotal: pd.subtotal
      }))
    }));
  }

  async getOne(pedidoId) {
    const p = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: {
        cliente: true,
        pedido_detalle: { include: { producto: true } }
      }
    });
    
    if (!p) throw new Error('Pedido no encontrado');

    return {
      ...p,
      cliente_telefono: p.cliente?.telefono || null,
      cliente_nombre: p.cliente?.nombre || null,
      productos: p.pedido_detalle.map(pd => ({
        producto_id: pd.producto_id,
        nombre: pd.producto.nombre,
        cantidad: pd.cantidad,
        notas: pd.notas,
        precio_unitario: pd.precio_unitario,
        subtotal: pd.subtotal
      }))
    };
  }

  async updatePedido(pedidoId, data) {
    const allowedFields = ['estado', 'tipo', 'metodo_pago', 'direccion_id', 'conversacion_id', 'costo_envio', 'subtotal', 'total'];
    const validStatuses = ['pendiente', 'confirmado', 'en_preparacion', 'entregado', 'cancelado'];

    if (data.estado && !validStatuses.includes(data.estado)) {
      throw new Error(`Estado inválido. Valores permitidos: ${validStatuses.join(', ')}`);
    }

    const dataToUpdate = {};
    for (const key of Object.keys(data)) {
      if (allowedFields.includes(key)) {
        dataToUpdate[key] = data[key];
      }
    }

    if (Object.keys(dataToUpdate).length === 0) {
      throw new Error('No hay campos válidos para actualizar');
    }

    dataToUpdate.updated_at = new Date();

    try {
      const p = await prisma.pedido.update({
        where: { id: pedidoId },
        data: dataToUpdate
      });
      return p;
    } catch (err) {
      throw new Error('Pedido no encontrado o no se pudo actualizar');
    }
  }

  async deletePedido(pedidoId) {
    try {
      const p = await prisma.pedido.delete({
        where: { id: pedidoId }
      });
      return p.id;
    } catch (err) {
      throw new Error('Pedido no encontrado');
    }
  }
}

module.exports = new PedidosService();
