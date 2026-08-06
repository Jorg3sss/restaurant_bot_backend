const prisma = require('../config/db');

class PedidosService {
  async getPedidosDelDia() {
    // Obtenemos inicio del día de hoy en hora de Mérida, Yucatán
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

    // El día local de Mérida comienza a las 06:00:00 UTC
    const today = new Date(Date.UTC(año, mes - 1, dia, 6, 0, 0, 0));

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
            pedido_detalle_modificador: true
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
        subtotal: pd.subtotal,
        extras: pd.pedido_detalle_modificador ? pd.pedido_detalle_modificador.map(m => m.nombre_historico) : []
      }))
    }));
  }

  async getOne(pedidoId) {
    const p = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: {
        cliente: true,
        pedido_detalle: { 
          include: { 
            producto: true,
            pedido_detalle_modificador: true
          } 
        }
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
        subtotal: pd.subtotal,
        extras: pd.pedido_detalle_modificador ? pd.pedido_detalle_modificador.map(m => m.nombre_historico) : []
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
      await prisma.pedido.update({
        where: { id: pedidoId },
        data: dataToUpdate
      });
      return await this.getOne(pedidoId);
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

  async createTestPedido() {
    const restaurante = await prisma.restaurante.findFirst();
    const cliente = await prisma.cliente.findFirst();
    const producto = await prisma.producto.findFirst();

    const p = await prisma.pedido.create({
      data: {
        restaurante_id: restaurante.id,
        estado: 'pendiente',
        tipo: 'recoger',
        numero_pedido: Math.floor(Math.random() * 1000) + 1,
        subtotal: 150.00,
        total: 150.00,
        metodo_pago: 'efectivo',
        cliente_id: cliente.id,
        pedido_detalle: {
          create: [
            {
              restaurante_id: restaurante.id,
              producto_id: producto.id,
              cantidad: 2,
              precio_unitario: 75.00,
              subtotal: 150.00,
              notas: "Bien caliente y sin cebolla",
              pedido_detalle_modificador: {
                create: [
                  {
                    restaurante_id: restaurante.id,
                    nombre_historico: "Extra Queso",
                    precio_cobrado: 15.00,
                    cantidad: 1
                  },
                  {
                    restaurante_id: restaurante.id,
                    nombre_historico: "Extra Habanero",
                    precio_cobrado: 5.00,
                    cantidad: 1
                  }
                ]
              }
            }
          ]
        }
      }
    });
    return this.getOne(p.id);
  }
}

module.exports = new PedidosService();
