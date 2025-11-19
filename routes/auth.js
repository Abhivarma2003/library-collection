const express = require('express');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const router = express.Router();

const usersPath = path.join(__dirname, '../data/users.json');

// Helper functions
const readUsers = () => {
    try {
        if (!fs.existsSync(usersPath)) {
            // Create empty users file
            fs.writeFileSync(usersPath, JSON.stringify([], null, 2));
            return [];
        }
        const data = fs.readFileSync(usersPath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading users:', error);
        return [];
    }
};

const writeUsers = (users) => {
    try {
        fs.writeFileSync(usersPath, JSON.stringify(users, null, 2));
        return true;
    } catch (error) {
        console.error('Error writing users:', error);
        return false;
    }
};

// Initialize admin user if no users exist
const initializeAdmin = () => {
    const users = readUsers();
    if (users.length === 0) {
        const hashedPassword = bcrypt.hashSync('admin123', 10);
        const adminUser = {
            id: '1',
            username: 'admin',
            email: 'admin@library.com',
            password: hashedPassword,
            role: 'admin',
            createdAt: new Date().toISOString()
        };
        users.push(adminUser);
        const success = writeUsers(users);
        if (success) {
            console.log('✅ Admin user created: username=admin, password=admin123');
        } else {
            console.log('❌ Failed to create admin user');
        }
    } else {
        console.log('✅ Users file exists with', users.length, 'users');
    }
};

// Initialize admin on startup
initializeAdmin();

// Login routes
router.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/books');
    }
    res.render('auth/login', { 
        title: 'Login', 
        error: null 
    });
});

router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    
    console.log('🔐 Login attempt:', { username, passwordLength: password ? password.length : 0 });
    
    if (!username || !password) {
        return res.render('auth/login', {
            title: 'Login',
            error: 'Username and password are required'
        });
    }

    const users = readUsers();
    console.log('📊 Total users:', users.length);
    
    // Find user by username or email
    const user = users.find(u => 
        u.username === username || u.email === username
    );

    console.log('👤 Found user:', user ? { username: user.username, role: user.role } : 'No user found');

    if (!user) {
        console.log('❌ User not found');
        return res.render('auth/login', {
            title: 'Login',
            error: 'Invalid username or password'
        });
    }

    // Compare passwords
    const isPasswordValid = await bcrypt.compare(password, user.password);
    console.log('🔑 Password valid:', isPasswordValid);

    if (!isPasswordValid) {
        console.log('❌ Invalid password');
        return res.render('auth/login', {
            title: 'Login',
            error: 'Invalid username or password'
        });
    }

    // Create session
    req.session.user = {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
    };

    console.log('✅ Login successful for user:', user.username);
    
    res.redirect('/books');
});

// Register routes
router.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect('/books');
    }
    res.render('auth/register', { 
        title: 'Register', 
        error: null 
    });
});

router.post('/register', async (req, res) => {
    const { username, email, password, confirmPassword } = req.body;
    
    console.log('📝 Registration attempt:', { username, email });

    // Validation
    if (!username || !email || !password || !confirmPassword) {
        return res.render('auth/register', {
            title: 'Register',
            error: 'All fields are required'
        });
    }

    if (password !== confirmPassword) {
        return res.render('auth/register', {
            title: 'Register',
            error: 'Passwords do not match'
        });
    }

    if (password.length < 6) {
        return res.render('auth/register', {
            title: 'Register',
            error: 'Password must be at least 6 characters long'
        });
    }

    const users = readUsers();

    // Check if username already exists
    if (users.find(u => u.username === username)) {
        return res.render('auth/register', {
            title: 'Register',
            error: 'Username already exists'
        });
    }

    // Check if email already exists
    if (users.find(u => u.email === email)) {
        return res.render('auth/register', {
            title: 'Register',
            error: 'Email already exists'
        });
    }

    try {
        // Create new user
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = {
            id: Date.now().toString(),
            username,
            email,
            password: hashedPassword,
            role: 'user',
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        const success = writeUsers(users);

        if (!success) {
            throw new Error('Failed to save user');
        }

        // Auto-login after registration
        req.session.user = {
            id: newUser.id,
            username: newUser.username,
            email: newUser.email,
            role: newUser.role
        };

        console.log('✅ Registration successful for user:', username);

        res.redirect('/books');
    } catch (error) {
        console.error('❌ Registration error:', error);
        res.render('auth/register', {
            title: 'Register',
            error: 'Registration failed. Please try again.'
        });
    }
});

// Logout
router.post('/logout', (req, res) => {
    console.log('🚪 Logout for user:', req.session.user?.username);
    req.session.destroy((err) => {
        if (err) {
            console.error('❌ Logout error:', err);
        }
        res.redirect('/auth/login');
    });
});

// Debug route to check users (remove in production)
router.get('/debug', (req, res) => {
    const users = readUsers();
    res.json({
        users: users.map(u => ({ 
            id: u.id, 
            username: u.username, 
            email: u.email, 
            role: u.role,
            password: u.password.substring(0, 20) + '...' 
        })),
        total: users.length
    });
});

module.exports = router;