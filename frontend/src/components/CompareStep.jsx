import React, { useState } from 'react';
import { runComparison } from '../api';

export default function CompareStep({ reportId, onResultsReady }) {
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await runComparison(reportId, websiteUrl);
      onResultsReady(result, websiteUrl);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h2>Step 2 — Compare Against Live Website</h2>
      <form onSubmit={handleSubmit}>
        <label>Website URL</label>
        <input
          type="text"
          placeholder="https://example.com"
          value={websiteUrl}
          onChange={(e) => setWebsiteUrl(e.target.value)}
          required
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Crawling site & comparing…' : 'Run Comparison'}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
