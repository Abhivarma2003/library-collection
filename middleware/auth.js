const requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/auth/login');
    }
    next();
};

const requireAdmin = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/auth/login');
    }
    
    if (req.session.user.role !== 'admin') {
        req.session.error = 'Access denied. Admin privileges required.';
        return res.redirect('/books');
    }
    next();
};

module.exports = { requireAuth, requireAdmin };