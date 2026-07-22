const axios = require('axios');

/**
 * Extracts the Figma file key from a standard Figma file/design URL, e.g.
 * https://www.figma.com/file/ABC123/My-Design?node-id=0%3A1
 * https://www.figma.com/design/ABC123/My-Design
 */
function extractFileKey(figmaUrl) {
  const match = figmaUrl.match(/figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/);
  if (!match) {
    throw new Error('Could not extract a file key from the given Figma URL. Expected a URL like https://www.figma.com/file/<key>/<name>');
  }
  return match[1];
}

function rgbaToHex({ r, g, b, a = 1 }) {
  const to255 = (v) => Math.round(v * 255);
  const hex = [to255(r), to255(g), to255(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');
  return `#${hex}${a < 1 ? Math.round(a * 255).toString(16).padStart(2, '0') : ''}`;
}

function getFillColor(node) {
  if (!node.fills || !Array.isArray(node.fills)) return null;
  const solid = node.fills.find((f) => f.type === 'SOLID' && f.visible !== false);
  if (!solid) return null;
  return rgbaToHex({ ...solid.color, a: solid.opacity ?? solid.color.a ?? 1 });
}

/**
 * Recursively walks the Figma node tree and pulls out everything we need to
 * compare against a live website: text nodes, image/fill nodes, and basic
 * layout/frame info.
 */
function walkNode(node, path, acc) {
  const currentPath = path ? `${path} > ${node.name}` : node.name;

  if (node.type === 'TEXT') {
    const style = node.style || {};
    acc.textNodes.push({
      id: node.id,
      name: node.name,
      path: currentPath,
      content: node.characters || '',
      fontFamily: style.fontFamily || null,
      fontWeight: style.fontWeight || null,
      fontSize: style.fontSize || null,
      lineHeightPx: style.lineHeightPx || null,
      letterSpacing: style.letterSpacing || null,
      textAlign: style.textAlignHorizontal || null,
      color: getFillColor(node),
    });
  }

  const isImageFill =
    node.fills &&
    Array.isArray(node.fills) &&
    node.fills.some((f) => f.type === 'IMAGE' && f.visible !== false);

  if (isImageFill || node.type === 'VECTOR' || (node.type === 'RECTANGLE' && isImageFill)) {
    acc.imageNodes.push({
      id: node.id,
      name: node.name,
      path: currentPath,
      type: node.type,
      width: node.absoluteBoundingBox ? node.absoluteBoundingBox.width : null,
      height: node.absoluteBoundingBox ? node.absoluteBoundingBox.height : null,
    });
  }

  if (node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'INSTANCE') {
    acc.frames.push({
      id: node.id,
      name: node.name,
      path: currentPath,
      width: node.absoluteBoundingBox ? node.absoluteBoundingBox.width : null,
      height: node.absoluteBoundingBox ? node.absoluteBoundingBox.height : null,
    });
  }

  const fillColor = getFillColor(node);
  if (fillColor && node.type !== 'TEXT') {
    acc.colors.add(fillColor);
  }

  if (node.children) {
    for (const child of node.children) {
      walkNode(child, currentPath, acc);
    }
  }
}

async function fetchFigmaFile(fileKey, accessToken, attempt = 1) {
  try {
    const response = await axios.get(`https://api.figma.com/v1/files/${fileKey}`, {
      headers: { 'X-Figma-Token': accessToken },
      timeout: 30000,
    });
    return response.data;
  } catch (err) {
    if (err.response?.status === 429 && attempt <= 3) {
      // Figma sends a Retry-After header (seconds). Fall back to exponential backoff if absent.
      const retryAfterHeader = err.response.headers['retry-after'];
      const waitMs = retryAfterHeader ? Number(retryAfterHeader) * 1000 : attempt * 2000;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      return fetchFigmaFile(fileKey, accessToken, attempt + 1);
    }
    throw err;
  }
}

async function buildFigmaReport(figmaUrl, accessToken) {
  const fileKey = extractFileKey(figmaUrl);
  const fileData = await fetchFigmaFile(fileKey, accessToken);

  const acc = { textNodes: [], imageNodes: [], frames: [], colors: new Set() };
  for (const page of fileData.document.children) {
    walkNode(page, '', acc);
  }

  return {
    fileKey,
    fileName: fileData.name,
    lastModified: fileData.lastModified,
    version: fileData.version,
    summary: {
      totalTextNodes: acc.textNodes.length,
      totalImageNodes: acc.imageNodes.length,
      totalFrames: acc.frames.length,
      uniqueColors: acc.colors.size,
    },
    textNodes: acc.textNodes,
    imageNodes: acc.imageNodes,
    frames: acc.frames,
    colors: Array.from(acc.colors),
  };
}

module.exports = { extractFileKey, buildFigmaReport, fetchFigmaFile };
