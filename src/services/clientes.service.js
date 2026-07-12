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
      where: { cliente_id: clienteId },
      orderBy: { id: 'desc' } // Para tener un orden consistente por defecto
    });

    if (direcciones.length === 0) {
      return { direcciones: [], direccionMasUsada: null };
    }

    // 1. Si hay alguna explícitamente marcada como predeterminada, usar esa.
    const predeterminadaExplicit = direcciones.find(d => d.predeterminada === true);
    if (predeterminadaExplicit) {
      return { direcciones, direccionMasUsada: predeterminadaExplicit };
    }

    // 2. Si no, buscar la dirección con más pedidos
    const pedidos = await prisma.pedido.findMany({
      where: { cliente_id: clienteId, direccion_id: { not: null } },
      orderBy: { created_at: 'desc' }, // Ordenar por fecha para desempatar fácilmente
      select: { direccion_id: true, created_at: true }
    });

    if (pedidos.length === 0) {
      // Si no hay pedidos, devolver la última dirección insertada
      return { direcciones, direccionMasUsada: direcciones[0] };
    }

    // Conteo de pedidos por dirección
    const counts = {};
    for (const pedido of pedidos) {
      const dirId = pedido.direccion_id;
      if (!counts[dirId]) {
        counts[dirId] = { count: 0, last_used: pedido.created_at };
      }
      counts[dirId].count++;
    }

    let maxCount = -1;
    let mostUsedId = null;
    let mostUsedDate = null;

    for (const [dirId, stats] of Object.entries(counts)) {
      if (stats.count > maxCount) {
        maxCount = stats.count;
        mostUsedId = dirId;
        mostUsedDate = stats.last_used;
      } else if (stats.count === maxCount) {
        // Desempate: la última usada
        if (stats.last_used > mostUsedDate) {
          mostUsedId = dirId;
          mostUsedDate = stats.last_used;
        }
      }
    }

    let direccionMasUsada = direcciones.find(d => d.id === mostUsedId);
    
    // Fallback por si la dirección del pedido fue eliminada
    if (!direccionMasUsada) direccionMasUsada = direcciones[0];

    return { direcciones, direccionMasUsada };
  }

  /**
   * Inserta una nueva dirección si no existe una igual para este cliente.
   */
  async insertDirection(restauranteId, clienteId, data) {
    // Verificar si ya existe una dirección exacta para evitar duplicados
    const direccionExistente = await prisma.direccion.findFirst({
      where: {
        cliente_id: clienteId,
        direccion: data.direccion || "",
        referencias: data.referencias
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
        direccion: data.direccion || "",
        referencias: data.referencias,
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

