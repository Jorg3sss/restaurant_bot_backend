const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('Verificando y actualizando contraseñas de usuarios en la BD...');

  // 1. Obtener restaurante
  const restaurante = await prisma.restaurante.findFirst();
  if (!restaurante) {
    console.error('No hay restaurante.');
    process.exit(1);
  }

  // 2. Roles (Asegurar que los roles tengan el nombre correcto)
  const adminRol = await prisma.rol.upsert({
    where: { id: 1 },
    update: { nombre: 'Administrador' },
    create: { id: 1, nombre: 'Administrador', permisos: 'ALL' }
  });

  const encargadoRol = await prisma.rol.upsert({
    where: { id: 2 },
    update: { nombre: 'Encargado' },
    create: { id: 2, nombre: 'Encargado', permisos: 'ALL' }
  });

  const cocinaRol = await prisma.rol.upsert({
    where: { id: 3 },
    update: { nombre: 'Cocina' },
    create: { id: 3, nombre: 'Cocina', permisos: 'PEDIDOS_ONLY' }
  });

  // 3. Actualizar contraseñas 
  const adminPassword = await bcrypt.hash('admin123', 10);
  const adminUser = await prisma.usuario.findFirst({ where: { usuario: 'admin' } });
  if (adminUser) {
    await prisma.usuario.update({
      where: { id: adminUser.id },
      data: { contrasena: adminPassword, rol_id: adminRol.id }
    });
  } else {
    await prisma.usuario.create({
      data: { restaurante_id: restaurante.id, nombre: 'Admin', usuario: 'admin', contrasena: adminPassword, rol_id: adminRol.id }
    });
  }

  const encargadoPassword = await bcrypt.hash('encargado123', 10);
  const encargadoUser = await prisma.usuario.findFirst({ where: { usuario: 'encargado' } });
  if (encargadoUser) {
    await prisma.usuario.update({
      where: { id: encargadoUser.id },
      data: { contrasena: encargadoPassword, rol_id: encargadoRol.id }
    });
  } else {
    await prisma.usuario.create({
      data: { restaurante_id: restaurante.id, nombre: 'Encargado', usuario: 'encargado', contrasena: encargadoPassword, rol_id: encargadoRol.id }
    });
  }

  const cocinaPassword = await bcrypt.hash('cocina123', 10);
  const cocinaUser = await prisma.usuario.findFirst({ where: { usuario: 'cocina' } });
  if (cocinaUser) {
    await prisma.usuario.update({
      where: { id: cocinaUser.id },
      data: { contrasena: cocinaPassword, rol_id: cocinaRol.id }
    });
  } else {
    await prisma.usuario.create({
      data: { restaurante_id: restaurante.id, nombre: 'Cocina', usuario: 'cocina', contrasena: cocinaPassword, rol_id: cocinaRol.id }
    });
  }

  console.log('✅ Usuarios listos en la BD:');
  console.log(' - admin / admin123 (Administrador)');
  console.log(' - encargado / encargado123 (Encargado)');
  console.log(' - cocina / cocina123 (Cocina)');
}

main().catch(console.error).finally(() => prisma.$disconnect());
