const PDFDocument = require('pdfkit');

const GREEN = '#1a7f37';
const RED = '#cf222e';
const GRAY = '#57606a';
const HEADER = '#0d1117';

function statusBadge(doc, pass, x, y) {
  doc
    .fontSize(9)
    .fillColor(pass ? GREEN : RED)
    .text(pass ? 'PASS' : 'FAIL', x, y, { continued: false });
}

function sectionTitle(doc, text) {
  doc.moveDown(1);
  doc.fontSize(16).fillColor(HEADER).text(text, { underline: false });
  doc.moveTo(doc.x, doc.y + 2).lineTo(545, doc.y + 2).strokeColor('#d0d7de').stroke();
  doc.moveDown(0.5);
}

function keyValueLine(doc, label, value, pass) {
  doc.fontSize(10).fillColor(GRAY).text(`${label}: `, { continued: true });
  doc.fillColor(pass === undefined ? HEADER : pass ? GREEN : RED).text(String(value));
}

function base64ToBuffer(dataUri) {
  if (!dataUri) return null;
  const base64 = dataUri.replace(/^data:image\/\w+;base64,/, '');
  return Buffer.from(base64, 'base64');
}

function addImageFitToWidth(doc, buffer, maxWidth, maxHeight) {
  if (!buffer) return;
  try {
    doc.image(buffer, { fit: [maxWidth, maxHeight], align: 'left' });
  } catch (e) {
    doc.fontSize(9).fillColor(RED).text('[Could not embed screenshot]');
  }
}

function generatePdfReport({ figmaReport, comparison, responsiveness, seo, websiteUrl, annotatedScreenshot }, outputStream) {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  doc.pipe(outputStream);

  // Cover
  doc.fontSize(24).fillColor(HEADER).text('Design QA Report', { align: 'left' });
  doc.moveDown(0.3);
  doc.fontSize(11).fillColor(GRAY).text(`Figma file: ${figmaReport.fileName}`);
  doc.text(`Website: ${websiteUrl}`);
  doc.text(`Generated: ${new Date().toLocaleString()}`);

  // Overview counts
  sectionTitle(doc, 'Summary');
  const s = comparison.summary;
  keyValueLine(doc, 'Text nodes matched', `${s.textPass}/${s.textTotal}`, s.textFail === 0);
  keyValueLine(doc, 'Image nodes matched', `${s.imagePass}/${s.imageTotal}`, s.imageFail === 0);
  keyValueLine(doc, 'SEO checks passed', seo.score, undefined);
  const respPass = responsiveness.breakpointResults.every((r) => r.pass) && responsiveness.hasViewportMeta;
  keyValueLine(doc, 'Responsiveness', respPass ? 'PASS' : 'ISSUES FOUND', respPass);

  // Annotated visual diff
  if (annotatedScreenshot) {
    doc.addPage();
    sectionTitle(doc, 'Visual Diff — Live Page');
    doc.fontSize(9).fillColor(GRAY).text('Green outline = matched element (text/font/color/image all pass). Red outline = mismatch on one or more checks.');
    doc.moveDown(0.5);
    addImageFitToWidth(doc, base64ToBuffer(annotatedScreenshot), 500, 680);
  }

  // Text comparison
  sectionTitle(doc, 'Text, Font & Color Comparison');
  comparison.textResults.forEach((r, i) => {
    if (doc.y > 700) doc.addPage();
    doc.fontSize(10).fillColor(HEADER).text(`${i + 1}. "${r.figmaText}"`.slice(0, 90), { continued: true });
    doc.fillColor(r.overallPass ? GREEN : RED).text(`  [${r.overallPass ? 'PASS' : 'FAIL'}]`);
    doc.fontSize(9).fillColor(GRAY);
    doc.text(`   Figma node: ${r.figmaNode}`);
    doc.text(`   DOM selector: ${r.domSelector || 'not found'}`);
    doc.fillColor(r.textMatch.pass ? GREEN : RED).text(`   Text match: ${r.textMatch.pass ? 'MATCH' : 'NOT MATCHING'} (similarity ${r.textMatch.similarity})`);
    doc.fillColor(r.fontFamilyMatch.pass ? GREEN : RED).text(`   Font family: ${r.fontFamilyMatch.pass ? 'MATCH' : 'NOT MATCHING'} (expected "${r.fontFamilyMatch.expected}", got "${r.fontFamilyMatch.actual}")`);
    doc.fillColor(r.fontSizeMatch.pass ? GREEN : RED).text(`   Font size: ${r.fontSizeMatch.pass ? 'MATCH' : 'NOT MATCHING'} (expected ${r.fontSizeMatch.expected}px, got ${r.fontSizeMatch.actual}px)`);
    doc.fillColor(r.colorMatch.pass ? GREEN : RED).text(`   Color: ${r.colorMatch.pass ? 'MATCH' : 'NOT MATCHING'} (expected ${r.colorMatch.expected}, got ${r.colorMatch.actual})`);
    doc.moveDown(0.4);
  });

  // Image comparison
  sectionTitle(doc, 'Image Comparison');
  if (comparison.imageResults.length === 0) {
    doc.fontSize(10).fillColor(GRAY).text('No image/vector nodes found in the Figma file.');
  }
  comparison.imageResults.forEach((r, i) => {
    if (doc.y > 700) doc.addPage();
    doc.fontSize(10).fillColor(HEADER).text(`${i + 1}. ${r.figmaNode}`, { continued: true });
    doc.fillColor(r.overallPass ? GREEN : RED).text(`  [${r.overallPass ? 'PASS' : 'FAIL'}]`);
    doc.fontSize(9).fillColor(GRAY);
    doc.text(`   Figma size: ${r.figmaSize}`);
    doc.text(`   DOM match: ${r.domSelector || 'not found'} ${r.domSize ? `(${r.domSize})` : ''}`);
    if (r.note) doc.fillColor(RED).text(`   ${r.note}`);
    doc.moveDown(0.4);
  });

  // Responsiveness
  doc.addPage();
  sectionTitle(doc, 'Responsiveness Check');
  keyValueLine(doc, 'Viewport meta tag present', responsiveness.hasViewportMeta ? 'Yes' : 'No', responsiveness.hasViewportMeta);
  doc.moveDown(0.3);
  responsiveness.breakpointResults.forEach((r) => {
    if (doc.y > 380) doc.addPage();
    doc.fontSize(10).fillColor(HEADER).text(`${r.breakpoint} (${r.width}px): `, { continued: true });
    doc.fillColor(r.pass ? GREEN : RED).text(r.pass ? 'PASS - no horizontal overflow' : 'FAIL - horizontal overflow detected');
    if (r.screenshot) {
      doc.moveDown(0.2);
      addImageFitToWidth(doc, base64ToBuffer(r.screenshot), 220, 340);
      doc.moveDown(0.5);
    }
  });

  // SEO
  sectionTitle(doc, 'SEO Check');
  doc.fontSize(11).fillColor(HEADER).text(`Score: ${seo.score}`);
  doc.moveDown(0.3);
  seo.checks.forEach((c) => {
    doc.fontSize(10).fillColor(HEADER).text(`${c.name}: `, { continued: true });
    doc.fillColor(c.pass ? GREEN : RED).text(c.pass ? 'PASS' : 'FAIL');
    doc.fontSize(9).fillColor(GRAY).text(`   ${c.detail}`);
    doc.moveDown(0.2);
  });

  doc.end();
}

module.exports = { generatePdfReport };
