const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

// GET /api/restaurants — list all
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT r.*, u.firstname, u.lastname
      FROM restaurant r
      JOIN user_account u ON r.userid = u.userid
      ORDER BY r.rating DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/restaurants/:id — single restaurant + its menu
router.get('/:id', async (req, res) => {
  try {
    const [[restaurant]] = await db.execute(
      'SELECT r.*, u.firstname FROM restaurant r JOIN user_account u ON r.userid=u.userid WHERE r.restaurant_id=?',
      [req.params.id]
    );
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    const [menu] = await db.execute(
      'SELECT * FROM food_item WHERE restaurant_id=? AND availability=1',
      [req.params.id]
    );
    res.json({ success: true, data: { ...restaurant, menu } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/restaurants/:id/menu — add food item (restaurant only)
router.post('/:id/menu', authMiddleware, roleMiddleware('restaurant'), async (req, res) => {
  const { name, price, category } = req.body;
  try {
    const [result] = await db.execute(
      'INSERT INTO food_item (restaurant_id, name, price, category) VALUES (?,?,?,?)',
      [req.params.id, name, price, category]
    );
    res.status(201).json({ success: true, food_id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/restaurants/menu/:food_id — update food item
router.patch('/menu/:food_id', authMiddleware, roleMiddleware('restaurant'), async (req, res) => {
  const { name, price, category, availability } = req.body;
  try {
    await db.execute(
      'UPDATE food_item SET name=COALESCE(?,name), price=COALESCE(?,price), category=COALESCE(?,category), availability=COALESCE(?,availability) WHERE food_id=?',
      [name, price, category, availability, req.params.food_id]
    );
    res.json({ success: true, message: 'Food item updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/restaurants/menu/:food_id
router.delete('/menu/:food_id', authMiddleware, roleMiddleware('restaurant'), async (req, res) => {
  try {
    await db.execute('DELETE FROM food_item WHERE food_id=?', [req.params.food_id]);
    res.json({ success: true, message: 'Food item deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;