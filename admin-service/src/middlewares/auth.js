const jwt = require('jsonwebtoken');
const jwtConfig = require('../config/jwt');
// Note: Admin service doesn't have its own User table, it uses API composition
// But it still needs to verify tokens. For role check, it expects the 'role' in the JWT.

const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Access token required' });
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, jwtConfig.secret);
        // Admin service just trusts the token payload for its own internal mapping
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid or expired token' });
    }
};

const authorize = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Access denied' });
    next();
};

const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) return next();
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, jwtConfig.secret);
        req.user = decoded;
        next();
    } catch (error) {
        next();
    }
};

module.exports = { authenticate, authorize, optionalAuth };
