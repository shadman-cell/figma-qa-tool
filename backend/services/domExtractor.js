const puppeteer = require('puppeteer');
const { buildComparisonReport } = require('./comparator');
const { checkSeo } = require('./seoChecker');

const LAUNCH_OPTS = {
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
  ...(process.env.PUPPETEER_EXECUTABLE_PATH ? { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH } : {}),
};

/**
 * Runs inside the browser page context. Walks visible DOM elements, tags each
 * one with a stable data-qa-audit-id attribute (so we can re-select it later
 * for outlining/screenshots), and pulls out text + computed style + images.
 */
function domWalkerScript() {
  function rgbToHex(rgbString) {
    const match = rgbString.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!match) return rgbString;
    const [, r, g, b] = match;
    const hex = [r, g, b].map((v) => Number(v).toString(16).padStart(2, '0')).join('');
    return `#${hex}`;
  }

  const textNodes = [];
  const imageNodes = [];
  const seenText = new Set();
  let qaCounter = 0;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  let el = walker.currentNode;

  while (el) {
    const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    const visible = rect && rect.width > 0 && rect.height > 0;

    if (visible) {
      const directText = Array.from(el.childNodes)
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .join(' ')
        .trim();

      if (directText && !seenText.has(el)) {
        seenText.add(el);
        const cs = window.getComputedStyle(el);
        const qaId = qaCounter++;
        el.setAttribute('data-qa-audit-id', String(qaId));
        textNodes.push({
          qaId,
          selector: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ''),
          content: directText,
          fontFamily: cs.fontFamily,
          fontSize: parseFloat(cs.fontSize),
          fontWeight: cs.fontWeight,
          color: rgbToHex(cs.color),
        });
      }

      if (el.tagName === 'IMG' && el.src) {
        const qaId = qaCounter++;
        el.setAttribute('data-qa-audit-id', String(qaId));
        imageNodes.push({
          qaId,
          selector: 'img' + (el.id ? `#${el.id}` : ''),
          src: el.src,
          alt: el.alt || '',
          width: rect.width,
          height: rect.height,
        });
      } else {
        const bg = window.getComputedStyle(el).backgroundImage;
        if (bg && bg !== 'none') {
          const qaId = qaCounter++;
          el.setAttribute('data-qa-audit-id', String(qaId));
          imageNodes.push({
            qaId,
            selector: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ''),
            src: bg.replace(/^url\(["']?/, '').replace(/["']?\)$/, ''),
            alt: '',
            width: rect.width,
            height: rect.height,
          });
        }
      }
    }

    el = walker.nextNode();
  }

  return { textNodes, imageNodes };
}

/**
 * Full pipeline for one website audit:
 *  1. Load the page, tag + extract text/image data.
 *  2. Run the Figma vs DOM comparison.
 *  3. Outline matched elements (green=pass, red=fail) directly in that same
 *     DOM and take one full-page annotated screenshot.
 *  4. Reload at mobile/tablet/desktop widths, check for horizontal overflow,
 *     and take a full-page screenshot with a pass/fail banner at each width.
 *  5. Run the on-page SEO checks against the fetched HTML.
 */
async function runAudit(url, figmaReport) {
  const browser = await puppeteer.launch(LAUNCH_OPTS);

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });

    const { textNodes, imageNodes } = await page.evaluate(domWalkerScript);
    const html = await page.content();
    const title = await page.title();
    const hasViewportMeta = await page.evaluate(() => !!document.querySelector('meta[name="viewport"]'));

    const comparison = buildComparisonReport(figmaReport, { textNodes, imageNodes });

    const annotationItems = [
      ...comparison.textResults.filter((r) => r.domQaId != null).map((r) => ({ qaId: r.domQaId, pass: r.overallPass })),
      ...comparison.imageResults.filter((r) => r.domQaId != null).map((r) => ({ qaId: r.domQaId, pass: r.overallPass })),
    ];

    await page.evaluate((items) => {
      items.forEach(({ qaId, pass }) => {
        const el = document.querySelector(`[data-qa-audit-id="${qaId}"]`);
        if (el) {
          el.style.outline = pass ? '3px solid #16a34a' : '3px solid #dc2626';
          el.style.outlineOffset = '1px';
          el.style.boxShadow = pass ? '0 0 0 1px #16a34a inset' : '0 0 0 1px #dc2626 inset';
        }
      });
    }, annotationItems);

    const annotatedScreenshotBuffer = await page.screenshot({ fullPage: true });
    const annotatedScreenshot = `data:image/png;base64,${annotatedScreenshotBuffer.toString('base64')}`;

    await page.close();

    const seo = checkSeo(html, title);
    const responsiveness = await runResponsivenessCheck(browser, url, hasViewportMeta);

    return { comparison, seo, responsiveness, annotatedScreenshot };
  } finally {
    await browser.close();
  }
}

async function runResponsivenessCheck(browser, url, hasViewportMeta) {
  const breakpoints = [
    { name: 'mobile', width: 375, height: 812 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 },
  ];

  const breakpointResults = [];

  for (const bp of breakpoints) {
    const page = await browser.newPage();
    await page.setViewport({ width: bp.width, height: bp.height });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 300));

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 5);

    await page.evaluate((isOverflow) => {
      const banner = document.createElement('div');
      banner.textContent = isOverflow
        ? 'Horizontal overflow detected at this width'
        : 'No horizontal overflow at this width';
      banner.style.cssText = `background:${isOverflow ? '#dc2626' : '#16a34a'};color:#fff;padding:8px 12px;font:bold 13px -apple-system,sans-serif;position:relative;z-index:999999;`;
      document.body.insertBefore(banner, document.body.firstChild);
    }, overflow);

    const shotBuffer = await page.screenshot({ fullPage: true });

    breakpointResults.push({
      breakpoint: bp.name,
      width: bp.width,
      horizontalOverflow: overflow,
      pass: !overflow,
      screenshot: `data:image/png;base64,${shotBuffer.toString('base64')}`,
    });

    await page.close();
  }

  return { hasViewportMeta, breakpointResults };
}

module.exports = { runAudit };
