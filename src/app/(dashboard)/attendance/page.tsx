'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Class, Attendance } from '@/types/database'

interface EnrollmentWithClass {
  class: Class
}

export default function AttendancePage() {
  const [enrollments, setEnrollments] = useState<EnrollmentWithClass[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [attendances, setAttendances] = useState<Attendance[]>([])
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(null)
  const supabase = createClient()

  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    fetchEnrollments()
  }, [])

  useEffect(() => {
    if (selectedClassId) {
      fetchAttendances()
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

  const fetchAttendances = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data } = await supabase
      .from('attendances')
      .select('*')
      .eq('user_id', user.id)
      .eq('class_id', selectedClassId)
      .order('date', { ascending: false })

    setAttendances(data || [])
    setTodayAttendance(data?.find((a) => a.date === today) || null)
  }

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)
    setSubmitting(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // 출석 코드 확인
    const { data: codeData } = await supabase
      .from('attendance_codes')
      .select('*')
      .eq('class_id', selectedClassId)
      .eq('date', today)
      .single()

    if (!codeData) {
      setMessage({ type: 'error', text: '오늘의 출석 코드가 없습니다.' })
      setSubmitting(false)
      return
    }

    if (codeData.code.toUpperCase() !== code.toUpperCase()) {
      setMessage({ type: 'error', text: '출석 코드가 일치하지 않습니다.' })
      setSubmitting(false)
      return
    }

    if (new Date(codeData.expires_at) < new Date()) {
      setMessage({ type: 'error', text: '출석 코드가 만료되었습니다.' })
      setSubmitting(false)
      return
    }

    // 출석 등록
    const { error } = await supabase.from('attendances').insert({
      user_id: user.id,
      class_id: selectedClassId,
      date: today,
    })

    if (error) {
      if (error.code === '23505') {
        setMessage({ type: 'error', text: '이미 출석 처리되었습니다.' })
      } else {
        setMessage({ type: 'error', text: '출석 처리 중 오류가 발생했습니다.' })
      }
    } else {
      setMessage({ type: 'success', text: '출석이 완료되었습니다!' })
      setCode('')
      fetchAttendances()
    }

    setSubmitting(false)
  }

  const selectedClass = enrollments.find((e) => e.class.id === selectedClassId)?.class

  // 출석률 계산
  const getAttendanceRate = () => {
    if (!selectedClass) return 0
    const startDate = new Date(selectedClass.start_date)
    const endDate = new Date(selectedClass.end_date)
    const now = new Date()
    const effectiveEnd = now < endDate ? now : endDate

    let totalDays = 0
    const current = new Date(startDate)
    while (current <= effectiveEnd) {
      const day = current.getDay()
      if (day !== 0 && day !== 6) totalDays++ // 주말 제외
      current.setDate(current.getDate() + 1)
    }

    return totalDays > 0 ? Math.round((attendances.length / totalDays) * 100) : 0
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">출석</h1>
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
          {/* 오늘 출석 */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">오늘의 출석</h2>

            {todayAttendance ? (
              <div className="text-center py-8">
                <div className="text-6xl mb-4">✅</div>
                <p className="text-xl font-semibold text-green-600">출석 완료!</p>
                <p className="text-sm text-gray-500 mt-2">
                  {new Date(todayAttendance.checked_at).toLocaleTimeString('ko-KR')}에 출석했습니다.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitCode} className="space-y-4">
                {message && (
                  <div
                    className={`p-3 rounded-lg text-sm ${
                      message.type === 'success'
                        ? 'bg-green-50 text-green-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {message.text}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    출석 코드 입력
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg text-center text-2xl tracking-widest uppercase focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="XXXXXX"
                    maxLength={6}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || code.length < 4}
                  className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? '확인 중...' : '출석하기'}
                </button>
              </form>
            )}
          </div>

          {/* 출석 현황 */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-gray-900">출석 현황</h2>
              <span className="text-sm text-gray-500">
                총 {attendances.length}회 출석 (출석률 {getAttendanceRate()}%)
              </span>
            </div>

            {attendances.length === 0 ? (
              <p className="text-center text-gray-500 py-4">출석 기록이 없습니다.</p>
            ) : (
              <div className="grid grid-cols-7 gap-2">
                {attendances.slice(0, 28).map((attendance) => (
                  <div
                    key={attendance.id}
                    className="aspect-square bg-green-100 rounded-lg flex flex-col items-center justify-center text-xs"
                    title={new Date(attendance.date).toLocaleDateString('ko-KR')}
                  >
                    <span className="text-green-600 font-medium">
                      {new Date(attendance.date).getDate()}
                    </span>
                    <span className="text-green-500">✓</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
