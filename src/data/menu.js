// Side menu, mirroring backend/app/templates/admin/partials/menu_data.html
import {
  Award,
  BarChart3,
  BookCheck,
  BookOpen,
  CalendarCheck,
  FileStack,
  FileText,
  FolderOpen,
  IdCard,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  MessageCircle,
  Package,
  Palette,
  PenSquare,
  Receipt,
  Settings,
  Sparkles,
  Tags,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react'

export const MENU = [
  { section: '', items: [{ to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' }] },
  {
    section: 'Students',
    items: [
      { to: '/students', icon: Users, label: 'Students' },
      { to: '/idcards', icon: IdCard, label: 'ID cards' },
      { to: '/offline-exams', icon: BookCheck, label: 'Offline exams' },
      { to: '/certificates', icon: Award, label: 'Certificates' },
    ],
  },
  { section: 'Attendance', items: [{ to: '/attendance', icon: CalendarCheck, label: 'Attendance' }] },
  {
    section: 'Tests',
    items: [
      { to: '/tests', icon: FileText, label: 'Tests' },
      { to: '/questions', icon: FileStack, label: 'Question bank' },
      { to: '/passages', icon: FileText, label: 'Passages' },
      { to: '/reports', icon: BarChart3, label: 'Reports' },
      { to: '/ai/generate', icon: Sparkles, label: 'AI question generator' },
    ],
  },
  { section: 'Packages', items: [{ to: '/packages', icon: Package, label: 'Packages' }] },
  {
    section: 'Library',
    items: [
      { to: '/ebooks', icon: BookOpen, label: 'Books' },
      { to: '/documents', icon: FolderOpen, label: 'Documents' },
      { to: '/categories', icon: Tags, label: 'Categories & subjects' },
    ],
  },
  {
    section: 'Business',
    items: [
      { to: '/fees', icon: Wallet, label: 'Accounts & finance' },
      { to: '/invoices', icon: Receipt, label: 'Invoices' },
      { to: '/enquiries', icon: Inbox, label: 'Enquiries' },
      { to: '/chat', icon: MessageCircle, label: 'Live chat' },
      { to: '/meta-ads', icon: Megaphone, label: 'Meta ads' },
      { to: '/blog', icon: PenSquare, label: 'Blog' },
    ],
  },
  {
    section: 'Settings',
    items: [
      { to: '/settings', icon: Settings, label: 'Institute settings' },
      { to: '/themes', icon: Palette, label: 'Website theme' },
      { to: '/users', icon: UserCog, label: 'Team & roles' },
      { to: '/support', icon: LifeBuoy, label: 'Help & support' },
    ],
  },
]
