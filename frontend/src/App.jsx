import React, { useState } from 'react';
import FigmaStep from './components/FigmaStep.jsx';
import FigmaReportSummary from './components/FigmaReportSummary.jsx';
import CompareStep from './components/CompareStep.jsx';
import ResultsView from './components/ResultsView.jsx';

export default function App() {
  const [reportId, setReportId] = useState(null);
  const [figmaReport, setFigmaReport] = useState(null);
  const [result, setResult] = useState(null);
  const [websiteUrl, setWebsiteUrl] = useState(null);

  return (
    <div className="app">
      <header>
        <h1>Figma vs Website QA Tool</h1>
        <p>Fetch a Figma design, compare it against a live website, and export a pass/fail PDF report.</p>
      </header>

      <FigmaStep
        onReportReady={(id, report) => {
          setReportId(id);
          setFigmaReport(report);
          setResult(null);
        }}
      />

      {figmaReport && <FigmaReportSummary report={figmaReport} />}

      {reportId && (
        <CompareStep
          reportId={reportId}
          onResultsReady={(res, url) => {
            setResult(res);
            setWebsiteUrl(url);
          }}
        />
      )}

      {result && <ResultsView result={result} websiteUrl={websiteUrl} />}
    </div>
  );
}
