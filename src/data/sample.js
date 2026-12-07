// Sample data for the design-preview pages. Replace with API calls when wiring each page.

export const STUDENTS = [
  { id: 's1', name: 'Priya Sharma', email: 'priya.sharma@example.com', mobile: '98765 43210', course: 'JEE 2026', status: 'Active', joined: '12 Nov 2026', packages: 2 },
  { id: 's2', name: 'Rahul Verma', email: 'rahul.v@example.com', mobile: '91234 56780', course: 'NEET 2026', status: 'Active', joined: '10 Nov 2026', packages: 1 },
  { id: 's3', name: 'Anita Singh', email: 'anita.singh@example.com', mobile: '99887 66554', course: 'Class 12 Boards', status: 'Inactive', joined: '02 Nov 2026', packages: 0 },
  { id: 's4', name: 'Mohit Gupta', email: 'mohit.g@example.com', mobile: '90000 11122', course: 'JEE 2026', status: 'Active', joined: '28 Oct 2026', packages: 3 },
  { id: 's5', name: 'Sneha Patel', email: 'sneha.p@example.com', mobile: '93456 78901', course: 'NEET 2026', status: 'Active', joined: '21 Oct 2026', packages: 1 },
  { id: 's6', name: 'Arjun Mehta', email: 'arjun.m@example.com', mobile: '97777 22211', course: 'Class 11 Foundation', status: 'Active', joined: '15 Oct 2026', packages: 2 },
]

export const TESTS = [
  { id: 't1', name: 'Physics — Mock Test 1', questions: 30, duration: '60 min', marks: 120, status: 'Published', attempts: 214, created: '18 Nov 2026' },
  { id: 't2', name: 'Chemistry — Organic Basics', questions: 25, duration: '45 min', marks: 100, status: 'Published', attempts: 168, created: '15 Nov 2026' },
  { id: 't3', name: 'Maths — Calculus Practice', questions: 40, duration: '90 min', marks: 160, status: 'Draft', attempts: 0, created: '14 Nov 2026' },
  { id: 't4', name: 'Biology — Cell Structure', questions: 50, duration: '60 min', marks: 200, status: 'Published', attempts: 392, created: '09 Nov 2026' },
  { id: 't5', name: 'Full Syllabus Mock — JEE', questions: 90, duration: '180 min', marks: 300, status: 'Draft', attempts: 0, created: '05 Nov 2026' },
]

export const PACKAGES = [
  { id: 'p1', name: 'JEE Main Test Series 2026', category: 'Engineering', price: 2999, mrp: 4999, validity: '365 days', tests: 24, students: 312, status: 'Published', color: 'from-blue-500 to-indigo-600' },
  { id: 'p2', name: 'NEET Crash Course', category: 'Medical', price: 1499, mrp: 2499, validity: '90 days', tests: 12, students: 188, status: 'Published', color: 'from-emerald-500 to-teal-600' },
  { id: 'p3', name: 'Class 12 Boards Practice', category: 'Boards', price: 0, mrp: 0, validity: 'Lifetime', tests: 18, students: 540, status: 'Published', color: 'from-amber-500 to-orange-600' },
  { id: 'p4', name: 'Olympiad Foundation', category: 'Foundation', price: 999, mrp: 1499, validity: '180 days', tests: 8, students: 0, status: 'Draft', color: 'from-pink-500 to-rose-600' },
]

export const QUESTIONS = [
  { id: 'q1', text: 'A body of mass 2 kg moves with a velocity of 5 m/s. What is its kinetic energy?', type: 'MCQ', subject: 'Physics', difficulty: 'Easy', approved: true },
  { id: 'q2', text: 'Which of the following is an aromatic compound?', type: 'MCQ', subject: 'Chemistry', difficulty: 'Medium', approved: true },
  { id: 'q3', text: 'Evaluate the integral of x·eˣ dx.', type: 'Subjective', subject: 'Maths', difficulty: 'Hard', approved: false },
  { id: 'q4', text: 'Select all organelles that contain their own DNA.', type: 'MAQ', subject: 'Biology', difficulty: 'Medium', approved: true },
  { id: 'q5', text: 'The value of g on the surface of the Earth is approximately ___ m/s².', type: 'Numerical', subject: 'Physics', difficulty: 'Easy', approved: false },
  { id: 'q6', text: 'Photosynthesis takes place in mitochondria.', type: 'True/False', subject: 'Biology', difficulty: 'Easy', approved: true },
]

export const ENQUIRIES = [
  { id: 'e1', date: '22 Nov 2026', name: 'Priya Sharma', email: 'priya@example.com', mobile: '98765 43210', subject: 'Admission for Class 11 batch', message: 'Is the morning batch still open for admission?', comment: '' },
  { id: 'e2', date: '21 Nov 2026', name: 'Rahul Verma', email: '', mobile: '91234 56780', subject: 'Fee structure', message: 'What is the fee for the crash course?', comment: 'Called back, sent brochure' },
  { id: 'e3', date: '20 Nov 2026', name: 'Anita Singh', email: 'anita@example.com', mobile: '', subject: 'Demo class timing', message: 'Can I attend a free demo class this weekend?', comment: '' },
  { id: 'e4', date: '18 Nov 2026', name: 'Mohit Gupta', email: 'mohit@example.com', mobile: '99887 66554', subject: 'Test series access', message: 'I paid but cannot see my tests.', comment: 'Resolved' },
]

export const REPORTS = [
  { id: 'r1', student: 'Priya Sharma', test: 'Physics — Mock Test 1', score: '96 / 120', pct: 80, status: 'Completed', date: '22 Nov 2026, 10:12' },
  { id: 'r2', student: 'Rahul Verma', test: 'Biology — Cell Structure', score: '142 / 200', pct: 71, status: 'Completed', date: '21 Nov 2026, 18:40' },
  { id: 'r3', student: 'Mohit Gupta', test: 'Chemistry — Organic Basics', score: '—', pct: 0, status: 'In Progress', date: '21 Nov 2026, 17:05' },
  { id: 'r4', student: 'Sneha Patel', test: 'Physics — Mock Test 1', score: '54 / 120', pct: 45, status: 'Completed', date: '20 Nov 2026, 09:30' },
]

export const inr = (n) => '₹' + Number(n).toLocaleString('en-IN')
