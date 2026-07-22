const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { buildFigmaReport } = require('../services/figmaService');
const reportStore = require('../store/reportStore');

const router = express.Router();

// POST /api/figma/report  { figmaUrl, accessToken }
router.post('/report', async (req, res) => {
  const { figmaUrl, accessToken } = req.body;

  if (!figmaUrl || !accessToken) {
    return res.status(400).json({ error: 'figmaUrl and accessToken are required.' });
  }

  try {
    const report = await buildFigmaReport(figmaUrl, accessToken);
    const reportId = uuidv4();
    reportStore.save(reportId, report);
    res.json({ reportId, report });
  } catch (err) {
    const status = err.response?.status;
    if (status === 403) {
      return res.status(403).json({ error: 'Figma rejected the access token (403). Check the token has file read access.' });
    }
    if (status === 404) {
      return res.status(404).json({ error: 'Figma file not found (404). Check the file URL / key.' });
    }
    if (status === 429) {
      return res.status(429).json({ error: 'Figma is rate-limiting this access token (429 Too Many Requests). Wait a minute or two before trying again — the request is already retried a few times automatically.' });
    }
    res.status(500).json({ error: err.message || 'Failed to fetch Figma file.' });
  }
});

module.exports = router;
