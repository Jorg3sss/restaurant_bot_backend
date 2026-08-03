#!/bin/bash
# Crear rol Cocina y usuario cocina en BD remota

# Crear rol
docker exec postgres_db psql -U admin -d bd_restaurant_bot_preproduccion <<'SQL'
INSERT INTO rol (nombre, permisos) VALUES ('Cocina', 'PEDIDOS_ONLY');
SQL

# Obtener IDs
RESTAURANTE_ID=$(docker exec postgres_db psql -U admin -d bd_restaurant_bot_preproduccion -t -A -c "SELECT id FROM restaurante LIMIT 1;")
COCINA_ROL_ID=$(docker exec postgres_db psql -U admin -d bd_restaurant_bot_preproduccion -t -A -c "SELECT id FROM rol WHERE nombre = 'Cocina' LIMIT 1;")

echo "Restaurante: $RESTAURANTE_ID"
echo "Rol Cocina ID: $COCINA_ROL_ID"

# Crear usuario cocina
docker exec postgres_db psql -U admin -d bd_restaurant_bot_preproduccion -c "INSERT INTO usuario (id, restaurante_id, nombre, usuario, contrasena, rol_id) VALUES (uuid_generate_v4(), '$RESTAURANTE_ID', 'Chef Principal', 'cocina', 'TEMP_NEEDS_HASH', $COCINA_ROL_ID);"

# Verificar
docker exec postgres_db psql -U admin -d bd_restaurant_bot_preproduccion -c "SELECT u.usuario, r.nombre as rol FROM usuario u JOIN rol r ON u.rol_id = r.id;"
