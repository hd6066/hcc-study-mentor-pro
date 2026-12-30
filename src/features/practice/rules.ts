/**
 * Scoring rules that are written in the syllabus PDFs you uploaded. Nothing else is assumed.
 * RPSC school papers and the Teacher Level 2 paper: wrong answer costs one third of that question's marks.
 * Assistant Professor papers: equal marks per question (75 marks / 150 questions) and "negative marking",
 * but the amount is not stated, so it is left for you to enter from the official notice.
 */
export interface PdfRule { marksPerQuestion: number | null; negativeFraction: number | null; note: 'oneThird' | 'noAmount' }
export const RULES_FROM_PDF: Record<string, PdfRule> = {
  'RPSC-LECTURER-MATH': { marksPerQuestion: 2, negativeFraction: 1 / 3, note: 'oneThird' },
  'RPSC-SR-TEACHER-MATH': { marksPerQuestion: 2, negativeFraction: 1 / 3, note: 'oneThird' },
  'RPSC-SR-TEACHER-SCI': { marksPerQuestion: 2, negativeFraction: 1 / 3, note: 'oneThird' },
  'RSSB-TEACHER-L2-MS': { marksPerQuestion: 2, negativeFraction: 1 / 3, note: 'oneThird' },
  'RPSC-AP-MATH': { marksPerQuestion: 0.5, negativeFraction: null, note: 'noAmount' },
}
