import React from 'react';

export default function FigmaReportSummary({ report }) {
  return (
    <div className="card">
      <h2>Figma Report</h2>
      <p><strong>{report.fileName}</strong> (last modified {new Date(report.lastModified).toLocaleString()})</p>
      <div className="stat-grid">
        <div className="stat"><span>{report.summary.totalTextNodes}</span>Text nodes</div>
        <div className="stat"><span>{report.summary.totalImageNodes}</span>Image/vector nodes</div>
        <div className="stat"><span>{report.summary.totalFrames}</span>Frames</div>
        <div className="stat"><span>{report.summary.uniqueColors}</span>Unique colors</div>
      </div>
      <details>
        <summary>View raw text nodes ({report.textNodes.length})</summary>
        <ul className="raw-list">
          {report.textNodes.slice(0, 50).map((t) => (
            <li key={t.id}>
              <code>{t.path}</code>: "{t.content.slice(0, 60)}" — {t.fontFamily} {t.fontSize}px {t.color}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
