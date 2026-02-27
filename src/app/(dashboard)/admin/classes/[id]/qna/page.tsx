'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import type { Question, Answer, Class, Profile } from '@/types/database'

interface QuestionWithDetails extends Question {
  user: Profile
  answers: (Answer & { user: Profile })[]
}

export default function ClassQnAPage() {
  const params = useParams()
  const classId = params.id as string
  const [classData, setClassData] = useState<Class | null>(null)
  const [questions, setQuestions] = useState<QuestionWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionWithDetails | null>(null)
  const [filter, setFilter] = useState<'all' | 'unanswered'>('all')
  const supabase = createClient()

  useEffect(() => {
    if (classId) {
      fetchData()
    }
  }, [classId])

  const fetchData = async () => {
    const [classRes, questionsRes] = await Promise.all([
      supabase.from('classes').select('*').eq('id', classId).single(),
      supabase
        .from('questions')
        .select(`
          *,
          user:profiles(*),
          answers(*, user:profiles(*))
        `)
        .eq('class_id', classId)
        .order('created_at', { ascending: false }),
    ])

    setClassData(classRes.data)
    setQuestions(questionsRes.data || [])
    setLoading(false)
  }

  const openQuestionDetail = (question: QuestionWithDetails) => {
    setSelectedQuestion(question)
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

  const filteredQuestions = filter === 'unanswered'
    ? questions.filter((q) => !q.answers || q.answers.length === 0)
    : questions

  const unansweredCount = questions.filter((q) => !q.answers || q.answers.length === 0).length

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Link href={`/admin/classes/${classId}`} className="text-gray-500 hover:text-gray-700">
            ← {classData.name}
          </Link>
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Q&A 관리</h1>
      </div>

      {/* 통계 및 필터 */}
      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg text-sm ${
              filter === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            전체 ({questions.length})
          </button>
          <button
            onClick={() => setFilter('unanswered')}
            className={`px-4 py-2 rounded-lg text-sm ${
              filter === 'unanswered'
                ? 'bg-red-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            미답변 ({unansweredCount})
          </button>
        </div>
      </div>

      {/* 질문 목록 */}
      {filteredQuestions.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          {filter === 'unanswered' ? '미답변 질문이 없습니다.' : '등록된 질문이 없습니다.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((question) => (
            <div
              key={question.id}
              onClick={() => openQuestionDetail(question)}
              className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {question.is_public ? (
                      <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded">공개</span>
                    ) : (
                      <span className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">비공개</span>
                    )}
                    {question.answers?.length > 0 ? (
                      <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded">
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
                <span>{new Date(question.created_at).toLocaleString('ko-KR')}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedQuestion && (
        <QuestionDetailModal
          question={selectedQuestion}
          onClose={() => setSelectedQuestion(null)}
          onAnswerAdded={() => {
            setSelectedQuestion(null)
            fetchData()
          }}
        />
      )}
    </div>
  )
}

function QuestionDetailModal({
  question,
  onClose,
  onAnswerAdded,
}: {
  question: QuestionWithDetails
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

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    await supabase.from('answers').insert({
      question_id: question.id,
      user_id: user.id,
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
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            ✕
          </button>
        </div>

        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <p className="text-gray-700 whitespace-pre-wrap">{question.content}</p>
        </div>

        {/* 기존 답변 */}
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

        {/* 답변 작성 */}
        <form onSubmit={handleSubmitAnswer} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              답변 작성
            </label>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={4}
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
      </div>
    </div>
  )
}
