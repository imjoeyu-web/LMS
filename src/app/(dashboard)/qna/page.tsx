'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Class, Question, Answer, Profile } from '@/types/database'

interface EnrollmentWithClass {
  class: Class
}

interface QuestionWithDetails extends Question {
  user: Profile
  class: Class
  answers: (Answer & { user: Profile })[]
}

type TabType = 'my' | 'public'

export default function QnAPage() {
  const [enrollments, setEnrollments] = useState<EnrollmentWithClass[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [questions, setQuestions] = useState<QuestionWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionWithDetails | null>(null)
  const [currentUserId, setCurrentUserId] = useState<string>('')
  const [activeTab, setActiveTab] = useState<TabType>('my')
  const supabase = createClient()

  useEffect(() => {
    fetchEnrollments()
  }, [])

  useEffect(() => {
    if (selectedClassId || activeTab === 'public') {
      fetchQuestions()
    }
  }, [selectedClassId, activeTab])

  const fetchEnrollments = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    setCurrentUserId(user.id)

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

  const fetchQuestions = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const classIds = enrollments.map((e) => e.class.id)

    if (activeTab === 'my') {
      // 내 질문만
      const { data } = await supabase
        .from('questions')
        .select(`
          *,
          user:profiles(*),
          class:classes(*),
          answers(*, user:profiles(*))
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      setQuestions(data || [])
    } else {
      // 공개 질문 (내 클래스들)
      const { data } = await supabase
        .from('questions')
        .select(`
          *,
          user:profiles(*),
          class:classes(*),
          answers(*, user:profiles(*))
        `)
        .eq('is_public', true)
        .in('class_id', classIds)
        .order('created_at', { ascending: false })

      setQuestions(data || [])
    }
  }

  const myQuestions = questions.filter((q) => q.user_id === currentUserId)
  const publicQuestions = questions.filter((q) => q.is_public)

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Q&A</h1>
        <div className="flex gap-2">
          <Link
            href="/faq"
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
          >
            FAQ 보기
          </Link>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            + 질문하기
          </button>
        </div>
      </div>

      {/* 탭 */}
      <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-lg w-fit">
        <button
          onClick={() => setActiveTab('my')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'my'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          내 질문
        </button>
        <button
          onClick={() => setActiveTab('public')}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'public'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          공개 질문
        </button>
      </div>

      {/* 클래스 필터 (공개 질문 탭에서만) */}
      {activeTab === 'public' && enrollments.length > 0 && (
        <div className="mb-6">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">전체 클래스</option>
            {enrollments.map((enrollment) => (
              <option key={enrollment.class.id} value={enrollment.class.id}>
                {enrollment.class.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : enrollments.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 클래스가 없습니다.
        </div>
      ) : questions.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          {activeTab === 'my'
            ? '아직 질문을 작성하지 않았습니다. 궁금한 점을 질문해보세요!'
            : '공개된 질문이 없습니다.'}
        </div>
      ) : (
        <div className="space-y-4">
          {questions
            .filter((q) =>
              activeTab === 'public' && selectedClassId
                ? q.class_id === selectedClassId
                : true
            )
            .map((question) => (
              <div
                key={question.id}
                onClick={() => setSelectedQuestion(question)}
                className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">
                        {question.class?.name}
                      </span>
                      {question.is_public ? (
                        <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded">공개</span>
                      ) : (
                        <span className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">비공개</span>
                      )}
                      {question.user_id === currentUserId && (
                        <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded">내 질문</span>
                      )}
                      {question.answers?.length > 0 ? (
                        <span className="px-2 py-0.5 text-xs bg-purple-100 text-purple-700 rounded">
                          답변 {question.answers.length}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded">미답변</span>
                      )}
                    </div>
                    <h3 className="font-semibold text-gray-900">{question.title}</h3>
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{question.content}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center mt-4 text-xs text-gray-400">
                  <span>{question.user?.name}</span>
                  <span>{new Date(question.created_at).toLocaleDateString('ko-KR')}</span>
                </div>
              </div>
            ))}
        </div>
      )}

      {/* 질문 작성 모달 */}
      {showCreateModal && (
        <CreateQuestionModal
          enrollments={enrollments}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false)
            fetchQuestions()
          }}
        />
      )}

      {/* 질문 상세 모달 */}
      {selectedQuestion && (
        <QuestionDetailModal
          question={selectedQuestion}
          currentUserId={currentUserId}
          onClose={() => setSelectedQuestion(null)}
          onAnswerAdded={() => {
            setSelectedQuestion(null)
            fetchQuestions()
          }}
        />
      )}
    </div>
  )
}

function CreateQuestionModal({
  enrollments,
  onClose,
  onCreated,
}: {
  enrollments: EnrollmentWithClass[]
  onClose: () => void
  onCreated: () => void
}) {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [classId, setClassId] = useState(enrollments[0]?.class.id || '')
  const [isPublic, setIsPublic] = useState(true)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    await supabase.from('questions').insert({
      class_id: classId,
      user_id: user.id,
      title,
      content,
      is_public: isPublic,
    })

    setLoading(false)
    onCreated()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-lg">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">질문하기</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              클래스 선택 *
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {enrollments.map((enrollment) => (
                <option key={enrollment.class.id} value={enrollment.class.id}>
                  {enrollment.class.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              제목 *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="질문 제목을 입력하세요"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              내용 *
            </label>
            <textarea
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={5}
              placeholder="질문 내용을 자세히 작성해주세요"
            />
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                checked={isPublic}
                onChange={() => setIsPublic(true)}
                className="text-blue-600"
              />
              <span className="text-sm text-gray-700">공개 (다른 수강생도 볼 수 있음)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                checked={!isPublic}
                onChange={() => setIsPublic(false)}
                className="text-blue-600"
              />
              <span className="text-sm text-gray-700">비공개</span>
            </label>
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
              {loading ? '등록 중...' : '질문 등록'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function QuestionDetailModal({
  question,
  currentUserId,
  onClose,
  onAnswerAdded,
}: {
  question: QuestionWithDetails
  currentUserId: string
  onClose: () => void
  onAnswerAdded: () => void
}) {
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!answer.trim()) return

    setLoading(true)

    await supabase.from('answers').insert({
      question_id: question.id,
      user_id: currentUserId,
      content: answer,
    })

    setLoading(false)
    onAnswerAdded()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-start mb-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">
                {question.class?.name}
              </span>
              {question.is_public ? (
                <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded">공개</span>
              ) : (
                <span className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">비공개</span>
              )}
            </div>
            <h2 className="text-xl font-bold">{question.title}</h2>
            <p className="text-sm text-gray-500">
              {question.user?.name} · {new Date(question.created_at).toLocaleString('ko-KR')}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">
            ×
          </button>
        </div>

        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <p className="text-gray-700 whitespace-pre-wrap">{question.content}</p>
        </div>

        {/* 답변 목록 */}
        {question.answers?.length > 0 && (
          <div className="space-y-4 mb-6">
            <h3 className="font-semibold text-gray-900">답변 ({question.answers.length})</h3>
            {question.answers.map((ans) => (
              <div key={ans.id} className="border-l-4 border-blue-500 pl-4 py-2">
                <p className="text-gray-700 whitespace-pre-wrap">{ans.content}</p>
                <p className="text-xs text-gray-500 mt-2">
                  {ans.user?.name} · {new Date(ans.created_at).toLocaleString('ko-KR')}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* 답변 작성 (공개 질문만) */}
        {question.is_public && (
          <form onSubmit={handleSubmitAnswer} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                답변 작성
              </label>
              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows={3}
                placeholder="답변을 입력하세요..."
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                닫기
              </button>
              <button
                type="submit"
                disabled={loading || !answer.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? '등록 중...' : '답변 등록'}
              </button>
            </div>
          </form>
        )}

        {!question.is_public && (
          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
            >
              닫기
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
