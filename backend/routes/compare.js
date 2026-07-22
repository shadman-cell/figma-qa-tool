const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { runAudit } = require('../services/domExtractor');
const { generatePdfReport } = require('../services/pdfReport');
const reportStore = require('../store/reportStore');

const router = express.Router();

// POST /api/compare  { reportId, websiteUrl }
// Runs the full pipeline and returns JSON + a resultId you can fetch a PDF for.
router.post('/', async (req, res) => {
  const { reportId, websiteUrl } = req.body;

  if (!reportId || !websiteUrl) {
    return res.status(400).json({ error: 'reportId and websiteUrl are required.' });
  }

  const figmaReport = reportStore.get(reportId);
  if (!figmaReport) {
    return res.status(404).json({ error: 'Unknown reportId. Generate a Figma report first via /api/figma/report.' });
  }

  try {
    const { comparison, seo, responsiveness, annotatedScreenshot } = await runAudit(websiteUrl, figmaReport);

    const resultId = uuidv4();
    const fullResult = { figmaReport, comparison, responsiveness, seo, annotatedScreenshot, websiteUrl };
    reportStore.save(resultId, fullResult);

    res.json({
      resultId,
      comparison,
      responsiveness,
      seo,
      annotatedScreenshot,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to compare against the live website.' });
  }
});

// GET /api/compare/:resultId/pdf - streams the PDF report
router.get('/:resultId/pdf', (req, res) => {
  const result = reportStore.get(req.params.resultId);
  if (!result) {
    return res.status(404).json({ error: 'Unknown resultId.' });
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="design-qa-report.pdf"');
  generatePdfReport(result, res);
});

module.exports = router;
