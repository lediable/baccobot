const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'trainer_booking.db');

function initDatabase() {
  const db = new Database(DB_PATH);

  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'client' CHECK(role IN ('admin', 'trainer', 'client')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      price REAL NOT NULL,
      max_participants INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS trainer_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trainer_id INTEGER NOT NULL,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      trainer_id INTEGER NOT NULL,
      service_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed', 'cancelled', 'completed')),
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(date);
    CREATE INDEX IF NOT EXISTS idx_bookings_trainer ON bookings(trainer_id, date);
    CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings(client_id, date);
    CREATE INDEX IF NOT EXISTS idx_availability_trainer ON trainer_availability(trainer_id);
  `);

  // Seed default admin and trainer if not exist
  const adminExists = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@studio.it');
  if (!adminExists) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.prepare(`
      INSERT INTO users (email, password, name, phone, role) VALUES (?, ?, ?, ?, ?)
    `).run('admin@studio.it', hashedPassword, 'Admin Studio', '3331234567', 'admin');
  }

  const trainerExists = db.prepare('SELECT id FROM users WHERE email = ?').get('trainer@studio.it');
  if (!trainerExists) {
    const hashedPassword = bcrypt.hashSync('trainer123', 10);
    const result = db.prepare(`
      INSERT INTO users (email, password, name, phone, role) VALUES (?, ?, ?, ?, ?)
    `).run('trainer@studio.it', hashedPassword, 'Marco Rossi', '3339876543', 'trainer');

    // Default availability: Mon-Fri 8:00-20:00
    const insertAvailability = db.prepare(`
      INSERT INTO trainer_availability (trainer_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)
    `);
    for (let day = 1; day <= 5; day++) {
      insertAvailability.run(result.lastInsertRowid, day, '08:00', '20:00');
    }
    // Saturday 9:00-13:00
    insertAvailability.run(result.lastInsertRowid, 6, '09:00', '13:00');
  }

  // Seed default services if not exist
  const servicesExist = db.prepare('SELECT COUNT(*) as count FROM services').get();
  if (servicesExist.count === 0) {
    const insertService = db.prepare(`
      INSERT INTO services (name, description, duration_minutes, price, max_participants) VALUES (?, ?, ?, ?, ?)
    `);
    insertService.run('Personal Training', 'Sessione individuale di allenamento personalizzato', 60, 50.00, 1);
    insertService.run('Small Group Training', 'Allenamento in piccolo gruppo (max 4 persone)', 60, 30.00, 4);
    insertService.run('Valutazione Fitness', 'Valutazione completa della forma fisica e obiettivi', 90, 70.00, 1);
    insertService.run('Programma Alimentare', 'Consulenza nutrizionale e piano alimentare', 45, 40.00, 1);
    insertService.run('Stretching & Mobility', 'Sessione di stretching e mobilità articolare', 30, 25.00, 6);
  }

  return db;
}

module.exports = { initDatabase };
