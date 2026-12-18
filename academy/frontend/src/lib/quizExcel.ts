import * as XLSX from 'xlsx';

export interface ParsedQuizQuestion {
  questionText: string;
  codeSnippet?: string;
  options: string[];
  correctOptionIndex: number;
  points: number;
}

export function downloadQuizExcelTemplate(): void {
  const rows = [
    {
      Question: 'Which HTTP status code indicates a resource was successfully created?',
      CodeSnippet: '',
      OptionA: '200 OK',
      OptionB: '201 Created',
      OptionC: '204 No Content',
      OptionD: '400 Bad Request',
      CorrectOption: 'B',
      Points: 10,
    },
    {
      Question: 'What does the following TypeScript return type represent?',
      CodeSnippet: 'async function fetchUser(): Promise<User | null>',
      OptionA: 'A synchronous User object',
      OptionB: 'An array of User objects',
      OptionC: 'A Promise resolving to User or null',
      OptionD: 'An error callback',
      CorrectOption: 'C',
      Points: 10,
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 52 },
    { wch: 36 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 15 },
    { wch: 10 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'QuizQuestions');
  XLSX.writeFile(workbook, 'ExtremeSolutions-Quiz-Template.xlsx');
}

function parseCorrectOption(raw: unknown, optionCount: number): number {
  const str = String(raw ?? '').trim().toUpperCase();
  if (str === 'A' || str === '1' || str === '0') return str === '1' ? 0 : 0;
  if (str === 'B') return Math.min(1, optionCount - 1);
  if (str === 'C') return Math.min(2, optionCount - 1);
  if (str === 'D') return Math.min(3, optionCount - 1);
  const num = Number(str);
  if (!Number.isNaN(num) && num >= 0 && num < optionCount) return num;
  return 0;
}

export async function parseQuizSpreadsheet(file: File): Promise<{
  questions: ParsedQuizQuestion[];
  skippedRows: number;
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded spreadsheet contains no sheets.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const questions: ParsedQuizQuestion[] = [];
  let skippedRows = 0;

  for (const row of rawRows) {
    // Support flexible header casing (Question / questionText, OptionA / optionA, etc.)
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      normalized[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = v;
    }

    const questionText = String(
      normalized.question ?? normalized.questiontext ?? normalized.prompt ?? ''
    ).trim();
    const codeSnippet = String(normalized.codesnippet ?? normalized.code ?? '').trim();
    const options = [
      normalized.optiona ?? normalized.a,
      normalized.optionb ?? normalized.b,
      normalized.optionc ?? normalized.c,
      normalized.optiond ?? normalized.d,
    ]
      .map((v) => String(v ?? '').trim())
      .filter(Boolean);

    if (questionText.length < 5 || options.length < 2) {
      skippedRows += 1;
      continue;
    }

    const correctRaw =
      normalized.correctoption ?? normalized.correctanswer ?? normalized.correct ?? normalized.answer ?? 'A';
    const pointsRaw = Number(normalized.points ?? normalized.score ?? 10);

    questions.push({
      questionText,
      ...(codeSnippet ? { codeSnippet } : {}),
      options,
      correctOptionIndex: parseCorrectOption(correctRaw, options.length),
      points: !Number.isNaN(pointsRaw) && pointsRaw >= 1 ? Math.round(pointsRaw) : 10,
    });
  }

  return { questions, skippedRows };
}
