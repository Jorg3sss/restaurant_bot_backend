const prisma = require('../lib/prisma');

class ClientesService {
  /**
   * Busca un cliente por teléfono y restaurante_id, si no existe lo crea.
   * Si ya existe y el nombre/apellidos son diferentes, los actualiza.
   */
  async findOrCreate(restauranteId, telefono, nombre, apellidos) {
    //buscar cliente
    let cliente = await prisma.cliente.findUnique({
      where: {
        restaurante_id_telefono: {
          restaurante_id: restauranteId,
          telefono: telefono
        }
      }
    });

    //Si no existe, se crea
    if (!cliente) {
      cliente = await prisma.cliente.create({
        data: {
          restaurante_id: restauranteId,
          telefono: telefono,
          nombre: nombre || 'Cliente Nuevo',
          apellidos: apellidos || null,
          created_at: new Date()
        }
      });
    } else {
      // Si ya existe, actualizar nombre/apellidos si vienen datos nuevos
      const necesitaActualizar =
        (nombre && nombre !== cliente.nombre) ||
        (apellidos && apellidos !== cliente.apellidos);

      if (necesitaActualizar) {
        cliente = await prisma.cliente.update({
          where: { id: cliente.id },
          data: {
            nombre: nombre || cliente.nombre,
            apellidos: apellidos || cliente.apellidos
          }
        });
      }
    }

    return cliente;
  }

  /**
   * Solo busca un cliente sin crearlo. Útil para que n8n pregunte "¿eres X?"
   */
  async getClienteByTelefono(restauranteId, telefono) {
    return await prisma.cliente.findUnique({
      where: {
        restaurante_id_telefono: {
          restaurante_id: restauranteId,
          telefono: telefono
        }
      }
    });
  }

  /**
   * Actualiza los datos de un cliente existente.
   */
  async actualizarDatosCliente(clienteId, datos) {
    return await prisma.cliente.update({
      where: { id: clienteId },
      data: {
        nombre: datos.nombre,
        apellidos: datos.apellidos
      }
    });
  }

  /**
   * Busca todas las direcciones de un usuario y determina cuál es la más usada
   * basándose en su historial de pedidos.
   */
  async findDirections(clienteId) {
    const direcciones = await prisma.direccion.findMany({
      where: { cliente_id: clienteId }
    });

    if (direcciones.length === 0) {
      return {
        direcciones: [],
        direccionMasUsada: null
      };
    }

    // Buscar en los pedidos cuál es la dirección más frecuente
    const pedidosAgrupados = await prisma.pedido.groupBy({
      by: ['direccion_id'],
      where: {
        cliente_id: clienteId,
        direccion_id: { not: null }
      },
      _count: {
        direccion_id: true
      },
      orderBy: {
        _count: {
          direccion_id: 'desc'
        }
      },
      take: 1
    });

    let direccionMasUsada = null;
    if (pedidosAgrupados.length > 0) {
      const direccionIdFrecuente = pedidosAgrupados[0].direccion_id;
      direccionMasUsada = direcciones.find(d => d.id === direccionIdFrecuente);
    } else {
      // Si tiene direcciones pero no pedidos, devolver la predeterminada o la primera
      direccionMasUsada = direcciones.find(d => d.predeterminada) || direcciones[0];
    }

    return {
      direcciones,
      direccionMasUsada
    };
  }

  /**
   * Inserta una nueva dirección si no existe una igual para este cliente.
   */
  async insertDirection(restauranteId, clienteId, data) {
    // Verificar si ya existe una dirección exacta para evitar duplicados
    const direccionExistente = await prisma.direccion.findFirst({
      where: {
        cliente_id: clienteId,
        direccion: data.direccion,
        referencias: data.referencias || null
      }
    });

    if (direccionExistente) {
      return direccionExistente;
    }

    // Si no existe, la creamos
    const nuevaDireccion = await prisma.direccion.create({
      data: {
        restaurante_id: restauranteId,
        cliente_id: clienteId,
        direccion: data.direccion,
        referencias: data.referencias || null,
        latitude: data.latitude != null ? String(data.latitude) : null,
        longitude: data.longitude != null ? String(data.longitude) : null,
        alias: data.alias || 'Casa',
        predeterminada: data.predeterminada || false
      }
    });

    return nuevaDireccion;
  }

  /**
   * Marca una dirección como predeterminada y desmarca las demás.
   */
  async marcarDireccionPredeterminada(clienteId, direccionId) {
    // Desmarcar todas las direcciones del cliente
    await prisma.direccion.updateMany({
      where: { cliente_id: clienteId },
      data: { predeterminada: false }
    });

    // Marcar la seleccionada
    return await prisma.direccion.update({
      where: { id: direccionId },
      data: { predeterminada: true }
    });
  }
}

module.exports = new ClientesService();

