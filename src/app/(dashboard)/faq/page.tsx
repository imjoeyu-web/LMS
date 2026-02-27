'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { FAQ, Class } from '@/types/database'

interface FAQWithClass extends FAQ {
  class: Class | null
}

export default function FAQPage() {
  const [faqs, setFaqs] = useState<FAQWithClass[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string>('전체')
  const supabase = createClient()

  useEffect(() => {
    fetchFaqs()
  }, [])

  const fetchFaqs = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // 등록된 클래스 ID 가져오기
    const { data: enrollments } = await supabase
      .from('enrollments')
      .select('class_id')
      .eq('user_id', user.id)

    const classIds = enrollments?.map((e) => e.class_id) || []

    // 전체 FAQ + 등록된 클래스 FAQ
    const { data } = await supabase
      .from('faqs')
      .select('*, class:classes(*)')
      .or(`class_id.is.null,class_id.in.(${classIds.join(',')})`)
      .order('order_num')

    setFaqs(data || [])
    setLoading(false)
  }

  const categories = ['전체', ...new Set(faqs.map((f) => f.category))]
  const filteredFaqs = selectedCategory === '전체'
    ? faqs
    : faqs.filter((f) => f.category === selectedCategory)

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id)
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">자주 묻는 질문</h1>
      </div>

      {/* 카테고리 필터 */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={`px-4 py-2 rounded-full text-sm transition-colors ${
              selectedCategory === category
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-10">로딩 중...</div>
      ) : filteredFaqs.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 FAQ가 없습니다.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFaqs.map((faq) => (
            <div
              key={faq.id}
              className="bg-white rounded-xl shadow-sm overflow-hidden"
            >
              <button
                onClick={() => toggleExpand(faq.id)}
                className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-gray-50"
              >
                <div className="flex items-center gap-3">
                  <span className="text-blue-600 font-bold">Q</span>
                  <span className="font-medium text-gray-900">{faq.question}</span>
                </div>
                <span className={`text-gray-400 transition-transform ${expandedId === faq.id ? 'rotate-180' : ''}`}>
                  ▼
                </span>
              </button>

              {expandedId === faq.id && (
                <div className="px-6 py-4 bg-gray-50 border-t">
                  <div className="flex items-start gap-3">
                    <span className="text-green-600 font-bold">A</span>
                    <p className="text-gray-700 whitespace-pre-wrap">{faq.answer}</p>
                  </div>
                  {faq.class && (
                    <p className="text-xs text-gray-400 mt-3">
                      해당 클래스: {faq.class.name}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
