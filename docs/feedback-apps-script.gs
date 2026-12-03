// Plotosaurus feedback receiver. Paste into the "Plotosaurus feedback" sheet:
// Extensions > Apps Script. Then Deploy > New deployment > Web app,
// Execute as: Me, Who has access: Anyone. Copy the web app URL into Vercel as FEEDBACK_SHEET_URL.
// The URL is only used by the Plotosaurus server, never shown in the browser, so keep it private.

function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  const row = data.row.map(function (v) { return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v; });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Responses") || ss.getSheets()[0];
  sheet.appendRow(row);

  // Email alert to the sheet owner for every new response.
  const headers = sheet.getRange(1, 1, 1, row.length).getValues()[0];
  const lines = headers.map(function (h, i) { return row[i] === "" ? null : h + ": " + row[i]; }).filter(Boolean);
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "New Plotosaurus feedback", lines.join("\n") + "\n\n" + ss.getUrl());
  return ContentService.createTextOutput("ok");
}
