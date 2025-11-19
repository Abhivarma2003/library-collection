const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const router = express.Router();

const booksPath = path.join(__dirname, '../data/books.json');
const categoriesPath = path.join(__dirname, '../data/categories.json');

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = 'public/uploads/covers/';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'book-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'), false);
        }
    }
});

// Helper functions
const readBooks = () => {
    try {
        if (!fs.existsSync(booksPath)) {
            // Create initial books data
            const initialBooks = [
                {
                    "id": "1",
                    "title": "The Great Gatsby",
                    "author": "F. Scott Fitzgerald",
                    "isbn": "978-0-7432-7356-5",
                    "genre": "Fiction",
                    "category": "Fiction",
                    "publishedYear": 1925,
                    "description": "A classic novel of the Jazz Age",
                    "coverImage": "/images/default-book-cover.jpg",
                    "available": true,
                    "addedBy": "1",
                    "addedAt": new Date().toISOString()
                },
                {
                    "id": "2",
                    "title": "To Kill a Mockingbird",
                    "author": "Harper Lee",
                    "isbn": "978-0-06-112008-4",
                    "genre": "Fiction",
                    "category": "Fiction",
                    "publishedYear": 1960,
                    "description": "A novel about racial inequality and moral growth",
                    "coverImage": "/images/default-book-cover.jpg",
                    "available": false,
                    "addedBy": "1",
                    "addedAt": new Date().toISOString()
                }
            ];
            fs.writeFileSync(booksPath, JSON.stringify(initialBooks, null, 2));
            return initialBooks;
        }
        const data = fs.readFileSync(booksPath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading books:', error);
        return [];
    }
};

const writeBooks = (books) => {
    try {
        fs.writeFileSync(booksPath, JSON.stringify(books, null, 2));
        return true;
    } catch (error) {
        console.error('Error writing books:', error);
        return false;
    }
};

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

// Get all books with search, filter, and pagination
router.get('/', requireAuth, (req, res) => {
    let books = readBooks();
    const categories = readCategories();
    
    // Search functionality
    const searchQuery = req.query.search;
    if (searchQuery) {
        books = books.filter(book => 
            book.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            book.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
            book.genre.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }
    
    // Filter by category
    const categoryFilter = req.query.category;
    if (categoryFilter && categoryFilter !== 'all') {
        books = books.filter(book => book.genre === categoryFilter || book.category === categoryFilter);
    }
    
    // Filter by availability
    const availabilityFilter = req.query.availability;
    if (availabilityFilter && availabilityFilter !== 'all') {
        books = books.filter(book => 
            availabilityFilter === 'available' ? book.available : !book.available
        );
    }
    
    // Calculate counts
    const totalBooks = books.length;
    const availableCount = books.filter(function(book) { return book.available; }).length;
    const borrowedCount = totalBooks - availableCount;
    
    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = 6;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    
    const totalPages = Math.ceil(totalBooks / limit);
    const paginatedBooks = books.slice(startIndex, endIndex);
    
    res.render('books', { 
        books: paginatedBooks,
        categories,
        currentPage: page,
        totalPages,
        totalBooks,
        availableCount,
        borrowedCount,
        searchQuery: searchQuery || '',
        categoryFilter: categoryFilter || 'all',
        availabilityFilter: availabilityFilter || 'all',
        title: 'Library Collection',
        user: req.session.user
    });
});

// Show add book form (Admin only)
router.get('/add-book', requireAdmin, (req, res) => {
    const categories = readCategories();
    res.render('add-book', { 
        categories, 
        title: 'Add New Book',
        user: req.session.user
    });
});

// Add new book with image upload (Admin only)
router.post('/add-book', requireAdmin, upload.single('coverImage'), (req, res) => {
    try {
        const books = readBooks();
        const coverImage = req.file ? `/uploads/covers/${req.file.filename}` : '/images/default-book-cover.jpg';
        
        const newBook = {
            id: Date.now().toString(),
            title: req.body.title,
            author: req.body.author,
            isbn: req.body.isbn,
            genre: req.body.genre,
            category: req.body.category || req.body.genre,
            publishedYear: parseInt(req.body.publishedYear),
            description: req.body.description || '',
            coverImage: coverImage,
            available: true,
            addedBy: req.session.user.id,
            addedAt: new Date().toISOString()
        };
        
        books.push(newBook);
        const success = writeBooks(books);
        
        if (success) {
            req.session.message = 'Book added successfully!';
        } else {
            req.session.error = 'Failed to add book. Please try again.';
        }
        
        res.redirect('/books');
    } catch (error) {
        console.error('Error adding book:', error);
        req.session.error = 'Error adding book. Please try again.';
        res.redirect('/books/add-book');
    }
});

// Show edit book form (Admin only)
router.get('/edit-book/:id', requireAdmin, (req, res) => {
    const books = readBooks();
    const categories = readCategories();
    const book = books.find(b => b.id === req.params.id);
    
    if (!book) {
        req.session.error = 'Book not found!';
        return res.redirect('/books');
    }
    
    res.render('edit-book', { 
        book, 
        categories,
        title: 'Edit Book',
        user: req.session.user
    });
});

// Update book (Admin only)
router.post('/edit-book/:id', requireAdmin, upload.single('coverImage'), (req, res) => {
    try {
        const books = readBooks();
        const bookIndex = books.findIndex(b => b.id === req.params.id);
        
        if (bookIndex === -1) {
            req.session.error = 'Book not found!';
            return res.redirect('/books');
        }
        
        const coverImage = req.file ? `/uploads/covers/${req.file.filename}` : books[bookIndex].coverImage;
        
        books[bookIndex] = {
            ...books[bookIndex],
            title: req.body.title,
            author: req.body.author,
            isbn: req.body.isbn,
            genre: req.body.genre,
            category: req.body.category || req.body.genre,
            publishedYear: parseInt(req.body.publishedYear),
            description: req.body.description || '',
            coverImage: coverImage,
            updatedAt: new Date().toISOString()
        };
        
        const success = writeBooks(books);
        
        if (success) {
            req.session.message = 'Book updated successfully!';
        } else {
            req.session.error = 'Failed to update book. Please try again.';
        }
        
        res.redirect('/books');
    } catch (error) {
        console.error('Error updating book:', error);
        req.session.error = 'Error updating book. Please try again.';
        res.redirect(`/books/edit-book/${req.params.id}`);
    }
});

// Delete book (Admin only)
router.post('/delete-book/:id', requireAdmin, (req, res) => {
    try {
        const books = readBooks();
        const bookIndex = books.findIndex(b => b.id === req.params.id);
        
        if (bookIndex === -1) {
            req.session.error = 'Book not found!';
            return res.redirect('/books');
        }
        
        const deletedBook = books.splice(bookIndex, 1)[0];
        const success = writeBooks(books);
        
        if (success) {
            req.session.message = `Book "${deletedBook.title}" deleted successfully!`;
        } else {
            req.session.error = 'Failed to delete book. Please try again.';
        }
        
        res.redirect('/books');
    } catch (error) {
        console.error('Error deleting book:', error);
        req.session.error = 'Error deleting book. Please try again.';
        res.redirect('/books');
    }
});

// Toggle book availability (Admin only)
router.post('/toggle-availability/:id', requireAdmin, (req, res) => {
    try {
        const books = readBooks();
        const bookIndex = books.findIndex(b => b.id === req.params.id);
        
        if (bookIndex !== -1) {
            books[bookIndex].available = !books[bookIndex].available;
            const success = writeBooks(books);
            
            if (success) {
                const status = books[bookIndex].available ? 'available' : 'borrowed';
                req.session.message = `Book marked as ${status}!`;
            }
        }
        
        res.redirect('/books');
    } catch (error) {
        console.error('Error toggling availability:', error);
        req.session.error = 'Error updating book status. Please try again.';
        res.redirect('/books');
    }
});

module.exports = router;