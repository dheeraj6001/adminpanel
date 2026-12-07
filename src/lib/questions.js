// Reading questions as the backend stores them (see backend/app/models/admin/question.py).
import { idOf } from './format'

export const Q_TYPES = [
  { value: 'MCQ', label: 'Single answer', doc: 'mcq' },
  { value: 'MAQ', label: 'Multiple answers', doc: 'maq' },
  { value: 'VMAQ', label: 'VMAQ', doc: 'vmaq' },
  { value: 'TrueFalse', label: 'True / False', doc: 'truefalse' },
  { value: 'NAT', label: 'Numerical', doc: 'nat' },
  { value: 'SUBJECTIVE', label: 'Subjective', doc: 'subjective' },
]
export const TYPE_TONE = { mcq: 'blue', maq: 'purple', vmaq: 'purple', truefalse: 'gray', nat: 'green', subjective: 'amber' }
export const DIFF_TONE = { easy: 'green', medium: 'amber', hard: 'red' }
export const DIFFICULTIES = ['easy', 'medium', 'hard']
export const LANGS = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'gn', label: 'German' },
]
export const cap = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : '')

/** The type entry for a stored question (type / q_type, any case). */
export function typeOf(q) {
  const t = String(q?.type || q?.q_type || 'mcq').toLowerCase()
  return Q_TYPES.find((x) => x.doc === t || x.value.toLowerCase() === t) || Q_TYPES[0]
}

/** {lang, question, options, solution, instruction, passage} of a stored question (first language). */
export function contentOf(q) {
  const data = q?.questionData && typeof q.questionData === 'object' ? q.questionData : {}
  const lang = Object.keys(data)[0] || 'en'
  const b = data[lang] || {}
  const flat = typeof q?.question === 'object' && q?.question ? Object.values(q.question)[0] : q?.question
  return {
    lang,
    question: b.question ?? flat ?? q?.q ?? '',
    options: Array.isArray(b.options) ? b.options.map((o) => (typeof o === 'object' && o ? (o.text ?? o.option ?? '') : o)) : [],
    solution: b.solution ?? q?.solutions ?? '',
    instruction: b.instruction ?? '',
    passage: b.passage ?? '',
  }
}

/** [positive, negative] marks, reading every shape the backend has used. */
export function marksOf(q) {
  const m = q?.marks
  if (m && typeof m === 'object') return [m.positive ?? 1, m.negative ?? 0]
  return [q?.positiveMarks ?? m ?? 1, q?.negativeMarks ?? 0]
}

export const correctIndexes = (q) => (Array.isArray(q?.answer?.correctOptionIndexes) ? q.answer.correctOptionIndexes : [])

/** Subjects list from /api/admin/tests/getsubjects or /api/admin/misc/subjects/. */
export const subjectRows = (data) =>
  (data?.results?.subjects ?? data?.results ?? []).map((s) => ({ id: idOf(s._id ?? s.id), title: s.title || s.name || 'Untitled', courseId: idOf(s.course_id) }))
