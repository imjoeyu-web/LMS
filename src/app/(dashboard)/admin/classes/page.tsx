'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Class } from '@/types/database'

interface ClassWithStats extends Class {
  studentCount: number
}

export default function ClassesPage() {
  const [classes, setClasses] = useState<ClassWithStats[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingClass, setEditingClass] = useState<Class | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchClasses()
  }, [])

  const fetchClasses = async () => {
    const { data } = await supabase
      .from('classes')
      .select('*')
      .order('start_date', { ascending: false })

    if (data) {
      // 각 클래스의 수강생 수 조회
      const classesWithStats = await Promise.all(
        data.map(async (cls) => {
          const { count } = await supabase
            .from('enrollments')
            .select('*', { count: 'exact', head: true })
            .eq('class_id', cls.id)
          return { ...cls, studentCount: count || 0 }
        })
      )
      setClasses(classesWithStats)
    }
    setLoading(false)
  }

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!confirm('정말 삭제하시겠습니까?')) return
    await supabase.from('classes').delete().eq('id', id)
    fetchClasses()
  }

  const openEditModal = (classData: Class, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setEditingClass(classData)
    setShowModal(true)
  }

  const openCreateModal = () => {
    setEditingClass(null)
    setShowModal(true)
  }

  const getStatusBadge = (cls: Class) => {
    const now = new Date()
    const start = new Date(cls.start_date)
    const end = new Date(cls.end_date)

    if (start > now) {
      return <span className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded">예정</span>
    } else if (end < now) {
      return <span className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded">종료</span>
    } else {
      return <span className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">진행중</span>
    }
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">클래스 관리</h1>
        <button
          onClick={openCreateModal}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          + 새 클래스
        </button>
      </div>

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : classes.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 클래스가 없습니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classes.map((cls) => (
            <Link
              key={cls.id}
              href={`/admin/classes/${cls.id}`}
              className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow overflow-hidden"
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg text-gray-900">{cls.name}</h3>
                    {cls.description && (
                      <p className="text-sm text-gray-500 mt-1 line-clamp-2">{cls.description}</p>
                    )}
                  </div>
                  {getStatusBadge(cls)}
                </div>

                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <span>📅</span>
                    <span>
                      {new Date(cls.start_date).toLocaleDateString('ko-KR')} ~ {new Date(cls.end_date).toLocaleDateString('ko-KR')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>👥</span>
                    <span>수강생 {cls.studentCount}명</span>
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-gray-100">
                  <button
                    onClick={(e) => openEditModal(cls, e)}
                    className="px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded"
                  >
                    수정
                  </button>
                  <button
                    onClick={(e) => handleDelete(cls.id, e)}
                    className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded"
                  >
                    삭제
                  </button>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {showModal && (
        <ClassModal
          classData={editingClass}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false)
            fetchClasses()
          }}
        />
      )}
    </div>
  )
}

function ClassModal({
  classData,
  onClose,
  onSave,
}: {
  classData: Class | null
  onClose: () => void
  onSave: () => void
}) {
  const [name, setName] = useState(classData?.name || '')
  const [description, setDescription] = useState(classData?.description || '')
  const [startDate, setStartDate] = useState(classData?.start_date || '')
  const [endDate, setEndDate] = useState(classData?.end_date || '')
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const data = { name, description, start_date: startDate, end_date: endDate }

    if (classData) {
      await supabase.from('classes').update(data).eq('id', classData.id)
    } else {
      await supabase.from('classes').insert(data)
    }

    setLoading(false)
    onSave()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">
          {classData ? '클래스 수정' : '새 클래스 생성'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              클래스명 *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="예: Python 기초 1기"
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
              rows={3}
              placeholder="클래스에 대한 설명"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                시작일 *
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                종료일 *
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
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
