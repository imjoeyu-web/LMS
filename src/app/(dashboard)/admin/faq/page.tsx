'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { FAQ, Class } from '@/types/database'

interface FAQWithClass extends FAQ {
  class: Class | null
}

export default function FAQPage() {
  const [faqs, setFaqs] = useState<FAQWithClass[]>([])
  const [classes, setClasses] = useState<Class[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const [faqsRes, classesRes] = await Promise.all([
      supabase
        .from('faqs')
        .select('*, class:classes(*)')
        .order('order_num'),
      supabase.from('classes').select('*').order('name'),
    ])
    setFaqs(faqsRes.data || [])
    setClasses(classesRes.data || [])
    setLoading(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('정말 삭제하시겠습니까?')) return
    await supabase.from('faqs').delete().eq('id', id)
    fetchData()
  }

  const openEditModal = (faq: FAQ) => {
    setEditingFaq(faq)
    setShowModal(true)
  }

  const openCreateModal = () => {
    setEditingFaq(null)
    setShowModal(true)
  }

  // 카테고리별 그룹화
  const groupedFaqs = faqs.reduce((acc, faq) => {
    const category = faq.category || '일반'
    if (!acc[category]) acc[category] = []
    acc[category].push(faq)
    return acc
  }, {} as Record<string, FAQWithClass[]>)

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">FAQ 관리</h1>
        <button
          onClick={openCreateModal}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          + 새 FAQ
        </button>
      </div>

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : faqs.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 FAQ가 없습니다.
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedFaqs).map(([category, categoryFaqs]) => (
            <div key={category} className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="bg-gray-50 px-6 py-3 border-b">
                <h2 className="font-semibold text-gray-900">{category}</h2>
              </div>
              <div className="divide-y">
                {categoryFaqs.map((faq) => (
                  <div key={faq.id} className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-blue-600 font-medium">Q.</span>
                          <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">
                            {faq.class?.name || '전체'}
                          </span>
                        </div>
                        <p className="font-medium text-gray-900">{faq.question}</p>
                        <div className="mt-3 flex items-start gap-2">
                          <span className="text-green-600 font-medium">A.</span>
                          <p className="text-gray-600">{faq.answer}</p>
                        </div>
                      </div>
                      <div className="flex gap-2 ml-4">
                        <button
                          onClick={() => openEditModal(faq)}
                          className="text-blue-600 hover:text-blue-800 text-sm"
                        >
                          수정
                        </button>
                        <button
                          onClick={() => handleDelete(faq.id)}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <FAQModal
          faq={editingFaq}
          classes={classes}
          onClose={() => setShowModal(false)}
          onSave={() => {
            setShowModal(false)
            fetchData()
          }}
        />
      )}
    </div>
  )
}

function FAQModal({
  faq,
  classes,
  onClose,
  onSave,
}: {
  faq: FAQ | null
  classes: Class[]
  onClose: () => void
  onSave: () => void
}) {
  const [question, setQuestion] = useState(faq?.question || '')
  const [answer, setAnswer] = useState(faq?.answer || '')
  const [category, setCategory] = useState(faq?.category || '일반')
  const [classId, setClassId] = useState(faq?.class_id || '')
  const [orderNum, setOrderNum] = useState(faq?.order_num || 0)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const categories = ['일반', '수강', '출석', '과제', '기술지원', '기타']

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const data = {
      question,
      answer,
      category,
      class_id: classId || null,
      order_num: orderNum,
    }

    if (faq) {
      await supabase.from('faqs').update(data).eq('id', faq.id)
    } else {
      await supabase.from('faqs').insert(data)
    }

    setLoading(false)
    onSave()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-lg">
        <h2 className="text-xl font-bold mb-4">
          {faq ? 'FAQ 수정' : '새 FAQ'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                카테고리
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                대상 클래스
              </label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">전체</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>{cls.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              질문 *
            </label>
            <input
              type="text"
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="자주 묻는 질문"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              답변 *
            </label>
            <textarea
              required
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={4}
              placeholder="답변 내용"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              순서
            </label>
            <input
              type="number"
              value={orderNum}
              onChange={(e) => setOrderNum(Number(e.target.value))}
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
