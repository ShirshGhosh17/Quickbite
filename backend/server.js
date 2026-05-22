const express = require('express');
const cors    = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/restaurants',  require('./routes/restaurants'));
app.use('/api/orders',       require('./routes/orders'));
app.use('/api/delivery',     require('./routes/delivery'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Food Ordering API is running', timestamp: new Date() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🍕 Food Ordering API running on http://localhost:${PORT}`);
});