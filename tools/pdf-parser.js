#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const DEFAULT_PDF = path.join(__dirname, '..', 'source', 'microbiology_questions_no_answers_with_answer_key.pdf');
const DEFAULT_OUTPUT = path.join(__dirname, '..', 'data', 'questions.json');
const DEFAULT_REPORT = path.join(__dirname, '..', 'validation-report.md');

function cleanLine(line) {
  return line.replace(/\s+/g, ' ').trim();
}

function appendText(target, value) {
  const cleaned = cleanLine(value);
  if (!cleaned) return target;
  return target ? `${target} ${cleaned}` : cleaned;
}

function isNoiseLine(line) {
  const cleaned = cleanLine(line);
  return (
    !cleaned ||
    /^Page\s+\d+$/i.test(cleaned) ||
    cleaned === 'Domande Microbiologia - MCQ Practice' ||
    cleaned.startsWith('Questions and answer options only.') ||
    cleaned.startsWith('answer key at the end.')
  );
}

function findAnswerKeyHeadingIndex(text) {
  const match = text.match(/(?:^|\n)\s*Answer Key\s*(?:\n|$)/i);
  return match ? match.index + (match[0].startsWith('\n') ? 1 : 0) : -1;
}

function parseQuestions(text) {
  const answerKeyIndex = findAnswerKeyHeadingIndex(text);
  const questionSection = answerKeyIndex >= 0 ? text.slice(0, answerKeyIndex) : text;
  const lines = questionSection.replace(/\r/g, '').replace(/\f/g, '\n').split('\n');
  const questions = [];
  let current = null;
  let activeOption = null;

  function finishCurrent() {
    if (!current) return;
    current.question = cleanLine(current.question);
    Object.keys(current.options).forEach((key) => {
      current.options[key] = cleanLine(current.options[key]);
    });
    questions.push(current);
  }

  for (const rawLine of lines) {
    if (isNoiseLine(rawLine)) continue;

    const line = cleanLine(rawLine);
    const questionMatch = line.match(/^(\d{1,4})\.\s+(.+)$/);
    if (questionMatch) {
      finishCurrent();
      current = {
        id: Number(questionMatch[1]),
        question: questionMatch[2],
        options: {},
      };
      activeOption = null;
      continue;
    }

    if (!current) continue;

    const optionMatch = line.match(/^([a-zA-Z])\)\s*(.*)$/);
    if (optionMatch) {
      activeOption = optionMatch[1].toUpperCase();
      current.options[activeOption] = appendText('', optionMatch[2]);
      continue;
    }

    if (activeOption) {
      current.options[activeOption] = appendText(current.options[activeOption], line);
    } else {
      current.question = appendText(current.question, line);
    }
  }

  finishCurrent();
  return questions;
}

function parseAnswerKey(text) {
  const marker = findAnswerKeyHeadingIndex(text);
  const answerSection = marker >= 0 ? text.slice(marker) : text;
  const answers = new Map();
  const duplicateIds = [];
  const pairPattern = /(?:^|\s)(\d{1,4})\s+([A-Ea-e-])(?=\s|$)/g;
  let match;

  while ((match = pairPattern.exec(answerSection)) !== null) {
    const id = Number(match[1]);
    const answer = match[2] === '-' ? null : match[2].toUpperCase();
    if (answers.has(id)) duplicateIds.push(id);
    answers.set(id, answer);
  }

  answers.duplicateIds = [...new Set(duplicateIds)].sort((a, b) => a - b);
  return answers;
}

function mergeQuestionsWithAnswers(questions, answers) {
  return questions.map((question) => ({
    ...question,
    correct: answers.has(question.id) ? answers.get(question.id) : null,
    explanation: '',
  }));
}

function validateDataset(questions, answers = new Map()) {
  const seen = new Set();
  const duplicateQuestionIds = [];
  const missingFields = [];
  const missingAnswers = [];
  const invalidCorrectAnswers = [];

  for (const question of questions) {
    if (seen.has(question.id)) duplicateQuestionIds.push(question.id);
    seen.add(question.id);

    const optionKeys = question.options ? Object.keys(question.options) : [];
    if (!Number.isInteger(question.id) || !question.question || optionKeys.length < 2) {
      missingFields.push(question.id ?? '(missing id)');
    }

    if (!question.correct) {
      missingAnswers.push(question.id);
    } else if (!optionKeys.includes(question.correct)) {
      invalidCorrectAnswers.push({
        id: question.id,
        correct: question.correct,
        availableOptions: optionKeys,
      });
    }
  }

  const questionIds = new Set(questions.map((question) => question.id));
  const orphanAnswerKeys = [...answers.keys()]
    .filter((id) => !questionIds.has(id))
    .sort((a, b) => a - b);

  const duplicateAnswerKeyIds = Array.isArray(answers.duplicateIds) ? answers.duplicateIds : [];
  const completeQuestionCount = questions.length - new Set(missingAnswers).size - new Set(missingFields).size;

  return {
    generatedAt: new Date().toISOString(),
    totalQuestions: questions.length,
    totalAnswerKeys: answers.size,
    completeQuestionCount,
    missingFields: [...new Set(missingFields)],
    missingAnswers: [...new Set(missingAnswers)].sort((a, b) => a - b),
    duplicateQuestionIds: [...new Set(duplicateQuestionIds)].sort((a, b) => a - b),
    duplicateAnswerKeyIds,
    orphanAnswerKeys,
    invalidCorrectAnswers,
    valid:
      missingFields.length === 0 &&
      missingAnswers.length === 0 &&
      duplicateQuestionIds.length === 0 &&
      duplicateAnswerKeyIds.length === 0 &&
      orphanAnswerKeys.length === 0 &&
      invalidCorrectAnswers.length === 0,
  };
}

function extractPdfText(pdfPath) {
  const result = spawnSync('pdftotext', ['-layout', pdfPath, '-'], {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  });

  if (result.error) {
    throw new Error(`Unable to run pdftotext: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`pdftotext failed: ${result.stderr || 'unknown error'}`);
  }
  return result.stdout;
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function formatList(values) {
  return values.length ? values.join(', ') : 'None';
}

function writeValidationReport(filePath, report) {
  const invalidRows = report.invalidCorrectAnswers
    .map((item) => `- Question ${item.id}: answer ${item.correct} not in options ${item.availableOptions.join(', ')}`)
    .join('\n');
  const content = `# Validation Report

Generated: ${report.generatedAt}

## Summary

- Total questions parsed: ${report.totalQuestions}
- Total answer-key entries parsed: ${report.totalAnswerKeys}
- Complete questions with usable answer keys: ${report.completeQuestionCount}
- Dataset fully valid: ${report.valid ? 'Yes' : 'No'}

## Issues

- Missing required fields: ${formatList(report.missingFields)}
- Missing correct answers: ${formatList(report.missingAnswers)}
- Duplicate question numbers: ${formatList(report.duplicateQuestionIds)}
- Duplicate answer-key entries: ${formatList(report.duplicateAnswerKeyIds)}
- Orphan answer-key entries: ${formatList(report.orphanAnswerKeys)}

## Invalid Correct Answers

${invalidRows || 'None'}
`;

  fs.writeFileSync(filePath, content, 'utf8');
}

function parseArgs(argv) {
  const args = {
    pdf: DEFAULT_PDF,
    out: DEFAULT_OUTPUT,
    report: DEFAULT_REPORT,
  };

  for (let index = 2; index < argv.length; index += 1) {
    const key = argv[index];
    const value = argv[index + 1];
    if (key === '--pdf' && value) {
      args.pdf = path.resolve(value);
      index += 1;
    } else if (key === '--out' && value) {
      args.out = path.resolve(value);
      index += 1;
    } else if (key === '--report' && value) {
      args.report = path.resolve(value);
      index += 1;
    }
  }

  return args;
}

function runCli() {
  const args = parseArgs(process.argv);
  const text = extractPdfText(args.pdf);
  const questions = parseQuestions(text);
  const answers = parseAnswerKey(text);
  const dataset = mergeQuestionsWithAnswers(questions, answers);
  const report = validateDataset(dataset, answers);

  writeJson(args.out, dataset);
  writeValidationReport(args.report, report);

  console.log(`Parsed ${dataset.length} questions.`);
  console.log(`Parsed ${answers.size} answer-key entries.`);
  console.log(`Wrote ${path.relative(process.cwd(), args.out)}.`);
  console.log(`Wrote ${path.relative(process.cwd(), args.report)}.`);
  if (!report.valid) {
    console.log('Validation found issues. See the report for details.');
  }
}

if (require.main === module) {
  runCli();
}

module.exports = {
  parseQuestions,
  parseAnswerKey,
  mergeQuestionsWithAnswers,
  validateDataset,
  extractPdfText,
};
