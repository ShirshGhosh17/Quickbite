const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const db      = require('../config/db');

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { firstname, lastname, email, password, role, phoneno, address, location, contact_no, vehicle } = req.body;

  if (!firstname || !lastname || !email || !password || !role) {
    return res.status(400).json({ success: false, message: 'Required fields missing' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await conn.execute(
      'INSERT INTO user_account (firstname, lastname, password, email, role) VALUES (?,?,?,?,?)',
      [firstname, lastname, hashedPassword, email, role]
    );
    const userid = result.insertId;

    if (role === 'customer') {
      await conn.execute(
        'INSERT INTO customer (userid, phoneno, address) VALUES (?,?,?)',
        [userid, phoneno || null, address || null]
      );
    } else if (role === 'restaurant') {
      await conn.execute(
        'INSERT INTO restaurant (userid, name, location, contact_no) VALUES (?,?,?,?)',
        [userid, firstname, location || '', contact_no || null]
      );
    } else if (role === 'delivery_partner') {
      await conn.execute(
        'INSERT INTO delivery_partner (userid, phoneno, vehicle) VALUES (?,?,?)',
        [userid, phoneno || null, vehicle || null]
      );
    }

    await conn.commit();
    res.status(201).json({ success: true, message: 'Registered successfully' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password required' });
  }

  try {
    const [rows] = await db.execute('SELECT * FROM user_account WHERE email = ?', [email]);
    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userid: user.userid, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      success: true,
      token,
      user: { userid: user.userid, firstname: user.firstname, lastname: user.lastname, role: user.role }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;