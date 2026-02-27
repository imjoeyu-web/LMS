'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Class, Lecture, LectureProgress } from '@/types/database'

interface EnrollmentWithClass {
  class: Class
}

interface LectureWithProgress extends Lecture {
  progress: LectureProgress | null
}

export default function LecturesPage() {
  const [enrollments, setEnrollments] = useState<EnrollmentWithClass[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [lectures, setLectures] = useState<LectureWithProgress[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedLecture, setSelectedLecture] = useState<LectureWithProgress | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchEnrollments()
  }, [])

  useEffect(() => {
    if (selectedClassId) {
      fetchLectures()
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

  const fetchLectures = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: lecturesData } = await supabase
      .from('lectures')
      .select('*')
      .eq('class_id', selectedClassId)
      .order('order_num')

    // 진행률 조회
    const { data: progressData } = await supabase
      .from('lecture_progress')
      .select('*')
      .eq('user_id', user.id)

    const lecturesWithProgress = (lecturesData || []).map((lecture) => ({
      ...lecture,
      progress: progressData?.find((p) => p.lecture_id === lecture.id) || null,
    }))

    setLectures(lecturesWithProgress)
  }

  const markAsCompleted = async (lectureId: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    await supabase.from('lecture_progress').upsert({
      user_id: user.id,
      lecture_id: lectureId,
      completed: true,
      completed_at: new Date().toISOString(),
    })

    fetchLectures()
  }

  const completedCount = lectures.filter((l) => l.progress?.completed).length
  const totalCount = lectures.length
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">내 강의</h1>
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
          {/* 진행률 */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">수강 진행률</span>
              <span className="text-sm text-gray-500">{completedCount}/{totalCount} 완료</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-blue-600 h-3 rounded-full transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-right text-sm text-blue-600 font-medium mt-1">{progressPercent}%</p>
          </div>

          {/* 강의 목록 */}
          {lectures.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center text-gray-500">
              등록된 강의가 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {lectures.map((lecture) => (
                <div
                  key={lecture.id}
                  onClick={() => setSelectedLecture(lecture)}
                  className={`bg-white rounded-xl p-4 shadow-sm cursor-pointer hover:shadow-md transition-shadow flex items-center gap-4 ${
                    lecture.progress?.completed ? 'border-l-4 border-green-500' : ''
                  }`}
                >
                  <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-semibold">
                    {lecture.order_num}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium text-gray-900">{lecture.title}</h3>
                    {lecture.description && (
                      <p className="text-sm text-gray-500">{lecture.description}</p>
                    )}
                  </div>
                  {lecture.progress?.completed ? (
                    <span className="px-3 py-1 text-xs bg-green-100 text-green-700 rounded-full">완료</span>
                  ) : (
                    <span className="px-3 py-1 text-xs bg-gray-100 text-gray-600 rounded-full">미완료</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 강의 상세 모달 */}
      {selectedLecture && (
        <LectureModal
          lecture={selectedLecture}
          onClose={() => setSelectedLecture(null)}
          onComplete={() => {
            markAsCompleted(selectedLecture.id)
            setSelectedLecture(null)
          }}
        />
      )}
    </div>
  )
}

function LectureModal({
  lecture,
  onClose,
  onComplete,
}: {
  lecture: LectureWithProgress
  onClose: () => void
  onComplete: () => void
}) {
  // YouTube 임베드 URL 변환
  const getEmbedUrl = (url: string) => {
    const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&]+)/)
    if (youtubeMatch) {
      return `https://www.youtube.com/embed/${youtubeMatch[1]}`
    }
    return url
  }

  const isYoutube = lecture.video_url.includes('youtube') || lecture.video_url.includes('youtu.be')

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h2 className="text-xl font-bold">{lecture.title}</h2>
              {lecture.description && (
                <p className="text-gray-500 mt-1">{lecture.description}</p>
              )}
            </div>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">
              ×
            </button>
          </div>

          {/* 영상 */}
          <div className="bg-gray-900 rounded-lg overflow-hidden mb-6">
            {isYoutube ? (
              <iframe
                src={getEmbedUrl(lecture.video_url)}
                className="w-full aspect-video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="p-8 text-center">
                <a
                  href={lecture.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300"
                >
                  외부 링크로 이동 →
                </a>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
            >
              닫기
            </button>
            {!lecture.progress?.completed && (
              <button
                onClick={onComplete}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
              >
                수강 완료
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
