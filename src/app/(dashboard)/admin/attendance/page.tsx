'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Class, AttendanceCode, Attendance, Profile } from '@/types/database'

interface AttendanceWithUser extends Attendance {
  user: Profile
}

export default function AttendancePage() {
  const [classes, setClasses] = useState<Class[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [attendanceCode, setAttendanceCode] = useState<AttendanceCode | null>(null)
  const [attendances, setAttendances] = useState<AttendanceWithUser[]>([])
  const [enrolledStudents, setEnrolledStudents] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    fetchClasses()
  }, [])

  useEffect(() => {
    if (selectedClassId && selectedDate) {
      fetchAttendanceData()
    }
  }, [selectedClassId, selectedDate])

  const fetchClasses = async () => {
    const { data } = await supabase.from('classes').select('*').order('name')
    setClasses(data || [])
    if (data && data.length > 0) {
      setSelectedClassId(data[0].id)
    }
    setLoading(false)
  }

  const fetchAttendanceData = async () => {
    // 출석 코드 조회
    const { data: codeData } = await supabase
      .from('attendance_codes')
      .select('*')
      .eq('class_id', selectedClassId)
      .eq('date', selectedDate)
      .single()
    setAttendanceCode(codeData)

    // 해당 날짜 출석 현황
    const { data: attendanceData } = await supabase
      .from('attendances')
      .select('*, user:profiles(*)')
      .eq('class_id', selectedClassId)
      .eq('date', selectedDate)
    setAttendances(attendanceData || [])

    // 등록된 수강생 목록
    const { data: enrollmentData } = await supabase
      .from('enrollments')
      .select('user:profiles(*)')
      .eq('class_id', selectedClassId)
    setEnrolledStudents(enrollmentData?.map((e: any) => e.user) || [])
  }

  const generateCode = async () => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase()
    const expiresAt = new Date()
    expiresAt.setHours(23, 59, 59, 999)

    const { data, error } = await supabase
      .from('attendance_codes')
      .upsert({
        class_id: selectedClassId,
        date: selectedDate,
        code,
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single()

    if (!error) {
      setAttendanceCode(data)
    }
  }

  const getAttendanceStatus = (userId: string) => {
    return attendances.some((a) => a.user_id === userId)
  }

  const attendedCount = attendances.length
  const totalCount = enrolledStudents.length
  const attendanceRate = totalCount > 0 ? Math.round((attendedCount / totalCount) * 100) : 0

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">출석 관리</h1>
      </div>

      {/* 필터 */}
      <div className="flex gap-4 mb-6">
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

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : !selectedClassId ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          클래스를 선택해주세요.
        </div>
      ) : (
        <div className="space-y-6">
          {/* 출석 코드 카드 */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">출석 코드</h2>
                <p className="text-sm text-gray-500">수강생이 입력할 출석 코드입니다.</p>
              </div>
              <button
                onClick={generateCode}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                {attendanceCode ? '코드 재생성' : '코드 생성'}
              </button>
            </div>

            {attendanceCode ? (
              <div className="mt-4 p-6 bg-blue-50 rounded-lg text-center">
                <p className="text-4xl font-bold text-blue-600 tracking-widest">
                  {attendanceCode.code}
                </p>
                <p className="text-sm text-gray-500 mt-2">
                  유효기간: {new Date(attendanceCode.expires_at).toLocaleString('ko-KR')}
                </p>
              </div>
            ) : (
              <div className="mt-4 p-6 bg-gray-50 rounded-lg text-center text-gray-500">
                출석 코드가 생성되지 않았습니다.
              </div>
            )}
          </div>

          {/* 출석 현황 */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-gray-900">출석 현황</h2>
              <div className="text-sm">
                <span className="text-gray-500">출석률: </span>
                <span className="font-semibold text-blue-600">
                  {attendedCount}/{totalCount} ({attendanceRate}%)
                </span>
              </div>
            </div>

            {enrolledStudents.length === 0 ? (
              <p className="text-center text-gray-500 py-4">등록된 수강생이 없습니다.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">이름</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">이메일</th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">상태</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">출석 시간</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {enrolledStudents.map((student) => {
                      const attended = getAttendanceStatus(student.id)
                      const attendanceRecord = attendances.find((a) => a.user_id === student.id)
                      return (
                        <tr key={student.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-medium text-gray-900">{student.name}</td>
                          <td className="px-4 py-3 text-sm text-gray-600">{student.email}</td>
                          <td className="px-4 py-3 text-center">
                            {attended ? (
                              <span className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">출석</span>
                            ) : (
                              <span className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">결석</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-500">
                            {attendanceRecord
                              ? new Date(attendanceRecord.checked_at).toLocaleTimeString('ko-KR')
                              : '-'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
