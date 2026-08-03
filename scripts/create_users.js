const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('Iniciando script de creación de usuarios...');

  // 1. Obtener un restaurante existente
  const restaurante = await prisma.restaurante.findFirst();
  if (!restaurante) {
    console.error('No se encontró ningún restaurante en la BD. Por favor crea uno primero.');
    process.exit(1);
  }

  // 2. Crear los roles si no existen
  const adminRol = await prisma.rol.upsert({
    where: { id: 1 },
    update: {},
    create: {
      nombre: 'admin',
      permisos: 'ALL'
    }
  });

  const cocinaRol = await prisma.rol.upsert({
    where: { id: 2 },
    update: {},
    create: {
      nombre: 'cocina',
      permisos: 'PEDIDOS_ONLY'
    }
  });

  // 3. Crear usuario Admin
  const adminPassword = await bcrypt.hash('admin123', 10);
  await prisma.usuario.create({
    data: {
      restaurante_id: restaurante.id,
      nombre: 'Administrador',
      usuario: 'admin',
      contrasena: adminPassword,
      rol_id: adminRol.id
    }
  });

  // 4. Crear usuario Cocina
  const cocinaPassword = await bcrypt.hash('cocina123', 10);
  await prisma.usuario.create({
    data: {
      restaurante_id: restaurante.id,
      nombre: 'Chef Principal',
      usuario: 'cocina',
      contrasena: cocinaPassword,
      rol_id: cocinaRol.id
    }
  });

  console.log('Usuarios creados con éxito:');
  console.log('- Usuario: admin, Contraseña: admin123');
  console.log('- Usuario: cocina, Contraseña: cocina123');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
