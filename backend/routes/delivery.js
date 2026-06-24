const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

// GET /api/delivery/my — deliveries assigned to this partner
router.get('/my', authMiddleware, roleMiddleware('delivery_partner'), async (req, res) => {
  try {
    const [[partner]] = await db.execute(
      'SELECT delivery_partner_id FROM delivery_partner WHERE userid=?', [req.user.userid]
    );
    const [rows] = await db.execute(
      `SELECT d.*, o.total_amount, o.order_status, r.name AS restaurant_name, r.location,u.firstname, u.lastname, c.address AS  delivery_address
      FROM delivery d
      JOIN \`order\` o ON d.order_id = o.order_id
      JOIN restaurant r ON o.restaurant_id = r.restaurant_id
      JOIN customer c ON o.customer_id = c.customerid
      JOIN user_account u ON c.userid = u.userid
      WHERE d.delivery_partner_id = ?
      ORDER BY d.delivery_id DESC`,
      [partner.delivery_partner_id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/delivery/:id/status — update delivery status
router.patch('/:id/status', authMiddleware, roleMiddleware('delivery_partner'), async (req, res) => {
  const { delivery_status } = req.body;
  try {
    if (delivery_status === 'picked_up') {
      await db.execute(
        'UPDATE delivery SET delivery_status=?, pickup_time=? WHERE delivery_id=?',
        [delivery_status, new Date(), req.params.id]
      );
    } else if (delivery_status === 'delivered') {
      await db.execute(
        'UPDATE delivery SET delivery_status=?, delivery_time=? WHERE delivery_id=?',
        [delivery_status, new Date(), req.params.id]
      );
    } else {
      await db.execute(
        'UPDATE delivery SET delivery_status=? WHERE delivery_id=?',
        [delivery_status, req.params.id]
      );
    }
    res.json({ success: true, message: 'Delivery status updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/delivery/availability — toggle availability
router.patch('/availability', authMiddleware, roleMiddleware('delivery_partner'), async (req, res) => {
  const { availability_status } = req.body;
  try {
    await db.execute(
      'UPDATE delivery_partner SET availability_status=? WHERE userid=?',
      [availability_status, req.user.userid]
    );
    res.json({ success: true, message: 'Availability updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;