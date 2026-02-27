'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Profile } from '@/types/database'

const studentMenuItems = [
  { name: '대시보드', href: '/dashboard', icon: '📊' },
  { name: '공지사항', href: '/announcements', icon: '📢' },
  { name: '내 강의', href: '/lectures', icon: '📚' },
  { name: '출석', href: '/attendance', icon: '✅' },
  { name: '과제', href: '/assignments', icon: '📝' },
  { name: 'Q&A', href: '/qna', icon: '💬' },
  { name: 'FAQ', href: '/faq', icon: '❓' },
]

const adminMenuItems = [
  { name: '대시보드', href: '/dashboard', icon: '📊' },
  { name: '클래스 관리', href: '/admin/classes', icon: '🎓' },
  { name: '공지사항 관리', href: '/admin/announcements', icon: '📢' },
  { name: 'FAQ 관리', href: '/admin/faq', icon: '❓' },
]

export default function Sidebar({ profile }: { profile: Profile | null }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const menuItems = profile?.role === 'admin' ? adminMenuItems : studentMenuItems

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 hidden lg:block">
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="flex items-center h-16 px-6 border-b border-gray-200">
          <Link href="/dashboard" className="text-xl font-bold text-blue-600">
            LMS
          </Link>
          {profile?.role === 'admin' && (
            <span className="ml-2 px-2 py-0.5 text-xs bg-blue-100 text-blue-600 rounded">
              관리자
            </span>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <span className="mr-3">{item.icon}</span>
                {item.name}
              </Link>
            )
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="p-4 border-t border-gray-200">
          <div className="flex items-center mb-3">
            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-medium">
              {profile?.name?.[0] || '?'}
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-900">{profile?.name}</p>
              <p className="text-xs text-gray-500">{profile?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg text-left"
          >
            로그아웃
          </button>
        </div>
      </div>
    </aside>
  )
}
