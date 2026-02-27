'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Class, Profile } from '@/types/database'

interface ClassStats {
  studentCount: number
  lectureCount: number
  assignmentCount: number
  todayAttendanceRate: number
  lectureProgressRate: number
  submissionRate: number
  unansweredQuestions: number
}

export default function ClassDashboardPage() {
  const params = useParams()
  const classId = params.id as string
  const [classData, setClassData] = useState<Class | null>(null)
  const [stats, setStats] = useState<ClassStats | null>(null)
  const [recentStudents, setRecentStudents] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    if (classId) {
      fetchClassData()
    }
  }, [classId])

  const fetchClassData = async () => {
    // 클래스 정보
    const { data: cls } = await supabase
      .from('classes')
      .select('*')
      .eq('id', classId)
      .single()
    setClassData(cls)

    if (!cls) {
      setLoading(false)
      return
    }

    const today = new Date().toISOString().split('T')[0]

    // 통계 데이터 조회
    const [
      enrollmentsRes,
      lecturesRes,
      assignmentsRes,
      progressRes,
      submissionsRes,
      attendancesRes,
      questionsRes,
    ] = await Promise.all([
      supabase.from('enrollments').select('user_id, user:profiles(*)').eq('class_id', classId),
      supabase.from('lectures').select('id').eq('class_id', classId),
      supabase.from('assignments').select('id').eq('class_id', classId),
      supabase.from('lecture_progress').select('user_id, lecture_id').eq('completed', true),
      supabase.from('submissions').select('user_id, assignment_id'),
      supabase.from('attendances').select('user_id').eq('class_id', classId).eq('date', today),
      supabase.from('questions').select('*, answers(id)').eq('class_id', classId),
    ])

    const studentIds = enrollmentsRes.data?.map((e) => e.user_id) || []
    const students = enrollmentsRes.data?.map((e: any) => e.user).filter(Boolean) || []
    const lectureIds = lecturesRes.data?.map((l) => l.id) || []
    const assignmentIds = assignmentsRes.data?.map((a) => a.id) || []

    // 수강 진행률
    const totalLectureProgress = studentIds.length * lectureIds.length
    const completedProgress = progressRes.data?.filter(
      (p) => studentIds.includes(p.user_id) && lectureIds.includes(p.lecture_id)
    ).length || 0
    const lectureProgressRate = totalLectureProgress > 0
      ? Math.round((completedProgress / totalLectureProgress) * 100)
      : 0

    // 과제 제출률
    const totalSubmissions = studentIds.length * assignmentIds.length
    const submittedCount = submissionsRes.data?.filter(
      (s) => studentIds.includes(s.user_id) && assignmentIds.includes(s.assignment_id)
    ).length || 0
    const submissionRate = totalSubmissions > 0
      ? Math.round((submittedCount / totalSubmissions) * 100)
      : 0

    // 오늘 출석률
    const todayAttendanceCount = attendancesRes.data?.length || 0
    const todayAttendanceRate = studentIds.length > 0
      ? Math.round((todayAttendanceCount / studentIds.length) * 100)
      : 0

    // 미답변 질문
    const unansweredQuestions = (questionsRes.data || []).filter(
      (q: any) => !q.answers || q.answers.length === 0
    ).length

    setStats({
      studentCount: studentIds.length,
      lectureCount: lectureIds.length,
      assignmentCount: assignmentIds.length,
      todayAttendanceRate,
      lectureProgressRate,
      submissionRate,
      unansweredQuestions,
    })

    setRecentStudents(students.slice(0, 5))
    setLoading(false)
  }

  if (loading) {
    return <div className="text-center py-10">로딩 중...</div>
  }

  if (!classData) {
    return (
      <div className="bg-white rounded-xl p-8 text-center text-gray-500">
        클래스를 찾을 수 없습니다.
      </div>
    )
  }

  const isActive = new Date(classData.start_date) <= new Date() && new Date() <= new Date(classData.end_date)
  const isUpcoming = new Date(classData.start_date) > new Date()
  const isEnded = new Date(classData.end_date) < new Date()

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link href="/admin/classes" className="text-gray-500 hover:text-gray-700">
              ← 클래스 목록
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{classData.name}</h1>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-sm text-gray-500">
              {new Date(classData.start_date).toLocaleDateString('ko-KR')} ~ {new Date(classData.end_date).toLocaleDateString('ko-KR')}
            </span>
            {isActive && <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded">진행중</span>}
            {isUpcoming && <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded">예정</span>}
            {isEnded && <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">종료</span>}
          </div>
          {classData.description && (
            <p className="text-gray-600 mt-2">{classData.description}</p>
          )}
        </div>
      </div>

      {/* 빠른 메뉴 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Link
          href={`/admin/classes/${classId}/students`}
          className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow text-center"
        >
          <span className="text-3xl">👥</span>
          <p className="font-medium mt-2">수강생 관리</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{stats?.studentCount || 0}명</p>
        </Link>

        <Link
          href={`/admin/classes/${classId}/lectures`}
          className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow text-center"
        >
          <span className="text-3xl">📚</span>
          <p className="font-medium mt-2">강의 관리</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{stats?.lectureCount || 0}개</p>
        </Link>

        <Link
          href={`/admin/classes/${classId}/attendance`}
          className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow text-center"
        >
          <span className="text-3xl">✅</span>
          <p className="font-medium mt-2">출석 관리</p>
          <p className="text-2xl font-bold text-orange-600 mt-1">{stats?.todayAttendanceRate || 0}%</p>
        </Link>

        <Link
          href={`/admin/classes/${classId}/assignments`}
          className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow text-center"
        >
          <span className="text-3xl">📝</span>
          <p className="font-medium mt-2">과제 관리</p>
          <p className="text-2xl font-bold text-green-600 mt-1">{stats?.assignmentCount || 0}개</p>
        </Link>

        <Link
          href={`/admin/classes/${classId}/qna`}
          className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow text-center"
        >
          <span className="text-3xl">💬</span>
          <p className="font-medium mt-2">Q&A 관리</p>
          {(stats?.unansweredQuestions || 0) > 0 ? (
            <p className="text-2xl font-bold text-red-600 mt-1">미답변 {stats?.unansweredQuestions}개</p>
          ) : (
            <p className="text-sm text-gray-500 mt-1">모두 답변 완료</p>
          )}
        </Link>
      </div>

      {/* 진행 현황 */}
      <div className="bg-white rounded-xl p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">진행 현황</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* 수강 진행률 */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">수강 진행률</span>
              <span className="font-semibold text-blue-600">{stats?.lectureProgressRate || 0}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-blue-500 h-3 rounded-full transition-all"
                style={{ width: `${stats?.lectureProgressRate || 0}%` }}
              />
            </div>
          </div>

          {/* 과제 제출률 */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">과제 제출률</span>
              <span className="font-semibold text-green-600">{stats?.submissionRate || 0}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-green-500 h-3 rounded-full transition-all"
                style={{ width: `${stats?.submissionRate || 0}%` }}
              />
            </div>
          </div>

          {/* 오늘 출석률 */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">오늘 출석률</span>
              <span className="font-semibold text-orange-600">{stats?.todayAttendanceRate || 0}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-orange-500 h-3 rounded-full transition-all"
                style={{ width: `${stats?.todayAttendanceRate || 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 수강생 미리보기 */}
      {recentStudents.length > 0 && (
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-900">수강생</h2>
            <Link href={`/admin/classes/${classId}/students`} className="text-sm text-blue-600 hover:text-blue-800">
              전체 보기 →
            </Link>
          </div>
          <div className="space-y-3">
            {recentStudents.map((student) => (
              <div key={student.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-medium">
                    {student.name?.[0] || '?'}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{student.name}</p>
                    <p className="text-sm text-gray-500">{student.email}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
