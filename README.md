# MCQ Exam Simulator

A fully client-side multiple-choice exam simulator generated from the PDF question bank in `source/`.

The app uses only HTML, CSS, and vanilla JavaScript. It can be deployed directly to GitHub Pages because all questions are loaded from the static file `data/questions.json`.

## Practice Flow

Practice mode gives immediate feedback after each answer. When the Incorrect statistic is non-zero, click the Incorrect card to start a wrong-answer practice session containing only the questions that were wrong at that moment. A correct answer in this session removes that question from the main incorrect list; another incorrect answer keeps it in the list.

Wrong answers can play the `source/fahhh_KcgAXfs.mp3` sound. Sound starts disabled by default; use the Sound switch in the top bar to turn this feedback on. The setting is saved in the browser.

## Project Structure

```text
/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── storage.js
│   ├── ui.js
│   └── stats.js
├── data/
│   └── questions.json
├── source/
│   └── microbiology_questions_no_answers_with_answer_key.pdf
├── tools/
│   └── pdf-parser.js
├── test/
│   ├── parser.test.js
│   └── stats.test.js
└── validation-report.md
```

## How Extraction Works

`tools/pdf-parser.js` calls the local `pdftotext` command with layout-preserving output, then:

1. Finds numbered questions before the real `Answer Key` heading.
2. Reads option lines such as `a)`, `b)`, `c)` and preserves wrapped continuation lines.
3. Parses the multi-column answer-key table at the end of the PDF.
4. Associates each question with its answer key entry.
5. Writes `data/questions.json`.
6. Writes `validation-report.md` with missing answers, duplicates, orphan key entries, and invalid mappings.

Blank answer-key entries from the PDF are stored as `null`. Those questions remain usable in the app but are marked unscored.

## Rebuild `questions.json`

Requirements:

- Node.js
- `pdftotext` from Poppler utilities

Run:

```bash
node tools/pdf-parser.js
```

Optional custom paths:

```bash
node tools/pdf-parser.js --pdf source/questions.pdf --out data/questions.json --report validation-report.md
```

## Validate

Run the test suite:

```bash
node --test
```

Re-run extraction and inspect:

```bash
node tools/pdf-parser.js
cat validation-report.md
```

Current extraction result:

- 757 questions parsed
- 757 answer-key entries parsed
- 746 questions have usable answer keys
- 11 questions have blank answer-key entries in the source PDF

## Run Locally

Because browsers usually block `fetch()` for local `file://` pages, serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000/
```

## Deploy to GitHub Pages

1. Push this repository to GitHub.
2. Open repository settings.
3. Go to **Pages**.
4. Select the branch and root folder.
5. Save. GitHub Pages will serve `index.html` and the static assets.

No backend or build step is required.
