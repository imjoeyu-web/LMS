'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Lecture, Class } from '@/types/database'

interface LectureWithClass extends Lecture {
  class: Class
}

export default function LecturesPage() {
  const [lectures, setLectures] = useState<LectureWithClass[]>([])
  const [classes, setClasses] = useState<Class[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingLecture, setEditingLecture] = useState<Lecture | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchClasses()
  }, [])

  useEffect(() => {
    if (selectedClassId) {
      fetchLectures()
    }
  }, [selectedClassId])

  const fetchClasses = async () => {
    const { data } = await supabase.from('classes').select('*').order('name')
    setClasses(data || [])
    if (data && data.length > 0) {
      setSelectedClassId(data[0].id)
    }
    setLoading(false)
  }

  const fetchLectures = async () => {
    const { data } = await supabase
      .from('lectures')
      .select('*, class:classes(*)')
      .eq('class_id', selectedClassId)
      .order('order_num')
    setLectures(data || [])
  }

  const handleDelete = async (id: string) => {
    if (!confirm('정말 삭제하시겠습니까?')) return
    await supabase.from('lectures').delete().eq('id', id)
    fetchLectures()
  }

  const openEditModal = (lecture: Lecture) => {
    setEditingLecture(lecture)
    setShowModal(true)
  }

  const openCreateModal = () => {
    setEditingLecture(null)
    setShowModal(true)
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">강의 관리</h1>
        <button
          onClick={openCreateModal}
          disabled={!selectedClassId}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          + 새 강의
        </button>
      </div>

      {/* 클래스 선택 */}
      <div className="mb-6">
        <select
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="">클래스 선택</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : !selectedClassId ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          클래스를 선택해주세요.
        </div>
      ) : lectures.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 강의가 없습니다.
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase w-16">순서</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">강의명</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">영상 URL</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {lectures.map((lecture) => (
                <tr key={lecture.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm text-gray-600">{lecture.order_num}</td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900">{lecture.title}</div>
                    {lecture.description && (
                      <div className="text-sm text-gray-500 truncate max-w-md">{lecture.description}</div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <a
                      href={lecture.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:text-blue-800 truncate block max-w-xs"
                    >
                      {lecture.video_url}
                    </a>
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => openEditModal(lecture)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      수정
                    </button>
                    <button
                      onClick={() => handleDelete(lecture.id)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <LectureModal
          lecture={editingLecture}
          classId={selectedClassId}
          nextOrder={lectures.length + 1}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false)
            fetchLectures()
          }}
        />
      )}
    </div>
  )
}

function LectureModal({
  lecture,
  classId,
  nextOrder,
  onClose,
  onSave,
}: {
  lecture: Lecture | null
  classId: string
  nextOrder: number
  onClose: () => void
  onSave: () => void
}) {
  const [title, setTitle] = useState(lecture?.title || '')
  const [description, setDescription] = useState(lecture?.description || '')
  const [videoUrl, setVideoUrl] = useState(lecture?.video_url || '')
  const [orderNum, setOrderNum] = useState(lecture?.order_num || nextOrder)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const data = {
      title,
      description,
      video_url: videoUrl,
      order_num: orderNum,
      class_id: classId,
    }

    if (lecture) {
      await supabase.from('lectures').update(data).eq('id', lecture.id)
    } else {
      await supabase.from('lectures').insert(data)
    }

    setLoading(false)
    onSave()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">
          {lecture ? '강의 수정' : '새 강의 등록'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              강의명 *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="예: 1강 - Python 기초"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              설명
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={2}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              영상 URL *
            </label>
            <input
              type="url"
              required
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="https://youtube.com/..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              순서
            </label>
            <input
              type="number"
              min={1}
              value={orderNum}
              onChange={(e) => setOrderNum(Number(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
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
