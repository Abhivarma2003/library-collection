const express = require('express');
const fs = require('fs');
const path = require('path');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const router = express.Router();

const borrowingPath = path.join(__dirname, '../data/borrowing-history.json');
const booksPath = path.join(__dirname, '../data/books.json');

// Helper functions
const readBorrowingHistory = () => {
    try {
        if (!fs.existsSync(borrowingPath)) {
            return [];
        }
        const data = fs.readFileSync(borrowingPath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
};

const writeBorrowingHistory = (history) => {
    fs.writeFileSync(borrowingPath, JSON.stringify(history, null, 2));
};

const readBooks = () => {
    try {
        if (!fs.existsSync(booksPath)) {
            return [];
        }
        const data = fs.readFileSync(booksPath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
};

const writeBooks = (books) => {
    fs.writeFileSync(booksPath, JSON.stringify(books, null, 2));
};

// Get borrowing history
router.get('/', requireAuth, (req, res) => {
    const history = readBorrowingHistory();
    const books = readBooks();
    
    let userHistory;
    if (req.session.user.role === 'admin') {
        // Admin sees all history
        userHistory = history.map(record => {
            const book = books.find(b => b.id === record.bookId);
            return { ...record, book };
        });
    } else {
        // Users see only their history
        userHistory = history
            .filter(record => record.userId === req.session.user.id)
            .map(record => {
                const book = books.find(b => b.id === record.bookId);
                return { ...record, book };
            });
    }
    
    res.render('borrowing-history', { 
        history: userHistory, 
        title: 'Borrowing History',
        user: req.session.user
    });
});

// Borrow a book
router.post('/borrow/:bookId', requireAuth, (req, res) => {
    const books = readBooks();
    const history = readBorrowingHistory();
    const bookIndex = books.findIndex(b => b.id === req.params.bookId);
    
    if (bookIndex === -1 || !books[bookIndex].available) {
        return res.redirect('/books');
    }
    
    // Update book availability
    books[bookIndex].available = false;
    writeBooks(books);
    
    // Add to borrowing history
    const borrowRecord = {
        id: Date.now().toString(),
        bookId: req.params.bookId,
        userId: req.session.user.id,
        userName: req.session.user.username,
        borrowDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), // 14 days
        returnDate: null,
        status: 'borrowed'
    };
    
    history.push(borrowRecord);
    writeBorrowingHistory(history);
    
    res.redirect('/books');
});

// Return a book
router.post('/return/:id', requireAuth, (req, res) => {
    const books = readBooks();
    const history = readBorrowingHistory();
    const recordIndex = history.findIndex(record => record.id === req.params.id);
    
    if (recordIndex === -1) {
        return res.redirect('/borrowing');
    }
    
    const record = history[recordIndex];
    
    // Update borrowing record
    history[recordIndex] = {
        ...record,
        returnDate: new Date().toISOString(),
        status: 'returned'
    };
    writeBorrowingHistory(history);
    
    // Update book availability
    const bookIndex = books.findIndex(b => b.id === record.bookId);
    if (bookIndex !== -1) {
        books[bookIndex].available = true;
        writeBooks(books);
    }
    
    res.redirect('/borrowing');
});

module.exports = router;