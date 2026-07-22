import React from 'react';
import { pdfDownloadUrl } from '../api';

function Badge({ pass }) {
  return <span className={`badge ${pass ? 'pass' : 'fail'}`}>{pass ? 'PASS' : 'FAIL'}</span>;
}

export default function ResultsView({ result, websiteUrl }) {
  const { resultId, comparison, responsiveness, seo, annotatedScreenshot } = result;
  const respPass = responsiveness.hasViewportMeta && responsiveness.breakpointResults.every((r) => r.pass);

  return (
    <div className="card">
      <div className="results-header">
        <h2>Results — {websiteUrl}</h2>
        <a className="button" href={pdfDownloadUrl(resultId)} target="_blank" rel="noreferrer">
          Download PDF Report
        </a>
      </div>

      <div className="stat-grid">
        <div className="stat"><span>{comparison.summary.textPass}/{comparison.summary.textTotal}</span>Text matched</div>
        <div className="stat"><span>{comparison.summary.imagePass}/{comparison.summary.imageTotal}</span>Images matched</div>
        <div className="stat"><span>{seo.score}</span>SEO checks</div>
        <div className="stat"><Badge pass={respPass} />Responsive</div>
      </div>

      {annotatedScreenshot && (
        <>
          <h3>Visual Diff</h3>
          <p className="hint">
            <span className="legend-dot pass" /> Green outline = matched (text, font, size &amp; color all pass)
            &nbsp;&nbsp;
            <span className="legend-dot fail" /> Red outline = mismatch on one or more checks
          </p>
          <div className="screenshot-wrap">
            <img src={annotatedScreenshot} alt="Annotated visual diff of the live page" />
          </div>
        </>
      )}

      <h3>Text, Font & Color Comparison</h3>
      <table>
        <thead>
          <tr>
            <th>Figma Text</th><th>Live Text</th><th>Text</th><th>Font</th><th>Size</th><th>Color</th><th>Overall</th>
          </tr>
        </thead>
        <tbody>
          {comparison.textResults.map((r, i) => (
            <tr key={i} className={r.overallPass ? '' : 'row-fail'}>
              <td>{r.figmaText}</td>
              <td>{r.domText || '—'}</td>
              <td><Badge pass={r.textMatch.pass} /></td>
              <td><Badge pass={r.fontFamilyMatch.pass} /></td>
              <td><Badge pass={r.fontSizeMatch.pass} /></td>
              <td><Badge pass={r.colorMatch.pass} /></td>
              <td><Badge pass={r.overallPass} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Image Comparison</h3>
      <table>
        <thead><tr><th>Figma Node</th><th>Figma Size</th><th>DOM Match</th><th>Result</th></tr></thead>
        <tbody>
          {comparison.imageResults.map((r, i) => (
            <tr key={i} className={r.overallPass ? '' : 'row-fail'}>
              <td>{r.figmaNode}</td>
              <td>{r.figmaSize}</td>
              <td>{r.domSelector || r.note}</td>
              <td><Badge pass={r.overallPass} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Responsiveness</h3>
      <div className="breakpoint-grid">
        {responsiveness.breakpointResults.map((r) => (
          <div className="breakpoint-card" key={r.breakpoint}>
            <div className="breakpoint-card-header">
              <strong>{r.breakpoint}</strong> <span className="dim">{r.width}px</span>
              <Badge pass={r.pass} />
            </div>
            {r.screenshot && (
              <div className="screenshot-wrap small">
                <img src={r.screenshot} alt={`${r.breakpoint} screenshot`} />
              </div>
            )}
          </div>
        ))}
      </div>
      <table>
        <thead><tr><th>Breakpoint</th><th>Width</th><th>Result</th></tr></thead>
        <tbody>
          {responsiveness.breakpointResults.map((r) => (
            <tr key={r.breakpoint} className={r.pass ? '' : 'row-fail'}>
              <td>{r.breakpoint}</td><td>{r.width}px</td><td><Badge pass={r.pass} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>SEO</h3>
      <table>
        <thead><tr><th>Check</th><th>Detail</th><th>Result</th></tr></thead>
        <tbody>
          {seo.checks.map((c) => (
            <tr key={c.name} className={c.pass ? '' : 'row-fail'}>
              <td>{c.name}</td><td>{c.detail}</td><td><Badge pass={c.pass} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
