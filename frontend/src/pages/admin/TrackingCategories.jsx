import { useState } from 'react';

const LINE_PATTERN = /^(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.+?)\s+(\d{4}\.\d{2}\.\d{2})\s+(\d+)\s+(-?\d*\.?\d+)(?:\s+(.*))?$/;

const formatNumber = (value) => {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3
  });
};

const escapeHtml = (value) => {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const parseInput = (input) => {
  const entries = [];
  const errors = [];
  let skipped = 0;

  input.split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (!/^\d/.test(trimmed)) {
      skipped += 1;
      return;
    }

    const match = LINE_PATTERN.exec(trimmed);
    if (!match) {
      errors.push({ lineNumber: index + 1, line: trimmed });
      return;
    }

    const [
      ,
      rowNumber,
      customer,
      company,
      carrier,
      tracking,
      item,
      date,
      quantity,
      cbm,
      remark
    ] = match;

    entries.push({
      rowNumber: Number(rowNumber),
      customer,
      company,
      carrier,
      tracking,
      item: item.trim(),
      date,
      quantity: Number(quantity),
      cbm: Number(cbm),
      remark: remark ? remark.trim() : ''
    });
  });

  return { entries, errors, skipped };
};

const groupByCategory = (entries) => {
  const grouped = new Map();

  entries.forEach((entry) => {
    const key = entry.item;
    if (!grouped.has(key)) {
      grouped.set(key, {
        category: key,
        entries: [],
        totalCbm: 0,
        totalQty: 0
      });
    }

    const category = grouped.get(key);
    category.entries.push(entry);
    category.totalCbm += entry.cbm;
    category.totalQty += entry.quantity;
  });

  return Array.from(grouped.values()).sort((a, b) => {
    if (b.totalCbm !== a.totalCbm) return b.totalCbm - a.totalCbm;
    return a.category.localeCompare(b.category);
  });
};

const TrackingCategories = () => {
  const [rawInput, setRawInput] = useState('');
  const [results, setResults] = useState(null);

  const totals = results
    ? results.entries.reduce(
        (acc, entry) => {
          acc.cbm += entry.cbm;
          acc.qty += entry.quantity;
          return acc;
        },
        { cbm: 0, qty: 0 }
      )
    : { cbm: 0, qty: 0 };

  const handleParse = () => {
    const { entries, errors, skipped } = parseInput(rawInput);
    const categories = groupByCategory(entries);
    setResults({ entries, errors, skipped, categories });
  };

  const handleExportPdf = () => {
    if (!results) return;
    const reportWindow = window.open('', '_blank', 'noopener,noreferrer');
    if (!reportWindow) {
      alert('Popup blocked. Please allow popups to export the PDF report.');
      return;
    }

    const rowsHtml = results.categories
      .map((category) => {
        const trackingLines = category.entries
          .map((entry) => {
            const remark = entry.remark ? ` (${escapeHtml(entry.remark)})` : '';
            const qtyLabel = entry.quantity > 1 ? ` x${entry.quantity}` : '';
            return `
              <li>
                <span class="mono">${escapeHtml(entry.tracking)}</span>
                <span class="muted">•</span>
                ${escapeHtml(formatNumber(entry.cbm))} CBM${qtyLabel}${remark}
              </li>
            `;
          })
          .join('');

        return `
          <tr>
            <td class="category">${escapeHtml(category.category)}</td>
            <td>
              <ul class="tracking-list">
                ${trackingLines}
              </ul>
            </td>
            <td class="number">${escapeHtml(formatNumber(category.totalCbm))}</td>
            <td class="number">${escapeHtml(formatNumber(category.totalQty))}</td>
            <td class="number">${escapeHtml(category.entries.length)}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Tracking Categories Report</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              color: #111827;
              padding: 24px;
            }
            h1 {
              font-size: 20px;
              margin-bottom: 4px;
            }
            .subtitle {
              font-size: 12px;
              color: #6b7280;
              margin-bottom: 16px;
            }
            .summary {
              display: grid;
              grid-template-columns: repeat(3, minmax(0, 1fr));
              gap: 12px;
              margin-bottom: 16px;
              font-size: 12px;
            }
            .summary div {
              border: 1px solid #e5e7eb;
              padding: 10px;
              border-radius: 6px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 12px;
            }
            th, td {
              border: 1px solid #e5e7eb;
              padding: 8px;
              vertical-align: top;
            }
            th {
              background: #f3f4f6;
              text-align: left;
            }
            .category {
              font-weight: 600;
              white-space: nowrap;
            }
            .tracking-list {
              margin: 0;
              padding-left: 16px;
            }
            .tracking-list li {
              margin-bottom: 4px;
            }
            .mono {
              font-family: "Courier New", monospace;
            }
            .muted {
              color: #9ca3af;
              margin: 0 6px;
            }
            .number {
              text-align: right;
              white-space: nowrap;
            }
            @media print {
              body {
                padding: 0;
              }
              .summary {
                grid-template-columns: repeat(3, minmax(0, 1fr));
              }
            }
          </style>
        </head>
        <body>
          <h1>Tracking Categories Report</h1>
          <div class="subtitle">Generated ${escapeHtml(new Date().toLocaleString('en-US'))}</div>
          <div class="summary">
            <div>
              <div class="muted">Total entries</div>
              <div><strong>${escapeHtml(results.entries.length)}</strong></div>
            </div>
            <div>
              <div class="muted">Total CBM</div>
              <div><strong>${escapeHtml(formatNumber(totals.cbm))}</strong></div>
            </div>
            <div>
              <div class="muted">Total Qty</div>
              <div><strong>${escapeHtml(formatNumber(totals.qty))}</strong></div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Trackings</th>
                <th>Total CBM</th>
                <th>Total Qty</th>
                <th>Entries</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </body>
      </html>
    `;

    reportWindow.document.open();
    reportWindow.document.write(html);
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.onload = () => {
      reportWindow.print();
    };
  };

  const handleClear = () => {
    setRawInput('');
    setResults(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900">Tracking Categories</h2>
        <p className="text-gray-600 mt-1">
          Paste shipment rows to group tracking numbers by category and CBM.
        </p>
      </div>

      <div className="card space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Raw shipment list</h3>
            <p className="text-sm text-gray-500">
              Expected columns: index, customer, company, carrier, tracking, item,
              date (YYYY.MM.DD), qty, cbm, remark (optional).
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={handleParse} className="btn-primary">
              Parse
            </button>
            <button type="button" onClick={handleClear} className="btn-secondary">
              Clear
            </button>
          </div>
        </div>
        <textarea
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder="1 Customer MCCargo Carrier TRK123 ItemName 2025.12.26 1 0.035"
          className="input-field h-64 font-mono text-sm"
        />
      </div>

      {results && (
        <div className="space-y-6">
          <div className="card">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm flex-1">
                <div>
                  <p className="text-gray-500">Parsed entries</p>
                  <p className="text-xl font-semibold text-gray-900">{results.entries.length}</p>
                </div>
                <div>
                  <p className="text-gray-500">Categories</p>
                  <p className="text-xl font-semibold text-gray-900">{results.categories.length}</p>
                </div>
                <div>
                  <p className="text-gray-500">Skipped lines</p>
                  <p className="text-xl font-semibold text-gray-900">{results.skipped}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={handleExportPdf} className="btn-primary">
                  Export PDF
                </button>
              </div>
            </div>
          </div>

          {results.errors.length > 0 && (
            <div className="card border border-red-200 bg-red-50">
              <h3 className="text-sm font-semibold text-red-700">Unparsed lines</h3>
              <ul className="mt-3 space-y-1 text-xs text-red-700">
                {results.errors.map((error, idx) => (
                  <li key={`${error.lineNumber}-${idx}`}>
                    Line {error.lineNumber}: {error.line}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Category</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Trackings</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">Total CBM</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">Total Qty</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">Entries</th>
                  </tr>
                </thead>
                <tbody>
                  {results.categories.map((category) => (
                    <tr key={category.category} className="border-b border-gray-200 align-top">
                      <td className="py-4 px-4 font-medium text-gray-900 whitespace-nowrap">
                        {category.category}
                      </td>
                      <td className="py-4 px-4">
                        <ul className="space-y-1">
                          {category.entries.map((entry, idx) => (
                            <li key={`${entry.tracking}-${idx}`} className="text-xs text-gray-700">
                              <span className="font-mono">{entry.tracking}</span>
                              <span className="text-gray-400 mx-2">•</span>
                              <span>{formatNumber(entry.cbm)} CBM</span>
                              {entry.quantity > 1 && (
                                <span className="text-gray-500 ml-2">x{entry.quantity}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="py-4 px-4 text-right font-semibold text-gray-900">
                        {formatNumber(category.totalCbm)}
                      </td>
                      <td className="py-4 px-4 text-right text-gray-700">
                        {formatNumber(category.totalQty)}
                      </td>
                      <td className="py-4 px-4 text-right text-gray-700">
                        {category.entries.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TrackingCategories;
