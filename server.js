const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Create necessary directories
const createDirectories = () => {
    const dirs = [
        'data',
        'public/uploads/covers', 
        'public/css',
        'public/js',
        'views/partials',
        'views/auth',
        'routes',
        'middleware'
    ];
    
    dirs.forEach(dir => {
        const fullPath = path.join(__dirname, dir);
        if (!fs.existsSync(fullPath)) {
            fs.mkdirSync(fullPath, { recursive: true });
            console.log(`✅ Created directory: ${dir}`);
        }
    });
};

createDirectories();

// Middleware
app.use(express.static('public'));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(session({
    secret: 'library-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Make user data and session messages available to all templates
app.use((req, res, next) => {
    res.locals.user = req.session.user;
    res.locals.message = req.session.message;
    res.locals.error = req.session.error;
    
    // Clear session messages after they're used
    req.session.message = null;
    req.session.error = null;
    
    next();
});

// Import routes
app.use('/auth', require('./routes/auth'));
app.use('/books', require('./routes/books'));
app.use('/categories', require('./routes/categories'));
app.use('/borrowing', require('./routes/borrowing'));

// Home route
app.get('/', (req, res) => {
    if (req.session.user) {
        res.redirect('/books');
    } else {
        res.redirect('/auth/login');
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📚 Library Management System Ready!`);
}).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`❌ Port ${PORT} is busy. Trying port 3001...`);
        app.listen(3001);
    }
});