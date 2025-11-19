const express = require('express');
const fs = require('fs');
const path = require('path');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const router = express.Router();

const categoriesPath = path.join(__dirname, '../data/categories.json');

// Helper functions
const readCategories = () => {
    try {
        if (!fs.existsSync(categoriesPath)) {
            return [];
        }
        const data = fs.readFileSync(categoriesPath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
};

const writeCategories = (categories) => {
    fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2));
};

// Initialize default categories
const initializeCategories = () => {
    const categories = readCategories();
    if (categories.length === 0) {
        const defaultCategories = [
            { id: '1', name: 'Fiction', description: 'Imaginative literature and novels' },
            { id: '2', name: 'Science Fiction', description: 'Futuristic and scientific themes' },
            { id: '3', name: 'Mystery', description: 'Crime and detective stories' },
            { id: '4', name: 'Romance', description: 'Love and relationship stories' },
            { id: '5', name: 'Biography', description: 'Life stories of real people' },
            { id: '6', name: 'History', description: 'Historical events and periods' },
            { id: '7', name: 'Science', description: 'Scientific knowledge and discoveries' },
            { id: '8', name: 'Technology', description: 'Computers and technical innovation' }
        ];
        defaultCategories.forEach(cat => categories.push(cat));
        writeCategories(categories);
        console.log('✅ Default categories initialized');
    }
};

initializeCategories();

// Get all categories
router.get('/', requireAuth, (req, res) => {
    const categories = readCategories();
    res.render('categories', { 
        categories, 
        title: 'Book Categories',
        user: req.session.user,
        error: null
    });
});

// Add new category (Admin only)
router.post('/', requireAdmin, (req, res) => {
    const { name, description } = req.body;
    const categories = readCategories();
    
    // Check if category already exists
    if (categories.find(cat => cat.name.toLowerCase() === name.toLowerCase())) {
        return res.render('categories', {
            categories,
            title: 'Book Categories',
            user: req.session.user,
            error: 'Category already exists'
        });
    }
    
    const newCategory = {
        id: Date.now().toString(),
        name,
        description: description || '',
        createdAt: new Date().toISOString()
    };
    
    categories.push(newCategory);
    writeCategories(categories);
    res.redirect('/categories');
});

// Delete category (Admin only)
router.post('/delete/:id', requireAdmin, (req, res) => {
    const categories = readCategories();
    const filteredCategories = categories.filter(cat => cat.id !== req.params.id);
    writeCategories(filteredCategories);
    res.redirect('/categories');
});

module.exports = router;