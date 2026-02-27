'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Assignment, Class, Submission, Profile } from '@/types/database'

interface AssignmentWithClass extends Assignment {
  class: Class
}

interface SubmissionWithUser extends Submission {
  user: Profile
}

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<AssignmentWithClass[]>([])
  const [classes, setClasses] = useState<Class[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [showSubmissionsModal, setShowSubmissionsModal] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null)
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [submissions, setSubmissions] = useState<SubmissionWithUser[]>([])
  const supabase = createClient()

  useEffect(() => {
    fetchClasses()
  }, [])

  useEffect(() => {
    if (selectedClassId) {
      fetchAssignments()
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

  const fetchAssignments = async () => {
    const { data } = await supabase
      .from('assignments')
      .select('*, class:classes(*)')
      .eq('class_id', selectedClassId)
      .order('due_date', { ascending: false })
    setAssignments(data || [])
  }

  const handleDelete = async (id: string) => {
    if (!confirm('정말 삭제하시겠습니까?')) return
    await supabase.from('assignments').delete().eq('id', id)
    fetchAssignments()
  }

  const openEditModal = (assignment: Assignment) => {
    setEditingAssignment(assignment)
    setShowModal(true)
  }

  const openCreateModal = () => {
    setEditingAssignment(null)
    setShowModal(true)
  }

  const openSubmissionsModal = async (assignment: Assignment) => {
    setSelectedAssignment(assignment)
    const { data } = await supabase
      .from('submissions')
      .select('*, user:profiles(*)')
      .eq('assignment_id', assignment.id)
      .order('submitted_at', { ascending: false })
    setSubmissions(data || [])
    setShowSubmissionsModal(true)
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">과제 관리</h1>
        <button
          onClick={openCreateModal}
          disabled={!selectedClassId}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          + 새 과제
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
      ) : assignments.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 과제가 없습니다.
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">과제명</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">마감일</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">상태</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {assignments.map((assignment) => {
                const isPastDue = new Date(assignment.due_date) < new Date()
                return (
                  <tr key={assignment.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{assignment.title}</div>
                      {assignment.description && (
                        <div className="text-sm text-gray-500 truncate max-w-md">{assignment.description}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {new Date(assignment.due_date).toLocaleString('ko-KR')}
                    </td>
                    <td className="px-6 py-4">
                      {isPastDue ? (
                        <span className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded">마감됨</span>
                      ) : (
                        <span className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">진행중</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => openSubmissionsModal(assignment)}
                        className="text-green-600 hover:text-green-800 text-sm"
                      >
                        제출현황
                      </button>
                      <button
                        onClick={() => openEditModal(assignment)}
                        className="text-blue-600 hover:text-blue-800 text-sm"
                      >
                        수정
                      </button>
                      <button
                        onClick={() => handleDelete(assignment.id)}
                        className="text-red-600 hover:text-red-800 text-sm"
                      >
                        삭제
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <AssignmentModal
          assignment={editingAssignment}
          classId={selectedClassId}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false)
            fetchAssignments()
          }}
        />
      )}

      {showSubmissionsModal && selectedAssignment && (
        <SubmissionsModal
          assignment={selectedAssignment}
          submissions={submissions}
          onClose={() => setShowSubmissionsModal(false)}
        />
      )}
    </div>
  )
}

function AssignmentModal({
  assignment,
  classId,
  onClose,
  onSave,
}: {
  assignment: Assignment | null
  classId: string
  onClose: () => void
  onSave: () => void
}) {
  const [title, setTitle] = useState(assignment?.title || '')
  const [description, setDescription] = useState(assignment?.description || '')
  const [dueDate, setDueDate] = useState(
    assignment?.due_date
      ? new Date(assignment.due_date).toISOString().slice(0, 16)
      : ''
  )
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const data = {
      title,
      description,
      due_date: new Date(dueDate).toISOString(),
      class_id: classId,
    }

    if (assignment) {
      await supabase.from('assignments').update(data).eq('id', assignment.id)
    } else {
      await supabase.from('assignments').insert(data)
    }

    setLoading(false)
    onSave()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md">
        <h2 className="text-xl font-bold mb-4">
          {assignment ? '과제 수정' : '새 과제 등록'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              과제명 *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="예: 1주차 과제"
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
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              마감일 *
            </label>
            <input
              type="datetime-local"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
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

function SubmissionsModal({
  assignment,
  submissions,
  onClose,
}: {
  assignment: Assignment
  submissions: SubmissionWithUser[]
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">{assignment.title} - 제출 현황</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            ✕
          </button>
        </div>

        {submissions.length === 0 ? (
          <p className="text-center text-gray-500 py-8">제출된 과제가 없습니다.</p>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">이름</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">제출일</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">제출물</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {submissions.map((submission) => (
                <tr key={submission.id}>
                  <td className="px-4 py-3 font-medium text-gray-900">{submission.user?.name}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {new Date(submission.submitted_at).toLocaleString('ko-KR')}
                  </td>
                  <td className="px-4 py-3">
                    {submission.file_url && (
                      <a
                        href={submission.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 text-sm mr-2"
                      >
                        파일 보기
                      </a>
                    )}
                    {submission.link_url && (
                      <a
                        href={submission.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 text-sm"
                      >
                        링크 보기
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="flex justify-end mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
