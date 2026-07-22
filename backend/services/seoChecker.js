/**
 * Lightweight on-page SEO audit. Takes the raw HTML (already fetched by
 * Puppeteer in domExtractor) so we don't need a second network round trip.
 */
function checkSeo(html, title) {
  const checks = [];

  const titleTag = /<title>(.*?)<\/title>/is.exec(html);
  checks.push({
    name: 'Title tag present',
    pass: !!titleTag && titleTag[1].trim().length > 0,
    detail: titleTag ? titleTag[1].trim() : 'Missing <title> tag',
  });

  if (titleTag) {
    const len = titleTag[1].trim().length;
    checks.push({
      name: 'Title length (50-60 chars recommended)',
      pass: len >= 10 && len <= 65,
      detail: `${len} characters`,
    });
  }

  const metaDescMatch = /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(html);
  checks.push({
    name: 'Meta description present',
    pass: !!metaDescMatch && metaDescMatch[1].trim().length > 0,
    detail: metaDescMatch ? metaDescMatch[1].trim() : 'Missing meta description',
  });

  const viewportMatch = /<meta[^>]+name=["']viewport["']/i.test(html);
  checks.push({
    name: 'Viewport meta tag present',
    pass: viewportMatch,
    detail: viewportMatch ? 'Found' : 'Missing meta viewport tag',
  });

  const h1Matches = html.match(/<h1[\s>]/gi) || [];
  checks.push({
    name: 'Exactly one <h1> on page',
    pass: h1Matches.length === 1,
    detail: `${h1Matches.length} <h1> tag(s) found`,
  });

  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  const imgsMissingAlt = imgTags.filter((tag) => !/alt\s*=\s*["'][^"']*["']/i.test(tag) || /alt\s*=\s*["']\s*["']/i.test(tag));
  checks.push({
    name: 'All images have alt text',
    pass: imgTags.length === 0 || imgsMissingAlt.length === 0,
    detail: `${imgsMissingAlt.length} of ${imgTags.length} images missing alt text`,
  });

  const canonicalMatch = /<link[^>]+rel=["']canonical["']/i.test(html);
  checks.push({
    name: 'Canonical link present',
    pass: canonicalMatch,
    detail: canonicalMatch ? 'Found' : 'Missing <link rel="canonical">',
  });

  const ogTags = /<meta[^>]+property=["']og:/i.test(html);
  checks.push({
    name: 'Open Graph tags present',
    pass: ogTags,
    detail: ogTags ? 'Found' : 'No og: meta tags found',
  });

  const robotsMatch = /<meta[^>]+name=["']robots["'][^>]*content=["']([^"']*)["']/i.exec(html);
  const blocksIndexing = robotsMatch && /noindex/i.test(robotsMatch[1]);
  checks.push({
    name: 'Not blocked from indexing',
    pass: !blocksIndexing,
    detail: robotsMatch ? robotsMatch[1] : 'No robots meta tag (defaults to indexable)',
  });

  const passCount = checks.filter((c) => c.pass).length;

  return {
    pageTitle: title,
    score: `${passCount}/${checks.length}`,
    checks,
  };
}

module.exports = { checkSeo };
