'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Class, Profile } from '@/types/database'

interface StudentWithStats extends Profile {
  attendanceRate: number
  lectureProgressRate: number
  submissionRate: number
  attendanceCount: number
  totalAttendanceDays: number
  completedLectures: number
  totalLectures: number
  submittedAssignments: number
  totalAssignments: number
}

export default function ClassStudentsPage() {
  const params = useParams()
  const classId = params.id as string
  const [classData, setClassData] = useState<Class | null>(null)
  const [students, setStudents] = useState<StudentWithStats[]>([])
  const [allStudents, setAllStudents] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    if (classId) {
      fetchData()
    }
  }, [classId])

  const fetchData = async () => {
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

    // 등록된 수강생
    const { data: enrollments } = await supabase
      .from('enrollments')
      .select('user_id, user:profiles(*)')
      .eq('class_id', classId)

    const enrolledStudents = enrollments?.map((e: any) => e.user).filter(Boolean) || []

    // 전체 출석 일수 (해당 클래스에 출석 코드가 생성된 일수)
    const { data: attendanceCodes } = await supabase
      .from('attendance_codes')
      .select('date')
      .eq('class_id', classId)
    const totalAttendanceDays = attendanceCodes?.length || 0

    // 전체 강의 수
    const { data: lectures } = await supabase
      .from('lectures')
      .select('id')
      .eq('class_id', classId)
    const lectureIds = lectures?.map((l) => l.id) || []
    const totalLectures = lectureIds.length

    // 전체 과제 수
    const { data: assignments } = await supabase
      .from('assignments')
      .select('id')
      .eq('class_id', classId)
    const assignmentIds = assignments?.map((a) => a.id) || []
    const totalAssignments = assignmentIds.length

    // 각 수강생별 통계 조회
    const studentStats = await Promise.all(
      enrolledStudents.map(async (student: Profile) => {
        const [attendanceRes, progressRes, submissionRes] = await Promise.all([
          // 출석 횟수
          supabase
            .from('attendances')
            .select('id')
            .eq('class_id', classId)
            .eq('user_id', student.id),
          // 수강 완료한 강의
          supabase
            .from('lecture_progress')
            .select('lecture_id')
            .eq('user_id', student.id)
            .eq('completed', true)
            .in('lecture_id', lectureIds.length > 0 ? lectureIds : ['none']),
          // 제출한 과제
          supabase
            .from('submissions')
            .select('assignment_id')
            .eq('user_id', student.id)
            .in('assignment_id', assignmentIds.length > 0 ? assignmentIds : ['none']),
        ])

        const attendanceCount = attendanceRes.data?.length || 0
        const completedLectures = progressRes.data?.length || 0
        const submittedAssignments = submissionRes.data?.length || 0

        return {
          ...student,
          attendanceCount,
          totalAttendanceDays,
          completedLectures,
          totalLectures,
          submittedAssignments,
          totalAssignments,
          attendanceRate: totalAttendanceDays > 0 ? Math.round((attendanceCount / totalAttendanceDays) * 100) : 0,
          lectureProgressRate: totalLectures > 0 ? Math.round((completedLectures / totalLectures) * 100) : 0,
          submissionRate: totalAssignments > 0 ? Math.round((submittedAssignments / totalAssignments) * 100) : 0,
        }
      })
    )

    setStudents(studentStats)

    // 등록 가능한 전체 수강생 (미등록 수강생)
    const enrolledIds = enrolledStudents.map((s: Profile) => s.id)
    const { data: allStudentsData } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'student')
    setAllStudents(allStudentsData?.filter((s) => !enrolledIds.includes(s.id)) || [])

    setLoading(false)
  }

  const handleEnroll = async (studentId: string) => {
    await supabase.from('enrollments').insert({
      user_id: studentId,
      class_id: classId,
    })
    fetchData()
    setShowAddModal(false)
  }

  const handleUnenroll = async (studentId: string) => {
    if (!confirm('수강 등록을 취소하시겠습니까?')) return
    await supabase
      .from('enrollments')
      .delete()
      .eq('user_id', studentId)
      .eq('class_id', classId)
    fetchData()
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

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link href={`/admin/classes/${classId}`} className="text-gray-500 hover:text-gray-700">
              ← {classData.name}
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">수강생 관리</h1>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          + 수강생 추가
        </button>
      </div>

      {/* 통계 요약 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">총 수강생</p>
          <p className="text-2xl font-bold text-blue-600">{students.length}명</p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">평균 출석률</p>
          <p className="text-2xl font-bold text-orange-600">
            {students.length > 0
              ? Math.round(students.reduce((acc, s) => acc + s.attendanceRate, 0) / students.length)
              : 0}%
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">평균 수강률</p>
          <p className="text-2xl font-bold text-blue-600">
            {students.length > 0
              ? Math.round(students.reduce((acc, s) => acc + s.lectureProgressRate, 0) / students.length)
              : 0}%
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">평균 과제 제출률</p>
          <p className="text-2xl font-bold text-green-600">
            {students.length > 0
              ? Math.round(students.reduce((acc, s) => acc + s.submissionRate, 0) / students.length)
              : 0}%
          </p>
        </div>
      </div>

      {/* 수강생 목록 */}
      {students.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 수강생이 없습니다.
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">수강생</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">출석률</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">수강률</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">과제 제출률</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {students.map((student) => (
                <tr key={student.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-medium">
                        {student.name?.[0] || '?'}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{student.name}</p>
                        <p className="text-sm text-gray-500">{student.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-center">
                      <p className={`font-semibold ${student.attendanceRate >= 80 ? 'text-green-600' : student.attendanceRate >= 50 ? 'text-orange-600' : 'text-red-600'}`}>
                        {student.attendanceRate}%
                      </p>
                      <p className="text-xs text-gray-400">{student.attendanceCount}/{student.totalAttendanceDays}일</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-center">
                      <p className={`font-semibold ${student.lectureProgressRate >= 80 ? 'text-green-600' : student.lectureProgressRate >= 50 ? 'text-blue-600' : 'text-gray-600'}`}>
                        {student.lectureProgressRate}%
                      </p>
                      <p className="text-xs text-gray-400">{student.completedLectures}/{student.totalLectures}강</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-center">
                      <p className={`font-semibold ${student.submissionRate >= 80 ? 'text-green-600' : student.submissionRate >= 50 ? 'text-orange-600' : 'text-red-600'}`}>
                        {student.submissionRate}%
                      </p>
                      <p className="text-xs text-gray-400">{student.submittedAssignments}/{student.totalAssignments}개</p>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleUnenroll(student.id)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      등록 취소
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 수강생 추가 모달 */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">수강생 추가</h2>
              <button onClick={() => setShowAddModal(false)} className="text-gray-500 hover:text-gray-700">
                ✕
              </button>
            </div>

            {allStudents.length === 0 ? (
              <p className="text-center text-gray-500 py-8">추가할 수 있는 수강생이 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {allStudents.map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-medium text-sm">
                        {student.name?.[0] || '?'}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 text-sm">{student.name}</p>
                        <p className="text-xs text-gray-500">{student.email}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleEnroll(student.id)}
                      className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
                    >
                      추가
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowAddModal(false)}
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
