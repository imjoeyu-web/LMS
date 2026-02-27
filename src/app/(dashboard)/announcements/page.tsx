'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Announcement, Class } from '@/types/database'

interface AnnouncementWithClass extends Announcement {
  class: Class | null
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementWithClass[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<AnnouncementWithClass | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchAnnouncements()
  }, [])

  const fetchAnnouncements = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // 등록된 클래스 ID 가져오기
    const { data: enrollments } = await supabase
      .from('enrollments')
      .select('class_id')
      .eq('user_id', user.id)

    const classIds = enrollments?.map((e) => e.class_id) || []

    // 전체 공지 + 등록된 클래스 공지
    const { data } = await supabase
      .from('announcements')
      .select('*, class:classes(*)')
      .or(`class_id.is.null,class_id.in.(${classIds.join(',')})`)
      .order('is_important', { ascending: false })
      .order('created_at', { ascending: false })

    setAnnouncements(data || [])
    setLoading(false)
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">공지사항</h1>
      </div>

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : announcements.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 공지사항이 없습니다.
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((announcement) => (
            <div
              key={announcement.id}
              onClick={() => setSelectedAnnouncement(announcement)}
              className={`bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer ${
                announcement.is_important ? 'border-l-4 border-red-500' : ''
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                {announcement.is_important && (
                  <span className="px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded">중요</span>
                )}
                <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">
                  {announcement.class?.name || '전체'}
                </span>
              </div>
              <h3 className="font-semibold text-gray-900">{announcement.title}</h3>
              <p className="text-sm text-gray-500 mt-1 line-clamp-2">{announcement.content}</p>
              <p className="text-xs text-gray-400 mt-3">
                {new Date(announcement.created_at).toLocaleDateString('ko-KR')}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 상세 모달 */}
      {selectedAnnouncement && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  {selectedAnnouncement.is_important && (
                    <span className="px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded">중요</span>
                  )}
                  <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">
                    {selectedAnnouncement.class?.name || '전체'}
                  </span>
                </div>
                <h2 className="text-xl font-bold">{selectedAnnouncement.title}</h2>
                <p className="text-sm text-gray-500">
                  {new Date(selectedAnnouncement.created_at).toLocaleString('ko-KR')}
                </p>
              </div>
              <button
                onClick={() => setSelectedAnnouncement(null)}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-gray-700 whitespace-pre-wrap">{selectedAnnouncement.content}</p>
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setSelectedAnnouncement(null)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
