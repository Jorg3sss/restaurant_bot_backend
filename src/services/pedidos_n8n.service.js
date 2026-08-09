const prisma = require('../lib/prisma');

const clientesService = require('./clientes.service');
const conversacionesService = require('./conversaciones.service');
const productosService = require('./productos.service');

// Valores válidos para tipo y metodo_pago
const TIPOS_VALIDOS = ['delivery', 'recoger'];
const METODOS_PAGO_VALIDOS = ['efectivo', 'transferencia', 'tarjeta'];

class PedidosN8nService {
  /**
   * Valida la estructura del payload antes de tocar la BD.
   */
  validarPayload(payload) {
    const errores = [];

    if (!payload.restaurante_id) errores.push('Falta restaurante_id');
    if (!payload.telefono_cliente) errores.push('Falta telefono_cliente');
    if (!payload.datos) errores.push('Falta el objeto datos');
    if (!payload.datos?.productos || payload.datos.productos.length === 0) {
      errores.push('El pedido debe tener al menos un producto');
    }
    if (!payload.datos?.tipo || !TIPOS_VALIDOS.includes(payload.datos.tipo)) {
      errores.push(`Tipo inválido. Valores permitidos: ${TIPOS_VALIDOS.join(', ')}`);
    }
    if (!payload.datos?.metodo_pago || !METODOS_PAGO_VALIDOS.includes(payload.datos.metodo_pago)) {
      errores.push(`Método de pago inválido. Valores permitidos: ${METODOS_PAGO_VALIDOS.join(', ')}`);
    }

    if (errores.length > 0) {
      const err = new Error(errores.join('. '));
      err.code = 'VALIDACION_PAYLOAD';
      throw err;
    }
  }

  /**
   * Valida que el pedido se realice dentro del horario de atención de Mérida.
   */
  validarHorario() {
    
    const ahora = new Date();
    const options = { timeZone: 'America/Merida', hour12: false, weekday: 'long', hour: 'numeric', minute: 'numeric' };
    const partes = new Intl.DateTimeFormat('es-MX', options).formatToParts(ahora);
    
    let diaSemana, horaStr, minStr;
    partes.forEach(p => {
      if (p.type === 'weekday') diaSemana = p.value.toLowerCase();
      if (p.type === 'hour') horaStr = p.value;
      if (p.type === 'minute') minStr = p.value;
    });

    const hora = parseInt(horaStr, 10);
    const minuto = parseInt(minStr, 10);

    // Martes cerrado
    if (diaSemana === 'martes') {
      const err = new Error('El restaurante está cerrado los martes.');
      err.code = 'FUERA_DE_HORARIO';
      throw err;
    }

    // Horario: 6:00 PM (18:00) a 10:30 PM (22:30)
    const minutosTotales = hora * 60 + minuto;
    const inicioMinutos = 18 * 60; // 18:00
    const finMinutos = 22 * 60 + 30; // 22:30

    if (minutosTotales < inicioMinutos || minutosTotales > finMinutos) {
      const err = new Error(`El restaurante está cerrado. El horario de atención es de 6:00 PM a 10:30 PM. (Hora actual Mérida: ${horaStr.padStart(2, '0')}:${minStr.padStart(2, '0')})`);
      err.code = 'FUERA_DE_HORARIO';
      throw err;
    }
  }

  /**
   * Orquesta la creación completa de un pedido a partir del JSON crudo de n8n.
   * Usa transacción de Prisma para garantizar atomicidad.
   */
  async crearPedidoDesdeWebhook(payload) {
    // 1. Validar horario
    this.validarHorario();

    // Validar payload antes de tocar la BD
    this.validarPayload(payload);

    const { 
      restaurante_id, 
      telefono_cliente, 
      nombre_cliente,
      apellidos_cliente,
      datos 
    } = payload;

    // 1. Obtener o crear Cliente (ahora pasamos los apellidos también)
    const cliente = await clientesService.findOrCreate(
      restaurante_id, 
      telefono_cliente, 
      nombre_cliente,
      apellidos_cliente
    );

    // 2. Obtener Conversacion activa
    const conversacion = await conversacionesService.getOrCreateActiveConversacion(
      restaurante_id, 
      cliente.id
    );

    // 3. Manejar Direcciones (Si es delivery)
    let direccionAsignadaId = null;
    if (datos.tipo === 'delivery') {
      if (datos.direccion_texto) {
        // Si manda una dirección explícita, la insertamos o usamos si existe
        const nuevaDir = await clientesService.insertDirection(restaurante_id, cliente.id, {
          direccion: datos.direccion_texto,
          referencias: datos.referencias || null,
          latitude: datos.latitude || null,
          longitude: datos.longitude || null
        });
        direccionAsignadaId = nuevaDir.id;
      } else {
        // Si NO manda dirección, buscamos sus direcciones previas
        const { direccionMasUsada } = await clientesService.findDirections(cliente.id);
        
        if (direccionMasUsada) {
          // Lanzamos error especial para que el bot le pregunte al cliente
          const err = new Error('Se requiere confirmación de dirección por parte del cliente');
          err.code = 'CONFIRMAR_DIRECCION';
          err.direccionSugerida = direccionMasUsada.direccion;
          throw err;
        } else {
          const err = new Error('El cliente no ha proporcionado una dirección de envío.');
          err.code = 'DIRECCION_FALTANTE';
          throw err;
        }
      }
    }

    // 4. Procesar Productos y calcular totales reales
    const { productos, subtotalGeneral } = await productosService.procesarProductosDelPedido(
      restaurante_id, 
      datos.productos
    );

    // 5. Calcular Total con envío
    // TODO: Mover el costo de envío a la tabla restaurante o a una tabla de configuración
    const costoEnvio = datos.tipo === 'delivery' ? 25.00 : 0.00;
    const totalReal = subtotalGeneral + costoEnvio;

    // 6. Determinar número de pedido diario CON TRANSACCIÓN (evita race conditions)
    const pedidoCreado = await prisma.$transaction(async (tx) => {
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

      // Bloqueamos la fila del restaurante para evitar condiciones de carrera al crear pedidos simultáneos
      await tx.$queryRaw`
        SELECT id FROM restaurante WHERE id = ${restaurante_id}::uuid FOR UPDATE
      `;

      // Obtenemos el número de pedido máximo de forma segura sin usar FOR UPDATE con funciones de agregación
      const resultado = await tx.$queryRaw`
        SELECT COALESCE(MAX(numero_pedido), 0) + 1 AS siguiente
        FROM pedido
        WHERE restaurante_id = ${restaurante_id}::uuid
          AND created_at >= ${today}
      `;
      const numero_pedido = Number(resultado[0].siguiente);

      // 7. Crear Pedido dentro de la transacción
      return await tx.pedido.create({
        data: {
          restaurante_id: restaurante_id,
          cliente_id: cliente.id,
          conversacion_id: conversacion.id,
          direccion_id: direccionAsignadaId,
          estado: 'pendiente',
          tipo: datos.tipo,
          metodo_pago: datos.metodo_pago,
          numero_pedido: numero_pedido,
          subtotal: subtotalGeneral,
          costo_envio: costoEnvio,
          total: totalReal,
          pedido_detalle: {
            create: productos.map(prod => ({
              restaurante_id: restaurante_id,
              producto_id: prod.producto_id,
              cantidad: prod.cantidad,
              precio_unitario: prod.precio_unitario,
              subtotal: prod.subtotal,
              notas: prod.notas,
              pedido_detalle_modificador: {
                create: prod.modificadores.map(mod => ({
                  restaurante_id: restaurante_id,
                  producto_modificador_id: mod.producto_modificador_id,
                  nombre_historico: mod.nombre_historico,
                  precio_cobrado: mod.precio_cobrado,
                  cantidad: mod.cantidad
                }))
              }
            }))
          }
        },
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
    });

    return pedidoCreado;
  }

  /**
   * Cancela un pedido existente.
   */
  async cancelarPedido(pedidoId, motivo = null) {
    const pedido = await prisma.pedido.findUnique({
      where: { id: pedidoId }
    });

    if (!pedido) {
      throw new Error(`Pedido no encontrado: ${pedidoId}`);
    }

    if (pedido.estado === 'cancelado') {
      return pedido; // Ya cancelado
    }

    if (pedido.estado === 'entregado') {
      throw new Error('No se puede cancelar un pedido ya entregado.');
    }

    return await prisma.pedido.update({
      where: { id: pedidoId },
      data: {
        estado: 'cancelado',
        updated_at: new Date()
      }
    });
  }

  /**
   * Obtiene pedidos activos (no entregados ni cancelados) de un cliente.
   * Útil para que el bot diga "Veo que tienes un pedido en preparación..."
   */
  async obtenerPedidosActivosCliente(clienteId) {
    return await prisma.pedido.findMany({
      where: {
        cliente_id: clienteId,
        estado: {
          notIn: ['entregado', 'cancelado']
        }
      },
      include: {
        pedido_detalle: {
          include: {
            producto: true,
            pedido_detalle_modificador: true
          }
        }
      },
      orderBy: { created_at: 'desc' }
    });
  }

  /**
   * Actualiza un pedido (por si el cliente decide cambiar algo vía WhatsApp)
   */
  async actualizarPedidoDesdeWebhook(pedidoId, payload) {
    // 1. Verificamos que el pedido exista
    const pedido = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: { pedido_detalle: true }
    });

    if (!pedido) {
      const err = new Error(`Pedido no encontrado: ${pedidoId}`);
      err.code = 'RECURSO_NO_ENCONTRADO';
      throw err;
    }

    // 2. Regla de negocio: solo pedidos pendientes (o confirmados según reglas, aquí usamos pendiente)
    if (pedido.estado !== 'pendiente' && pedido.estado !== 'confirmado') {
      const err = new Error('Solo se pueden modificar pedidos en estado pendiente o confirmado');
      err.code = 'TRANSICION_INVALIDA';
      throw err;
    }

    const { datos } = payload;
    if (!datos) {
      throw new Error('Falta el objeto datos en el payload');
    }

    // Preparar lo que se va a actualizar
    const updateData = {};
    if (datos.tipo && TIPOS_VALIDOS.includes(datos.tipo)) updateData.tipo = datos.tipo;
    if (datos.metodo_pago && METODOS_PAGO_VALIDOS.includes(datos.metodo_pago)) updateData.metodo_pago = datos.metodo_pago;

    return await prisma.$transaction(async (tx) => {
      let subtotalGeneral = pedido.subtotal;
      let costoEnvio = pedido.costo_envio;

      // Si cambió el tipo de pedido, recalcular costo de envío
      const nuevoTipo = updateData.tipo || pedido.tipo;
      if (nuevoTipo === 'delivery') {
        costoEnvio = 25.00; // Podría venir de config
        updateData.costo_envio = costoEnvio;
      } else if (nuevoTipo === 'recoger') {
        costoEnvio = 0.00;
        updateData.costo_envio = costoEnvio;
      }

      // Si vienen nuevos productos, reemplazamos todos los detalles anteriores
      if (datos.productos && datos.productos.length > 0) {
        const { productos: productosValidados, subtotalGeneral: nuevoSubtotal } = await productosService.procesarProductosDelPedido(
          pedido.restaurante_id,
          datos.productos
        );
        subtotalGeneral = nuevoSubtotal;
        updateData.subtotal = subtotalGeneral;

        // Borrar todos los detalles (en cascada borrará los modificadores)
        await tx.pedido_detalle.deleteMany({
          where: { pedido_id: pedidoId }
        });

        // Crear nuevos detalles
        updateData.pedido_detalle = {
          create: productosValidados.map(prod => ({
            restaurante_id: pedido.restaurante_id,
            producto_id: prod.producto_id,
            cantidad: prod.cantidad,
            precio_unitario: prod.precio_unitario,
            subtotal: prod.subtotal,
            notas: prod.notas,
            pedido_detalle_modificador: {
              create: prod.modificadores.map(mod => ({
                restaurante_id: pedido.restaurante_id,
                producto_modificador_id: mod.producto_modificador_id,
                nombre_historico: mod.nombre_historico,
                precio_cobrado: mod.precio_cobrado,
                cantidad: mod.cantidad
              }))
            }
          }))
        };
      }

      updateData.total = Number(subtotalGeneral) + Number(costoEnvio);
      updateData.updated_at = new Date();

      return await tx.pedido.update({
        where: { id: pedidoId },
        data: updateData,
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
    });
  }
}

module.exports = new PedidosN8nService();
