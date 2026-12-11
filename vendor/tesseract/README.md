Local browser OCR assets (no paid OCR service)

- tesseract.js 6.0.1, Apache-2.0, https://github.com/naptha/tesseract.js
- tesseract.js-core 6.0.0, Apache-2.0, https://github.com/naptha/tesseract.js-core
- jpn language data @tesseract.js-data/jpn 1.0.0 (4.0.0_best_int), Apache-2.0, https://github.com/naptha/tessdata
- Downloaded from the corresponding official npm packages via jsDelivr.
- LICENSE.md and core/LICENSE retain upstream licenses. The same Apache-2.0 terms cover the language data.
- OCR runs in a web worker on the user's device. Scanned files are not uploaded to a new service.
