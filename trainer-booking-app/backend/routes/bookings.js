const express = require('express');
const { authenticateToken, requireRole } = require('../middleware');

function createBookingsRouter(db) {
  const router = express.Router();

  // GET /api/bookings - le mie prenotazioni (client) o tutte (admin/trainer)
  router.get('/', authenticateToken, (req, res) => {
    const { status, date_from, date_to } = req.query;
    let query = '';
    const params = [];

    if (req.user.role === 'client') {
      query = `
        SELECT b.*, s.name as service_name, s.price, u.name as trainer_name
        FROM bookings b
        JOIN services s ON b.service_id = s.id
        JOIN users u ON b.trainer_id = u.id
        WHERE b.client_id = ?
      `;
      params.push(req.user.id);
    } else if (req.user.role === 'trainer') {
      query = `
        SELECT b.*, s.name as service_name, s.price, u.name as client_name, u.phone as client_phone
        FROM bookings b
        JOIN services s ON b.service_id = s.id
        JOIN users u ON b.client_id = u.id
        WHERE b.trainer_id = ?
      `;
      params.push(req.user.id);
    } else {
      query = `
        SELECT b.*, s.name as service_name, s.price,
          t.name as trainer_name, c.name as client_name, c.phone as client_phone
        FROM bookings b
        JOIN services s ON b.service_id = s.id
        JOIN users t ON b.trainer_id = t.id
        JOIN users c ON b.client_id = c.id
        WHERE 1=1
      `;
    }

    if (status) {
      query += ' AND b.status = ?';
      params.push(status);
    }
    if (date_from) {
      query += ' AND b.date >= ?';
      params.push(date_from);
    }
    if (date_to) {
      query += ' AND b.date <= ?';
      params.push(date_to);
    }

    query += ' ORDER BY b.date ASC, b.start_time ASC';

    const bookings = db.prepare(query).all(...params);
    res.json(bookings);
  });

  // GET /api/bookings/available-slots - slot disponibili per una data
  router.get('/available-slots', (req, res) => {
    const { date, service_id, trainer_id } = req.query;

    if (!date || !service_id) {
      return res.status(400).json({ error: 'Data e servizio sono obbligatori' });
    }

    const service = db.prepare('SELECT * FROM services WHERE id = ? AND active = 1').get(service_id);
    if (!service) {
      return res.status(404).json({ error: 'Servizio non trovato' });
    }

    const dateObj = new Date(date + 'T00:00:00');
    const dayOfWeek = dateObj.getDay();

    // Get trainer availability for this day
    let availabilityQuery = `
      SELECT ta.*, u.name as trainer_name, u.id as trainer_id
      FROM trainer_availability ta
      JOIN users u ON ta.trainer_id = u.id
      WHERE ta.day_of_week = ?
    `;
    const availParams = [dayOfWeek];

    if (trainer_id) {
      availabilityQuery += ' AND ta.trainer_id = ?';
      availParams.push(trainer_id);
    }

    const availabilities = db.prepare(availabilityQuery).all(...availParams);

    if (availabilities.length === 0) {
      return res.json({ slots: [], message: 'Nessuna disponibilità per questa data' });
    }

    const slots = [];

    for (const avail of availabilities) {
      // Get existing bookings for this trainer on this date
      const existingBookings = db.prepare(`
        SELECT start_time, end_time, service_id FROM bookings
        WHERE trainer_id = ? AND date = ? AND status = 'confirmed'
      `).all(avail.trainer_id, date);

      // Check participant count for group sessions
      const bookingCounts = {};
      for (const booking of existingBookings) {
        const key = `${booking.start_time}-${booking.end_time}-${booking.service_id}`;
        bookingCounts[key] = (bookingCounts[key] || 0) + 1;
      }

      // Generate time slots
      const startMinutes = timeToMinutes(avail.start_time);
      const endMinutes = timeToMinutes(avail.end_time);

      for (let t = startMinutes; t + service.duration_minutes <= endMinutes; t += 30) {
        const slotStart = minutesToTime(t);
        const slotEnd = minutesToTime(t + service.duration_minutes);

        // Check if slot conflicts with existing bookings
        const hasConflict = existingBookings.some(b => {
          const bStart = timeToMinutes(b.start_time);
          const bEnd = timeToMinutes(b.end_time);
          return t < bEnd && (t + service.duration_minutes) > bStart;
        });

        // For group services, check if max participants reached
        const slotKey = `${slotStart}-${slotEnd}-${service_id}`;
        const currentCount = bookingCounts[slotKey] || 0;

        if (!hasConflict || (service.max_participants > 1 && currentCount < service.max_participants)) {
          slots.push({
            trainer_id: avail.trainer_id,
            trainer_name: avail.trainer_name,
            start_time: slotStart,
            end_time: slotEnd,
            available_spots: service.max_participants - currentCount
          });
        }
      }
    }

    res.json({ slots, service });
  });

  // POST /api/bookings - crea prenotazione
  router.post('/', authenticateToken, (req, res) => {
    const { trainer_id, service_id, date, start_time, notes } = req.body;

    if (!trainer_id || !service_id || !date || !start_time) {
      return res.status(400).json({ error: 'Trainer, servizio, data e orario sono obbligatori' });
    }

    const service = db.prepare('SELECT * FROM services WHERE id = ? AND active = 1').get(service_id);
    if (!service) {
      return res.status(404).json({ error: 'Servizio non trovato' });
    }

    const end_time = minutesToTime(timeToMinutes(start_time) + service.duration_minutes);

    // Verify trainer availability
    const dateObj = new Date(date + 'T00:00:00');
    const dayOfWeek = dateObj.getDay();
    const availability = db.prepare(`
      SELECT * FROM trainer_availability
      WHERE trainer_id = ? AND day_of_week = ? AND start_time <= ? AND end_time >= ?
    `).get(trainer_id, dayOfWeek, start_time, end_time);

    if (!availability) {
      return res.status(400).json({ error: 'Il trainer non è disponibile in questo orario' });
    }

    // Check for conflicts
    const conflicts = db.prepare(`
      SELECT COUNT(*) as count FROM bookings
      WHERE trainer_id = ? AND date = ? AND status = 'confirmed'
      AND start_time < ? AND end_time > ?
    `).get(trainer_id, date, end_time, start_time);

    if (conflicts.count >= service.max_participants) {
      return res.status(409).json({ error: 'Questo slot non è più disponibile' });
    }

    // Check if client already has a booking at this time
    const clientConflict = db.prepare(`
      SELECT id FROM bookings
      WHERE client_id = ? AND date = ? AND status = 'confirmed'
      AND start_time < ? AND end_time > ?
    `).get(req.user.id, date, end_time, start_time);

    if (clientConflict) {
      return res.status(409).json({ error: 'Hai già una prenotazione in questo orario' });
    }

    const result = db.prepare(`
      INSERT INTO bookings (client_id, trainer_id, service_id, date, start_time, end_time, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, trainer_id, service_id, date, start_time, end_time, notes || null);

    const booking = db.prepare(`
      SELECT b.*, s.name as service_name, s.price, u.name as trainer_name
      FROM bookings b
      JOIN services s ON b.service_id = s.id
      JOIN users u ON b.trainer_id = u.id
      WHERE b.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ message: 'Prenotazione confermata!', booking });
  });

  // PUT /api/bookings/:id/cancel - cancella prenotazione
  router.put('/:id/cancel', authenticateToken, (req, res) => {
    const { id } = req.params;
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);

    if (!booking) {
      return res.status(404).json({ error: 'Prenotazione non trovata' });
    }

    // Client can only cancel their own bookings
    if (req.user.role === 'client' && booking.client_id !== req.user.id) {
      return res.status(403).json({ error: 'Non puoi cancellare questa prenotazione' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ error: 'Prenotazione già cancellata' });
    }

    db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run('cancelled', id);
    res.json({ message: 'Prenotazione cancellata' });
  });

  // PUT /api/bookings/:id/complete - segna come completata (trainer/admin)
  router.put('/:id/complete', authenticateToken, requireRole('trainer', 'admin'), (req, res) => {
    const { id } = req.params;
    db.prepare("UPDATE bookings SET status = 'completed' WHERE id = ?").run(id);
    res.json({ message: 'Prenotazione completata' });
  });

  return router;
}

function timeToMinutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

module.exports = createBookingsRouter;
