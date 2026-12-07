import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import { setUnauthorizedHandler } from './api/client'
import { logout, useSession } from './auth/auth'
import AdminLayout from './components/AdminLayout'
import { AttendancePage, AttendanceReportPage, AttendanceSessionPage } from './pages/attendance'
import { BlogEditorPage, BlogPage, EnquiriesPage, FeesPage, InvoicesPage, MetaAdsPage } from './pages/business'
import ChatPage from './pages/chat'
import DashboardPage from './pages/DashboardPage'
import { CategoriesPage, DocumentsPage, EbooksPage, PackageDetailPage, PackagesPage } from './pages/library'
import LoginPage from './pages/LoginPage'
import { SettingsPage, SupportPage, ThemeCustomizePage, ThemeSectionsPage, ThemesPage, TicketDetailPage, UsersPage } from './pages/settings'
import {
  CertificateDesignerPage,
  CertificatesPage,
  IdCardDesignerPage,
  IdCardsPage,
  MarksEntryPage,
  OfflineExamsPage,
  OfflineReportPage,
  StudentDetailPage,
  StudentsPage,
} from './pages/students'
import {
  AiGeneratorPage,
  ImportQuestionsPage,
  PassageDetailPage,
  PassagesPage,
  QuestionEditorPage,
  QuestionsPage,
  ReportDetailPage,
  ReportsPage,
  TestDetailPage,
  TestsPage,
} from './pages/tests'

/** Every admin page: [path, element]. Mirrors backend/app/templates/admin. */
const PAGES = [
  ['/dashboard', <DashboardPage />],
  // Students
  ['/students', <StudentsPage />],
  ['/students/:id', <StudentDetailPage />],
  ['/idcards', <IdCardsPage />],
  ['/idcards/designer', <IdCardDesignerPage />],
  ['/offline-exams', <OfflineExamsPage />],
  ['/offline-exams/:id/marks', <MarksEntryPage />],
  ['/offline-exams/:id/report', <OfflineReportPage />],
  ['/certificates', <CertificatesPage />],
  ['/certificates/designer', <CertificateDesignerPage />],
  // Attendance
  ['/attendance', <AttendancePage />],
  ['/attendance/report', <AttendanceReportPage />],
  ['/attendance/:id', <AttendanceSessionPage />],
  // Tests
  ['/tests', <TestsPage />],
  ['/tests/:id', <TestDetailPage />],
  ['/questions', <QuestionsPage />],
  ['/questions/new', <QuestionEditorPage mode="new" />],
  ['/questions/import', <ImportQuestionsPage />],
  ['/questions/:id/edit', <QuestionEditorPage mode="edit" />],
  ['/passages', <PassagesPage />],
  ['/passages/:id', <PassageDetailPage />],
  ['/reports', <ReportsPage />],
  ['/reports/:id', <ReportDetailPage />],
  ['/ai/generate', <AiGeneratorPage />],
  // Packages & library
  ['/packages', <PackagesPage />],
  ['/packages/:id', <PackageDetailPage />],
  ['/ebooks', <EbooksPage />],
  ['/documents', <DocumentsPage />],
  ['/categories', <CategoriesPage />],
  // Business
  ['/fees', <FeesPage />],
  ['/invoices', <InvoicesPage />],
  ['/enquiries', <EnquiriesPage />],
  ['/chat', <ChatPage />],
  ['/meta-ads', <MetaAdsPage />],
  ['/blog', <BlogPage />],
  ['/blog/new', <BlogEditorPage />],
  ['/blog/:id', <BlogEditorPage />],
  // Settings
  ['/settings', <SettingsPage />],
  ['/themes', <ThemesPage />],
  ['/themes/customize', <ThemeCustomizePage />],
  ['/themes/sections', <ThemeSectionsPage />],
  ['/users', <UsersPage />],
  ['/support', <SupportPage />],
  ['/support/:id', <TicketDetailPage />],
]

/** Only lets signed-in admins through; everyone else goes to /login (and comes back after). */
function RequireAuth({ children }) {
  const user = useSession()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

/** When the backend says the token is no longer valid, sign out and show the login page. */
function SessionWatcher() {
  const navigate = useNavigate()
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      navigate('/login', { replace: true, state: { expired: true } })
    })
  }, [navigate])
  return null
}

export default function App() {
  const user = useSession()
  return (
    <BrowserRouter>
      <SessionWatcher />
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          {PAGES.map(([path, element]) => (
            <Route key={path} path={path} element={element} />
          ))}
        </Route>
        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
