// RoomSync backend - main server file
require('dotenv').config({ path: __dirname + '/.env' });
const express = require('express');
const cors = require('cors');
const db = require('./src/config/db');

const app = express();

// Let the frontend call this API. FRONTEND_URL can have many URLs separated by commas.
const allowed = (process.env.FRONTEND_URL || '').split(',').map(u => u.trim()).filter(u => u !== '');
app.use(cors({ origin: allowed.length > 0 ? allowed : '*' }));
app.use(express.json());

// Routes
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/profile', require('./src/routes/profileRoutes'));
app.use('/api/rooms', require('./src/routes/roomRoutes'));
app.use('/api/room-requests', require('./src/routes/requestRoutes'));
app.use('/api/registrar', require('./src/routes/registrarRoutes'));
app.use('/api/schedule-imports', require('./src/routes/scheduleImportRoutes'));
app.use('/api/notifications', require('./src/routes/notificationRoutes'));

// Quick test if the server and database are working
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ success: true, message: 'Server and database are running.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Database is not connected.' });
  }
});

// Unknown route
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found.' });
});

// Catch errors (bad JSON, wrong file type, file too big)
app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(400).json({ success: false, message: err.message || 'Something went wrong.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`RoomSync backend running on http://localhost:${PORT}`);
});
