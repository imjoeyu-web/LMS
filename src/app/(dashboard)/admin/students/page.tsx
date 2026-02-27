'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Profile, Class, Enrollment } from '@/types/database'

interface StudentWithEnrollments extends Profile {
  enrollments: (Enrollment & { class: Class })[]
}

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentWithEnrollments[]>([])
  const [classes, setClasses] = useState<Class[]>([])
  const [loading, setLoading] = useState(true)
  const [showEnrollModal, setShowEnrollModal] = useState(false)
  const [selectedStudent, setSelectedStudent] = useState<Profile | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const [studentsRes, classesRes] = await Promise.all([
      supabase
        .from('profiles')
        .select(`
          *,
          enrollments(*, class:classes(*))
        `)
        .eq('role', 'student')
        .order('created_at', { ascending: false }),
      supabase.from('classes').select('*').order('name'),
    ])

    setStudents(studentsRes.data || [])
    setClasses(classesRes.data || [])
    setLoading(false)
  }

  const openEnrollModal = (student: Profile) => {
    setSelectedStudent(student)
    setShowEnrollModal(true)
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">수강생 관리</h1>
      </div>

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : students.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 수강생이 없습니다.
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">이름</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">이메일</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">연락처</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">등록 클래스</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {students.map((student) => (
                <tr key={student.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{student.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{student.email}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{student.phone || '-'}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {student.enrollments?.length > 0 ? (
                        student.enrollments.map((enrollment) => (
                          <span
                            key={enrollment.id}
                            className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded"
                          >
                            {enrollment.class?.name}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-gray-400">없음</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => openEnrollModal(student)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      클래스 등록
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showEnrollModal && selectedStudent && (
        <EnrollModal
          student={selectedStudent}
          classes={classes}
          enrolledClassIds={
            students
              .find((s) => s.id === selectedStudent.id)
              ?.enrollments?.map((e) => e.class_id) || []
          }
          onClose={() => setShowEnrollModal(false)}
          onSave={() => {
            setShowEnrollModal(false)
            fetchData()
          }}
        />
      )}
    </div>
  )
}

function EnrollModal({
  student,
  classes,
  enrolledClassIds,
  onClose,
  onSave,
}: {
  student: Profile
  classes: Class[]
  enrolledClassIds: string[]
  onClose: () => void
  onSave: () => void
}) {
  const [selectedClassId, setSelectedClassId] = useState('')
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const availableClasses = classes.filter((c) => !enrolledClassIds.includes(c.id))

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedClassId) return

    setLoading(true)
    await supabase.from('enrollments').insert({
      user_id: student.id,
      class_id: selectedClassId,
    })
    setLoading(false)
    onSave()
  }

  const handleUnenroll = async (classId: string) => {
    if (!confirm('수강 등록을 취소하시겠습니까?')) return
    await supabase
      .from('enrollments')
      .delete()
      .eq('user_id', student.id)
      .eq('class_id', classId)
    onSave()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">
          {student.name}님 클래스 등록
        </h2>

        {/* 현재 등록된 클래스 */}
        {enrolledClassIds.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-700 mb-2">등록된 클래스</h3>
            <div className="space-y-2">
              {classes
                .filter((c) => enrolledClassIds.includes(c.id))
                .map((cls) => (
                  <div
                    key={cls.id}
                    className="flex justify-between items-center bg-gray-50 px-3 py-2 rounded-lg"
                  >
                    <span className="text-sm">{cls.name}</span>
                    <button
                      onClick={() => handleUnenroll(cls.id)}
                      className="text-red-600 hover:text-red-800 text-xs"
                    >
                      등록 취소
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* 새 클래스 등록 */}
        <form onSubmit={handleEnroll} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              새 클래스 등록
            </label>
            {availableClasses.length > 0 ? (
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">클래스 선택</option>
                {availableClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm text-gray-500">등록 가능한 클래스가 없습니다.</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
            >
              닫기
            </button>
            {availableClasses.length > 0 && (
              <button
                type="submit"
                disabled={loading || !selectedClassId}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? '등록 중...' : '등록'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
