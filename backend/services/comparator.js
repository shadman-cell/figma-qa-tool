const FONT_SIZE_TOLERANCE_PX = parseFloat(process.env.FONT_SIZE_TOLERANCE_PX || '1');
const COLOR_DISTANCE_TOLERANCE = parseFloat(process.env.COLOR_DISTANCE_TOLERANCE || '15');
const TEXT_SIMILARITY_THRESHOLD = parseFloat(process.env.TEXT_SIMILARITY_THRESHOLD || '0.85');

function normalizeText(s) {
  return (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

// Levenshtein-based similarity ratio, 0..1
function similarity(a, b) {
  a = normalizeText(a);
  b = normalizeText(b);
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  const dist = dp[m][n];
  return 1 - dist / Math.max(m, n);
}

function hexToRgb(hex) {
  if (!hex) return null;
  const clean = hex.replace('#', '');
  if (clean.length < 6) return null;
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

function colorDistance(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return Infinity;
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

function fontFamilyMatches(figmaFont, domFontFamilyStack) {
  if (!figmaFont || !domFontFamilyStack) return false;
  const domFonts = domFontFamilyStack.split(',').map((f) => f.replace(/["']/g, '').trim().toLowerCase());
  return domFonts.includes(figmaFont.trim().toLowerCase());
}

/**
 * For each Figma text node, find the best matching DOM text node (by content
 * similarity) and evaluate whether text, font family, font size and color
 * all match. Produces one result row per Figma text node.
 */
function compareText(figmaTextNodes, domTextNodes) {
  const results = [];
  const usedDomIndexes = new Set();

  for (const fNode of figmaTextNodes) {
    if (!fNode.content || !fNode.content.trim()) continue;

    let best = null;
    let bestScore = 0;
    let bestIdx = -1;

    domTextNodes.forEach((dNode, idx) => {
      if (usedDomIndexes.has(idx)) return;
      const score = similarity(fNode.content, dNode.content);
      if (score > bestScore) {
        bestScore = score;
        best = dNode;
        bestIdx = idx;
      }
    });

    if (best && bestScore >= TEXT_SIMILARITY_THRESHOLD) {
      usedDomIndexes.add(bestIdx);

      const textPass = bestScore >= 0.99;
      const fontSizePass = fNode.fontSize != null && best.fontSize != null &&
        Math.abs(fNode.fontSize - best.fontSize) <= FONT_SIZE_TOLERANCE_PX;
      const fontFamilyPass = fontFamilyMatches(fNode.fontFamily, best.fontFamily);
      const dist = colorDistance(fNode.color, best.color);
      const colorPass = dist <= COLOR_DISTANCE_TOLERANCE;

      results.push({
        figmaNode: fNode.path,
        figmaText: fNode.content,
        domSelector: best.selector,
        domQaId: best.qaId ?? null,
        domText: best.content,
        textMatch: { pass: textPass, similarity: Math.round(bestScore * 100) + '%' },
        fontFamilyMatch: { pass: fontFamilyPass, expected: fNode.fontFamily, actual: best.fontFamily },
        fontSizeMatch: { pass: fontSizePass, expected: fNode.fontSize, actual: best.fontSize },
        colorMatch: { pass: colorPass, expected: fNode.color, actual: best.color, distance: Math.round(dist) },
        overallPass: textPass && fontSizePass && fontFamilyPass && colorPass,
      });
    } else {
      results.push({
        figmaNode: fNode.path,
        figmaText: fNode.content,
        domSelector: null,
        domQaId: null,
        domText: null,
        textMatch: { pass: false, similarity: '0%' },
        fontFamilyMatch: { pass: false, expected: fNode.fontFamily, actual: null },
        fontSizeMatch: { pass: false, expected: fNode.fontSize, actual: null },
        colorMatch: { pass: false, expected: fNode.color, actual: null, distance: null },
        overallPass: false,
        note: 'No matching text found on the live page',
      });
    }
  }

  return results;
}

/**
 * Matches Figma image/vector nodes against DOM images by aspect ratio and
 * relative size, since we don't have pixel-level access to Figma's exported
 * image bytes via the file JSON alone.
 */
function compareImages(figmaImageNodes, domImageNodes) {
  const results = [];
  const usedDomIndexes = new Set();

  for (const fNode of figmaImageNodes) {
    if (!fNode.width || !fNode.height) continue;
    const figmaRatio = fNode.width / fNode.height;

    let best = null;
    let bestDiff = Infinity;
    let bestIdx = -1;

    domImageNodes.forEach((dNode, idx) => {
      if (usedDomIndexes.has(idx) || !dNode.width || !dNode.height) return;
      const domRatio = dNode.width / dNode.height;
      const diff = Math.abs(figmaRatio - domRatio);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = dNode;
        bestIdx = idx;
      }
    });

    const pass = best && bestDiff < 0.15;
    if (pass) usedDomIndexes.add(bestIdx);

    results.push({
      figmaNode: fNode.path,
      figmaSize: `${Math.round(fNode.width)}x${Math.round(fNode.height)}`,
      domSelector: best ? best.selector : null,
      domQaId: pass && best ? best.qaId ?? null : null,
      domSrc: best ? best.src : null,
      domSize: best ? `${Math.round(best.width)}x${Math.round(best.height)}` : null,
      aspectRatioMatch: !!pass,
      overallPass: !!pass,
      note: best ? null : 'No visually similar image found on the live page',
    });
  }

  return results;
}

function buildComparisonReport(figmaReport, siteData) {
  const textResults = compareText(figmaReport.textNodes, siteData.textNodes);
  const imageResults = compareImages(figmaReport.imageNodes, siteData.imageNodes);

  const textPassCount = textResults.filter((r) => r.overallPass).length;
  const imagePassCount = imageResults.filter((r) => r.overallPass).length;

  return {
    textResults,
    imageResults,
    summary: {
      textTotal: textResults.length,
      textPass: textPassCount,
      textFail: textResults.length - textPassCount,
      imageTotal: imageResults.length,
      imagePass: imagePassCount,
      imageFail: imageResults.length - imagePassCount,
    },
  };
}

module.exports = { buildComparisonReport, similarity, colorDistance };
