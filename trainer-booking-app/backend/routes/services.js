const express = require('express');
const { authenticateToken, requireRole } = require('../middleware');

function createServicesRouter(db) {
  const router = express.Router();

  // GET /api/services - lista servizi (pubblico)
  router.get('/', (req, res) => {
    const services = db.prepare('SELECT * FROM services WHERE active = 1 ORDER BY name').all();
    res.json(services);
  });

  // GET /api/services/all - tutti i servizi inclusi inattivi (admin)
  router.get('/all', authenticateToken, requireRole('admin'), (req, res) => {
    const services = db.prepare('SELECT * FROM services ORDER BY name').all();
    res.json(services);
  });

  // POST /api/services - crea servizio (admin)
  router.post('/', authenticateToken, requireRole('admin'), (req, res) => {
    const { name, description, duration_minutes, price, max_participants } = req.body;

    if (!name || !duration_minutes || price == null) {
      return res.status(400).json({ error: 'Nome, durata e prezzo sono obbligatori' });
    }

    const result = db.prepare(
      'INSERT INTO services (name, description, duration_minutes, price, max_participants) VALUES (?, ?, ?, ?, ?)'
    ).run(name, description || '', duration_minutes, price, max_participants || 1);

    const service = db.prepare('SELECT * FROM services WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(service);
  });

  // PUT /api/services/:id - aggiorna servizio (admin)
  router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
    const { name, description, duration_minutes, price, max_participants, active } = req.body;
    const { id } = req.params;

    const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Servizio non trovato' });
    }

    db.prepare(`
      UPDATE services SET name = ?, description = ?, duration_minutes = ?, price = ?, max_participants = ?, active = ?
      WHERE id = ?
    `).run(
      name || existing.name,
      description !== undefined ? description : existing.description,
      duration_minutes || existing.duration_minutes,
      price != null ? price : existing.price,
      max_participants || existing.max_participants,
      active != null ? active : existing.active,
      id
    );

    const service = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
    res.json(service);
  });

  // DELETE /api/services/:id - elimina servizio (admin)
  router.delete('/:id', authenticateToken, requireRole('admin'), (req, res) => {
    const { id } = req.params;
    db.prepare('UPDATE services SET active = 0 WHERE id = ?').run(id);
    res.json({ message: 'Servizio disattivato' });
  });

  return router;
}

module.exports = createServicesRouter;
