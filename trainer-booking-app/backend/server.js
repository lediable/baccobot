const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./database');
const createAuthRouter = require('./routes/auth');
const createServicesRouter = require('./routes/services');
const createBookingsRouter = require('./routes/bookings');
const createAdminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize database
const db = initDatabase();
console.log('Database inizializzato');

// Middleware
app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// API Routes
app.use('/api/auth', createAuthRouter(db));
app.use('/api/services', createServicesRouter(db));
app.use('/api/bookings', createBookingsRouter(db));
app.use('/api/admin', createAdminRouter(db));

// GET /api/trainers - lista trainer pubblica
app.get('/api/trainers', (req, res) => {
  const trainers = db.prepare(
    "SELECT id, name FROM users WHERE role = 'trainer' ORDER BY name"
  ).all();
  res.json(trainers);
});

// SPA fallback - serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
  }
});

app.listen(PORT, () => {
  console.log(`Server avviato su http://localhost:${PORT}`);
  console.log(`\nCredenziali di default:`);
  console.log(`  Admin:   admin@studio.it / admin123`);
  console.log(`  Trainer: trainer@studio.it / trainer123`);
});
