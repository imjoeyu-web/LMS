'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Announcement, Class } from '@/types/database'

interface AnnouncementWithClass extends Announcement {
  class: Class | null
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementWithClass[]>([])
  const [classes, setClasses] = useState<Class[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const [announcementsRes, classesRes] = await Promise.all([
      supabase
        .from('announcements')
        .select('*, class:classes(*)')
        .order('created_at', { ascending: false }),
      supabase.from('classes').select('*').order('name'),
    ])
    setAnnouncements(announcementsRes.data || [])
    setClasses(classesRes.data || [])
    setLoading(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('정말 삭제하시겠습니까?')) return
    await supabase.from('announcements').delete().eq('id', id)
    fetchData()
  }

  const openEditModal = (announcement: Announcement) => {
    setEditingAnnouncement(announcement)
    setShowModal(true)
  }

  const openCreateModal = () => {
    setEditingAnnouncement(null)
    setShowModal(true)
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">공지사항 관리</h1>
        <button
          onClick={openCreateModal}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          + 새 공지사항
        </button>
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
              className={`bg-white rounded-xl p-6 shadow-sm ${
                announcement.is_important ? 'border-l-4 border-red-500' : ''
              }`}
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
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
                  <p className="text-xs text-gray-400 mt-2">
                    {new Date(announcement.created_at).toLocaleString('ko-KR')}
                  </p>
                </div>
                <div className="flex gap-2 ml-4">
                  <button
                    onClick={() => openEditModal(announcement)}
                    className="text-blue-600 hover:text-blue-800 text-sm"
                  >
                    수정
                  </button>
                  <button
                    onClick={() => handleDelete(announcement.id)}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    삭제
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <AnnouncementModal
          announcement={editingAnnouncement}
          classes={classes}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false)
            fetchData()
          }}
        />
      )}
    </div>
  )
}

function AnnouncementModal({
  announcement,
  classes,
  onClose,
  onSave,
}: {
  announcement: Announcement | null
  classes: Class[]
  onClose: () => void
  onSave: () => void
}) {
  const [title, setTitle] = useState(announcement?.title || '')
  const [content, setContent] = useState(announcement?.content || '')
  const [classId, setClassId] = useState(announcement?.class_id || '')
  const [isImportant, setIsImportant] = useState(announcement?.is_important || false)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const data = {
      title,
      content,
      class_id: classId || null,
      is_important: isImportant,
    }

    if (announcement) {
      await supabase.from('announcements').update(data).eq('id', announcement.id)
    } else {
      await supabase.from('announcements').insert(data)
    }

    setLoading(false)
    onSave()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-lg">
        <h2 className="text-xl font-bold mb-4">
          {announcement ? '공지사항 수정' : '새 공지사항'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              대상 클래스
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">전체 (모든 수강생)</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              제목 *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="공지사항 제목"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              내용 *
            </label>
            <textarea
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={5}
              placeholder="공지사항 내용"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isImportant"
              checked={isImportant}
              onChange={(e) => setIsImportant(e.target.checked)}
              className="rounded text-red-600"
            />
            <label htmlFor="isImportant" className="text-sm text-gray-700">
              중요 공지사항으로 표시
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
