const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

// POST /api/orders — place order (customer only)
router.post('/', authMiddleware, roleMiddleware('customer'), async (req, res) => {
  const { restaurant_id, items, payment_mode } = req.body;
  // items: [{ food_id, quantity }]

  if (!items || !items.length) {
    return res.status(400).json({ success: false, message: 'No items in order' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Get customer id
    const [[cust]] = await conn.execute('SELECT customerid FROM customer WHERE userid=?', [req.user.userid]);
    if (!cust) return res.status(404).json({ success: false, message: 'Customer not found' });

    // Calculate total
    const foodIds = items.map(i => i.food_id);
    const [foods] = await conn.execute(
      `SELECT food_id, price FROM food_item WHERE food_id IN (${foodIds.map(() => '?').join(',')})`,
      foodIds
    );
    const priceMap = Object.fromEntries(foods.map(f => [f.food_id, f.price]));
    const total = items.reduce((sum, i) => sum + (priceMap[i.food_id] || 0) * i.quantity, 0);

    // Create order
    const [orderResult] = await conn.execute(
      'INSERT INTO `order` (customer_id, restaurant_id, total_amount) VALUES (?,?,?)',
      [cust.customerid, restaurant_id, total]
    );
    const order_id = orderResult.insertId;

    // Insert order items
    for (const item of items) {
      await conn.execute(
        'INSERT INTO order_item (order_id, food_id, quantity, unit_price) VALUES (?,?,?,?)',
        [order_id, item.food_id, item.quantity, priceMap[item.food_id]]
      );
    }

    // Payment record
    await conn.execute(
      'INSERT INTO payment (order_id, payment_mode) VALUES (?,?)',
      [order_id, payment_mode || 'cash']
    );

    // Delivery record — assign available partner
    const [[partner]] = await conn.execute(
      "SELECT delivery_partner_id FROM delivery_partner WHERE availability_status='available' LIMIT 1"
    );
    const partnerId = partner ? partner.delivery_partner_id : null;

    await conn.execute(
      'INSERT INTO delivery (order_id, delivery_partner_id) VALUES (?,?)',
      [order_id, partnerId]
    );

    if (partnerId) {
      await conn.execute(
        "UPDATE delivery_partner SET availability_status='busy' WHERE delivery_partner_id=?",
        [partnerId]
      );
    }

    // Update total_orders for customer
    await conn.execute(
      'UPDATE customer SET total_orders = total_orders + 1 WHERE customerid=?',
      [cust.customerid]
    );

    await conn.commit();
    res.status(201).json({ success: true, order_id, total_amount: total, delivery_partner_assigned: !!partnerId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

// GET /api/orders — my orders (customer) or all (restaurant/admin)
router.get('/', authMiddleware, async (req, res) => {
  try {
    let query, params;

    if (req.user.role === 'customer') {
      const [[cust]] = await db.execute('SELECT customerid FROM customer WHERE userid=?', [req.user.userid]);
      query = `
        SELECT o.*, r.name AS restaurant_name, p.payment_status, p.payment_mode, d.delivery_status
        FROM \`order\` o
        JOIN restaurant r ON o.restaurant_id = r.restaurant_id
        LEFT JOIN payment p ON o.order_id = p.order_id
        LEFT JOIN delivery d ON o.order_id = d.order_id
        WHERE o.customer_id = ?
        ORDER BY o.created_at DESC
      `;
      params = [cust.customerid];
    } else if (req.user.role === 'restaurant') {
      const [[rest]] = await db.execute('SELECT restaurant_id FROM restaurant WHERE userid=?', [req.user.userid]);
      query = `
        SELECT o.*, c.phoneno, p.payment_status, d.delivery_status
        FROM \`order\` o
        JOIN customer c ON o.customer_id = c.customerid
        LEFT JOIN payment p ON o.order_id = p.order_id
        LEFT JOIN delivery d ON o.order_id = d.order_id
        WHERE o.restaurant_id = ?
        ORDER BY o.created_at DESC
      `;
      params = [rest.restaurant_id];
    } else {
      query = `
        SELECT o.*, r.name AS restaurant_name, p.payment_status, d.delivery_status
        FROM \`order\` o
        JOIN restaurant r ON o.restaurant_id = r.restaurant_id
        LEFT JOIN payment p ON o.order_id = p.order_id
        LEFT JOIN delivery d ON o.order_id = d.order_id
        ORDER BY o.created_at DESC
      `;
      params = [];
    }

    const [rows] = await db.execute(query, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/orders/:id — order detail with items
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const [[order]] = await db.execute(
      `SELECT o.*, r.name AS restaurant_name, p.payment_mode, p.payment_status, p.payment_date,
              d.delivery_status, d.pickup_time, d.delivery_time,
              dp.phoneno AS partner_phone, dp.vehicle
       FROM \`order\` o
       JOIN restaurant r ON o.restaurant_id = r.restaurant_id
       LEFT JOIN payment p ON o.order_id = p.order_id
       LEFT JOIN delivery d ON o.order_id = d.order_id
       LEFT JOIN delivery_partner dp ON d.delivery_partner_id = dp.delivery_partner_id
       WHERE o.order_id = ?`,
      [req.params.id]
    );
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const [items] = await db.execute(
      `SELECT oi.*, fi.name AS food_name, fi.category
       FROM order_item oi JOIN food_item fi ON oi.food_id = fi.food_id
       WHERE oi.order_id = ?`,
      [req.params.id]
    );

    res.json({ success: true, data: { ...order, items } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/orders/:id/status — update order status (restaurant)
router.patch('/:id/status', authMiddleware, roleMiddleware('restaurant', 'delivery_partner'), async (req, res) => {
  const { order_status } = req.body;
  try {
    await db.execute('UPDATE `order` SET order_status=? WHERE order_id=?', [order_status, req.params.id]);

    // If delivered, free up delivery partner
    if (order_status === 'delivered') {
      const [[d]] = await db.execute('SELECT delivery_partner_id FROM delivery WHERE order_id=?', [req.params.id]);
      if (d?.delivery_partner_id) {
        await db.execute(
          "UPDATE delivery_partner SET availability_status='available' WHERE delivery_partner_id=?",
          [d.delivery_partner_id]
        );
        await db.execute(
          "UPDATE delivery SET delivery_status='delivered', delivery_time=NOW() WHERE order_id=?",
          [req.params.id]
        );
      }
      await db.execute("UPDATE payment SET payment_status='success' WHERE order_id=?", [req.params.id]);
    }

    res.json({ success: true, message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;