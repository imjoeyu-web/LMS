'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Class, Assignment, Submission } from '@/types/database'

interface EnrollmentWithClass {
  class: Class
}

interface AssignmentWithSubmission extends Assignment {
  submission: Submission | null
}

export default function AssignmentsPage() {
  const [enrollments, setEnrollments] = useState<EnrollmentWithClass[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [assignments, setAssignments] = useState<AssignmentWithSubmission[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedAssignment, setSelectedAssignment] = useState<AssignmentWithSubmission | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchEnrollments()
  }, [])

  useEffect(() => {
    if (selectedClassId) {
      fetchAssignments()
    }
  }, [selectedClassId])

  const fetchEnrollments = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data } = await supabase
      .from('enrollments')
      .select('*, class:classes(*)')
      .eq('user_id', user.id)

    setEnrollments(data || [])
    if (data && data.length > 0) {
      setSelectedClassId(data[0].class.id)
    }
    setLoading(false)
  }

  const fetchAssignments = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: assignmentsData } = await supabase
      .from('assignments')
      .select('*')
      .eq('class_id', selectedClassId)
      .order('due_date', { ascending: false })

    const { data: submissionsData } = await supabase
      .from('submissions')
      .select('*')
      .eq('user_id', user.id)

    const assignmentsWithSubmission = (assignmentsData || []).map((assignment) => ({
      ...assignment,
      submission: submissionsData?.find((s) => s.assignment_id === assignment.id) || null,
    }))

    setAssignments(assignmentsWithSubmission)
  }

  const submittedCount = assignments.filter((a) => a.submission).length
  const totalCount = assignments.length

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">과제</h1>
      </div>

      {/* 클래스 선택 */}
      <div className="mb-6">
        <select
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          {enrollments.map((enrollment) => (
            <option key={enrollment.class.id} value={enrollment.class.id}>
              {enrollment.class.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : enrollments.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 클래스가 없습니다.
        </div>
      ) : (
        <div className="space-y-6">
          {/* 제출 현황 */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-700">과제 제출 현황</span>
              <span className="text-sm text-gray-500">{submittedCount}/{totalCount} 제출</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 mt-2">
              <div
                className="bg-blue-600 h-3 rounded-full transition-all"
                style={{ width: totalCount > 0 ? `${(submittedCount / totalCount) * 100}%` : '0%' }}
              />
            </div>
          </div>

          {/* 과제 목록 */}
          {assignments.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center text-gray-500">
              등록된 과제가 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {assignments.map((assignment) => {
                const isPastDue = new Date(assignment.due_date) < new Date()
                return (
                  <div
                    key={assignment.id}
                    onClick={() => setSelectedAssignment(assignment)}
                    className={`bg-white rounded-xl p-4 shadow-sm cursor-pointer hover:shadow-md transition-shadow ${
                      assignment.submission ? 'border-l-4 border-green-500' : isPastDue ? 'border-l-4 border-red-500' : ''
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium text-gray-900">{assignment.title}</h3>
                        {assignment.description && (
                          <p className="text-sm text-gray-500 mt-1">{assignment.description}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-2">
                          마감: {new Date(assignment.due_date).toLocaleString('ko-KR')}
                        </p>
                      </div>
                      <div>
                        {assignment.submission ? (
                          <span className="px-3 py-1 text-xs bg-green-100 text-green-700 rounded-full">제출완료</span>
                        ) : isPastDue ? (
                          <span className="px-3 py-1 text-xs bg-red-100 text-red-700 rounded-full">미제출</span>
                        ) : (
                          <span className="px-3 py-1 text-xs bg-yellow-100 text-yellow-700 rounded-full">제출필요</span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* 과제 제출 모달 */}
      {selectedAssignment && (
        <SubmissionModal
          assignment={selectedAssignment}
          onClose={() => setSelectedAssignment(null)}
          onSubmit={() => {
            setSelectedAssignment(null)
            fetchAssignments()
          }}
        />
      )}
    </div>
  )
}

function SubmissionModal({
  assignment,
  onClose,
  onSubmit,
}: {
  assignment: AssignmentWithSubmission
  onClose: () => void
  onSubmit: () => void
}) {
  const [linkUrl, setLinkUrl] = useState(assignment.submission?.link_url || '')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const supabase = createClient()

  const isPastDue = new Date(assignment.due_date) < new Date()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!linkUrl.trim()) return

    setLoading(true)
    setMessage(null)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { error } = await supabase.from('submissions').upsert({
      assignment_id: assignment.id,
      user_id: user.id,
      link_url: linkUrl,
      submitted_at: new Date().toISOString(),
    })

    if (error) {
      setMessage({ type: 'error', text: '제출 중 오류가 발생했습니다.' })
    } else {
      setMessage({ type: 'success', text: '과제가 제출되었습니다!' })
      setTimeout(onSubmit, 1000)
    }

    setLoading(false)
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-lg">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="text-xl font-bold">{assignment.title}</h2>
            <p className="text-sm text-gray-500">
              마감: {new Date(assignment.due_date).toLocaleString('ko-KR')}
              {isPastDue && <span className="text-red-500 ml-2">(마감됨)</span>}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">
            ×
          </button>
        </div>

        {assignment.description && (
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-gray-700">{assignment.description}</p>
          </div>
        )}

        {assignment.submission && (
          <div className="bg-green-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-green-700">
              제출일: {new Date(assignment.submission.submitted_at).toLocaleString('ko-KR')}
            </p>
            {assignment.submission.link_url && (
              <a
                href={assignment.submission.link_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 text-sm"
              >
                제출한 링크 보기 →
              </a>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {message && (
            <div
              className={`p-3 rounded-lg text-sm ${
                message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {message.text}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              제출 링크 (GitHub, Google Drive 등)
            </label>
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="https://..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
            >
              닫기
            </button>
            <button
              type="submit"
              disabled={loading || !linkUrl.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? '제출 중...' : assignment.submission ? '다시 제출' : '제출하기'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
