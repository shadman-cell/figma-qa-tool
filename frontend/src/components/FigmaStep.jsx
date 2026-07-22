import React, { useState } from 'react';
import { fetchFigmaReport } from '../api';

export default function FigmaStep({ onReportReady }) {
  const [figmaUrl, setFigmaUrl] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { reportId, report } = await fetchFigmaReport(figmaUrl, accessToken);
      onReportReady(reportId, report);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h2>Step 1 — Fetch Figma Design</h2>
      <form onSubmit={handleSubmit}>
        <label>Figma file URL</label>
        <input
          type="text"
          placeholder="https://www.figma.com/file/XXXXXXXX/My-Design"
          value={figmaUrl}
          onChange={(e) => setFigmaUrl(e.target.value)}
          required
        />
        <label>Figma access token</label>
        <input
          type="password"
          placeholder="figd_xxxxxxxxxxxxxxxxxxxx"
          value={accessToken}
          onChange={(e) => setAccessToken(e.target.value)}
          required
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Fetching Figma file…' : 'Generate Figma Report'}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
