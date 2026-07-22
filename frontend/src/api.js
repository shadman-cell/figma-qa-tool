const BASE = '/api';

async function handle(res) {
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export async function fetchFigmaReport(figmaUrl, accessToken) {
  const res = await fetch(`${BASE}/figma/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ figmaUrl, accessToken }),
  });
  return handle(res);
}

export async function runComparison(reportId, websiteUrl) {
  const res = await fetch(`${BASE}/compare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reportId, websiteUrl }),
  });
  return handle(res);
}

export function pdfDownloadUrl(resultId) {
  return `${BASE}/compare/${resultId}/pdf`;
}
