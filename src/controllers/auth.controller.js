const prisma = require('../lib/prisma');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

class AuthController {
  async login(req, res) {
    try {
      const { usuario, contrasena } = req.body;

      if (!usuario || !contrasena) {
        return res.status(400).json({ ok: false, message: 'Usuario y contraseña requeridos' });
      }

      // Buscar usuario incluyendo su rol
      const user = await prisma.usuario.findFirst({
        where: { usuario },
        include: {
          rol: true
        }
      });

      if (!user) {
        return res.status(401).json({ ok: false, message: 'Credenciales inválidas' });
      }

      // Verificar contraseña
      const isMatch = await bcrypt.compare(contrasena, user.contrasena);
      if (!isMatch) {
        return res.status(401).json({ ok: false, message: 'Credenciales inválidas' });
      }

      // Generar JWT
      const secret = process.env.JWT_SECRET || 'supersecret_santo_bocado_2026';
      const payload = {
        id: user.id,
        restaurante_id: user.restaurante_id,
        nombre: user.nombre,
        usuario: user.usuario,
        rol: user.rol.nombre
      };

      const token = jwt.sign(payload, secret, { expiresIn: '12h' });

      return res.json({
        ok: true,
        token,
        usuario: payload
      });

    } catch (error) {
      console.error('[Auth Error]', error);
      return res.status(500).json({ ok: false, message: 'Error interno del servidor' });
    }
  }
}

module.exports = new AuthController();
