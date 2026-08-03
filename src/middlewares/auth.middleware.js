const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  // Aceptar token por header (Bear) o por query (para SSE)
  const token = req.headers['authorization'] || `Bearer ${req.query.token}`;

  if (!token || token === 'Bearer undefined') {
    return res.status(403).json({ ok: false, message: 'Se requiere un token de acceso' });
  }

  // Token comes as "Bearer <token>"
  const tokenParts = token.split(' ');
  const tokenString = tokenParts.length === 2 ? tokenParts[1] : tokenParts[0];

  try {
    const secret = process.env.JWT_SECRET || 'supersecret_santo_bocado_2026';
    const decoded = jwt.verify(tokenString, secret);
    req.user = decoded; // { id, restaurante_id, nombre, usuario, rol }
    next();
  } catch (error) {
    return res.status(401).json({ ok: false, message: 'Token inválido o expirado' });
  }
};

const checkRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.rol) {
      return res.status(403).json({ ok: false, message: 'No tienes un rol asignado' });
    }

    if (!allowedRoles.includes(req.user.rol)) {
      return res.status(403).json({ 
        ok: false, 
        message: 'No tienes los permisos necesarios para realizar esta acción' 
      });
    }

    next();
  };
};

module.exports = {
  verifyToken,
  checkRole
};
