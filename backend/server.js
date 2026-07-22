require('dotenv').config();
const express = require('express');
const cors = require('cors');

const figmaRoutes = require('./routes/figma');
const compareRoutes = require('./routes/compare');

const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || '*' }));
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/figma', figmaRoutes);
app.use('/api/compare', compareRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Figma QA backend listening on http://localhost:${PORT}`);
});
