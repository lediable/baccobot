const express = require('express');
const bcrypt = require('bcryptjs');
const { authenticateToken, requireRole } = require('../middleware');

function createAdminRouter(db) {
  const router = express.Router();

  router.use(authenticateToken);
  router.use(requireRole('admin'));

  // GET /api/admin/users - lista utenti
  router.get('/users', (req, res) => {
    const users = db.prepare(
      'SELECT id, email, name, phone, role, created_at FROM users ORDER BY created_at DESC'
    ).all();
    res.json(users);
  });

  // PUT /api/admin/users/:id/role - cambia ruolo utente
  router.put('/users/:id/role', (req, res) => {
    const { id } = req.params;
    const { role } = req.body;

    if (!['client', 'trainer', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Ruolo non valido' });
    }

    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
    res.json({ message: 'Ruolo aggiornato' });
  });

  // DELETE /api/admin/users/:id - elimina utente
  router.delete('/users/:id', (req, res) => {
    const { id } = req.params;

    if (Number(id) === req.user.id) {
      return res.status(400).json({ error: 'Non puoi eliminare te stesso' });
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ message: 'Utente eliminato' });
  });

  // GET /api/admin/trainers - lista trainer con disponibilità
  router.get('/trainers', (req, res) => {
    const trainers = db.prepare(
      "SELECT id, email, name, phone FROM users WHERE role = 'trainer' ORDER BY name"
    ).all();

    for (const trainer of trainers) {
      trainer.availability = db.prepare(
        'SELECT * FROM trainer_availability WHERE trainer_id = ? ORDER BY day_of_week'
      ).all(trainer.id);
    }

    res.json(trainers);
  });

  // PUT /api/admin/trainers/:id/availability - aggiorna disponibilità trainer
  router.put('/trainers/:id/availability', (req, res) => {
    const { id } = req.params;
    const { availability } = req.body;

    if (!Array.isArray(availability)) {
      return res.status(400).json({ error: 'Formato disponibilità non valido' });
    }

    const deleteStmt = db.prepare('DELETE FROM trainer_availability WHERE trainer_id = ?');
    const insertStmt = db.prepare(
      'INSERT INTO trainer_availability (trainer_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)'
    );

    const updateAvailability = db.transaction(() => {
      deleteStmt.run(id);
      for (const slot of availability) {
        insertStmt.run(id, slot.day_of_week, slot.start_time, slot.end_time);
      }
    });

    updateAvailability();
    res.json({ message: 'Disponibilità aggiornata' });
  });

  // POST /api/admin/trainers - crea nuovo trainer
  router.post('/trainers', (req, res) => {
    const { email, password, name, phone } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password e nome sono obbligatori' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'Email già registrata' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = db.prepare(
      "INSERT INTO users (email, password, name, phone, role) VALUES (?, ?, ?, ?, 'trainer')"
    ).run(email, hashedPassword, name, phone || null);

    res.status(201).json({
      message: 'Trainer creato',
      trainer: { id: result.lastInsertRowid, email, name, phone, role: 'trainer' }
    });
  });

  // GET /api/admin/stats - statistiche dashboard
  router.get('/stats', (req, res) => {
    const totalClients = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'client'").get().count;
    const totalTrainers = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'trainer'").get().count;
    const totalBookings = db.prepare("SELECT COUNT(*) as count FROM bookings WHERE status = 'confirmed'").get().count;
    const completedBookings = db.prepare("SELECT COUNT(*) as count FROM bookings WHERE status = 'completed'").get().count;

    const today = new Date().toISOString().split('T')[0];
    const todayBookings = db.prepare(
      "SELECT COUNT(*) as count FROM bookings WHERE date = ? AND status = 'confirmed'"
    ).get(today).count;

    const revenue = db.prepare(`
      SELECT COALESCE(SUM(s.price), 0) as total
      FROM bookings b JOIN services s ON b.service_id = s.id
      WHERE b.status IN ('confirmed', 'completed')
    `).get().total;

    const monthlyRevenue = db.prepare(`
      SELECT COALESCE(SUM(s.price), 0) as total
      FROM bookings b JOIN services s ON b.service_id = s.id
      WHERE b.status IN ('confirmed', 'completed')
      AND b.date >= date('now', 'start of month')
    `).get().total;

    res.json({
      totalClients,
      totalTrainers,
      totalBookings,
      completedBookings,
      todayBookings,
      revenue,
      monthlyRevenue
    });
  });

  return router;
}

module.exports = createAdminRouter;
