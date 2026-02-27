import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // 관리자 대시보드
  if (profile?.role === 'admin') {
    const today = new Date().toISOString().split('T')[0]
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

    // 기본 통계
    const [classesRes, studentsRes, totalQuestionsRes] = await Promise.all([
      supabase.from('classes').select('*').order('start_date', { ascending: false }),
      supabase.from('profiles').select('id', { count: 'exact' }).eq('role', 'student'),
      supabase.from('questions').select('id', { count: 'exact' }),
    ])

    const classes = classesRes.data || []

    // 각 클래스별 상세 데이터 조회
    const classStats = await Promise.all(
      classes.map(async (cls) => {
        const [enrollmentsRes, lecturesRes, progressRes, assignmentsRes, submissionsRes, attendancesRes] = await Promise.all([
          supabase.from('enrollments').select('user_id').eq('class_id', cls.id),
          supabase.from('lectures').select('id').eq('class_id', cls.id),
          supabase.from('lecture_progress').select('user_id, lecture_id').eq('completed', true),
          supabase.from('assignments').select('id').eq('class_id', cls.id),
          supabase.from('submissions').select('user_id, assignment_id'),
          supabase.from('attendances').select('user_id').eq('class_id', cls.id).eq('date', today),
        ])

        const studentIds = enrollmentsRes.data?.map((e) => e.user_id) || []
        const lectureIds = lecturesRes.data?.map((l) => l.id) || []
        const assignmentIds = assignmentsRes.data?.map((a) => a.id) || []

        // 수강 진행률 계산
        const totalLectureProgress = studentIds.length * lectureIds.length
        const completedProgress = progressRes.data?.filter(
          (p) => studentIds.includes(p.user_id) && lectureIds.includes(p.lecture_id)
        ).length || 0
        const lectureProgressRate = totalLectureProgress > 0
          ? Math.round((completedProgress / totalLectureProgress) * 100)
          : 0

        // 과제 제출률 계산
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

        return {
          ...cls,
          studentCount: studentIds.length,
          lectureProgressRate,
          submissionRate,
          todayAttendanceRate,
          todayAttendanceCount,
        }
      })
    )

    // 처리해야 할 태스크
    const [newQuestionsRes, unansweredQuestionsRes, todayAssignmentsRes, newAnnouncementsRes] = await Promise.all([
      // 최근 24시간 내 새 질문
      supabase
        .from('questions')
        .select('*, user:profiles(name), class:classes(name)')
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false }),
      // 미답변 질문 (answers가 없는 질문)
      supabase
        .from('questions')
        .select('*, user:profiles(name), class:classes(name), answers(id)')
        .order('created_at', { ascending: false }),
      // 오늘 마감 과제
      supabase
        .from('assignments')
        .select('*, class:classes(name)')
        .gte('due_date', today)
        .lt('due_date', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]),
      // 최근 공지사항
      supabase
        .from('announcements')
        .select('*')
        .gte('created_at', sevenDaysAgo)
        .order('created_at', { ascending: false })
        .limit(3),
    ])

    const newQuestions = newQuestionsRes.data || []
    const unansweredQuestions = (unansweredQuestionsRes.data || []).filter(
      (q: any) => !q.answers || q.answers.length === 0
    )
    const todayAssignments = todayAssignmentsRes.data || []

    // 진행 중인 클래스 (오늘 날짜가 시작일~종료일 사이)
    const activeClasses = classStats.filter((cls) => {
      const start = new Date(cls.start_date)
      const end = new Date(cls.end_date)
      const now = new Date()
      return start <= now && now <= end
    })

    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">
          안녕하세요, {profile?.name}님!
        </h1>

        {/* 전체 통계 */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard title="진행 중인 클래스" value={activeClasses.length} icon="🎓" color="blue" />
          <StatCard title="전체 수강생" value={studentsRes.count || 0} icon="👥" color="green" />
          <StatCard title="오늘 새 질문" value={newQuestions.length} icon="💬" color="purple" />
          <StatCard title="미답변 질문" value={unansweredQuestions.length} icon="❗" color="red" />
        </div>

        {/* 처리해야 할 태스크 */}
        {(unansweredQuestions.length > 0 || newQuestions.length > 0 || todayAssignments.length > 0) && (
          <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-xl p-6 text-white">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <span>⚡</span> 처리가 필요한 항목
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {unansweredQuestions.length > 0 && (
                <Link href="/admin/qna" className="bg-white/20 rounded-lg p-4 hover:bg-white/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">💬</span>
                    <div>
                      <p className="text-2xl font-bold">{unansweredQuestions.length}</p>
                      <p className="text-sm opacity-80">미답변 질문</p>
                    </div>
                  </div>
                </Link>
              )}
              {newQuestions.length > 0 && (
                <Link href="/admin/qna" className="bg-white/20 rounded-lg p-4 hover:bg-white/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">🆕</span>
                    <div>
                      <p className="text-2xl font-bold">{newQuestions.length}</p>
                      <p className="text-sm opacity-80">오늘 새 질문</p>
                    </div>
                  </div>
                </Link>
              )}
              {todayAssignments.length > 0 && (
                <Link href="/admin/assignments" className="bg-white/20 rounded-lg p-4 hover:bg-white/30 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">📝</span>
                    <div>
                      <p className="text-2xl font-bold">{todayAssignments.length}</p>
                      <p className="text-sm opacity-80">오늘 마감 과제</p>
                    </div>
                  </div>
                </Link>
              )}
            </div>

            {/* 최근 질문 미리보기 */}
            {unansweredQuestions.length > 0 && (
              <div className="mt-4 pt-4 border-t border-white/20">
                <p className="text-sm font-medium mb-2">최근 미답변 질문</p>
                <div className="space-y-2">
                  {unansweredQuestions.slice(0, 3).map((q: any) => (
                    <div key={q.id} className="bg-white/10 rounded-lg p-3 text-sm">
                      <p className="font-medium">{q.title}</p>
                      <p className="opacity-70">{q.user?.name} · {q.class?.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 클래스별 진행 현황 */}
        {activeClasses.length > 0 && (
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <span>📊</span> 클래스별 진행 현황
            </h2>
            <div className="space-y-4">
              {activeClasses.map((cls: any) => (
                <div key={cls.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-semibold text-gray-900">{cls.name}</h3>
                      <p className="text-sm text-gray-500">
                        {new Date(cls.start_date).toLocaleDateString('ko-KR')} ~ {new Date(cls.end_date).toLocaleDateString('ko-KR')}
                        <span className="ml-2 text-blue-600">수강생 {cls.studentCount}명</span>
                      </p>
                    </div>
                    <Link
                      href={`/admin/classes/${cls.id}`}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      상세보기 →
                    </Link>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    {/* 수강 진행률 */}
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600">수강 진행률</span>
                        <span className="font-medium text-blue-600">{cls.lectureProgressRate}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full transition-all"
                          style={{ width: `${cls.lectureProgressRate}%` }}
                        />
                      </div>
                    </div>

                    {/* 과제 제출률 */}
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600">과제 제출률</span>
                        <span className="font-medium text-green-600">{cls.submissionRate}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-green-500 h-2 rounded-full transition-all"
                          style={{ width: `${cls.submissionRate}%` }}
                        />
                      </div>
                    </div>

                    {/* 오늘 출석률 */}
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600">오늘 출석</span>
                        <span className="font-medium text-orange-600">
                          {cls.todayAttendanceCount}/{cls.studentCount}명 ({cls.todayAttendanceRate}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-orange-500 h-2 rounded-full transition-all"
                          style={{ width: `${cls.todayAttendanceRate}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 전체 클래스 목록 */}
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">전체 클래스</h2>
          {classes.length === 0 ? (
            <p className="text-center text-gray-500 py-4">등록된 클래스가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">클래스명</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">기간</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">수강생</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">상태</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {classStats.map((cls: any) => {
                    const now = new Date()
                    const start = new Date(cls.start_date)
                    const end = new Date(cls.end_date)
                    const isActive = start <= now && now <= end
                    const isUpcoming = start > now
                    const isEnded = end < now

                    return (
                      <tr key={cls.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          <Link href={`/admin/classes/${cls.id}`} className="hover:text-blue-600">
                            {cls.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-600">
                          {new Date(cls.start_date).toLocaleDateString('ko-KR')} ~ {new Date(cls.end_date).toLocaleDateString('ko-KR')}
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-gray-600">{cls.studentCount}명</td>
                        <td className="px-4 py-3 text-center">
                          {isActive && (
                            <span className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded">진행중</span>
                          )}
                          {isUpcoming && (
                            <span className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded">예정</span>
                          )}
                          {isEnded && (
                            <span className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded">종료</span>
                          )}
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
    )
  }

  // ============ 수강생 대시보드 ============

  const today = new Date().toISOString().split('T')[0]
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  // 등록된 클래스 ID 목록
  const { data: enrollments } = await supabase
    .from('enrollments')
    .select('class_id, class:classes(*)')
    .eq('user_id', user.id)

  const classIds = enrollments?.map((e) => e.class_id) || []

  if (classIds.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">
          안녕하세요, {profile?.name}님!
        </h1>
        <div className="bg-white rounded-xl p-8 text-center text-gray-500">
          등록된 클래스가 없습니다.
        </div>
      </div>
    )
  }

  // 데이터 조회
  const [
    lecturesRes,
    progressRes,
    assignmentsRes,
    submissionsRes,
    attendancesRes,
    questionsRes,
    newLecturesRes,
    newAssignmentsRes,
    newAnnouncementsRes,
  ] = await Promise.all([
    // 전체 강의
    supabase.from('lectures').select('*').in('class_id', classIds),
    // 내 수강 진행
    supabase.from('lecture_progress').select('*').eq('user_id', user.id).eq('completed', true),
    // 전체 과제
    supabase.from('assignments').select('*').in('class_id', classIds),
    // 내 제출
    supabase.from('submissions').select('*').eq('user_id', user.id),
    // 내 출석
    supabase.from('attendances').select('*').eq('user_id', user.id),
    // 내 질문 + 답변
    supabase
      .from('questions')
      .select('*, answers(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    // 새 강의 (7일 내)
    supabase
      .from('lectures')
      .select('*, class:classes(name)')
      .in('class_id', classIds)
      .gte('created_at', sevenDaysAgo)
      .order('created_at', { ascending: false }),
    // 새 과제 (7일 내)
    supabase
      .from('assignments')
      .select('*, class:classes(name)')
      .in('class_id', classIds)
      .gte('created_at', sevenDaysAgo)
      .order('created_at', { ascending: false }),
    // 새 공지사항 (7일 내)
    supabase
      .from('announcements')
      .select('*, class:classes(name)')
      .or(`class_id.is.null,class_id.in.(${classIds.join(',')})`)
      .gte('created_at', sevenDaysAgo)
      .order('is_important', { ascending: false })
      .order('created_at', { ascending: false }),
  ])

  const lectures = lecturesRes.data || []
  const completedLectureIds = new Set(progressRes.data?.map((p) => p.lecture_id) || [])
  const assignments = assignmentsRes.data || []
  const submittedAssignmentIds = new Set(submissionsRes.data?.map((s) => s.assignment_id) || [])
  const attendances = attendancesRes.data || []
  const questions = questionsRes.data || []

  // 오늘 출석 여부
  const todayAttendance = attendances.find((a) => a.date === today)

  // 새로운 답변 (내 질문에 달린 최근 7일 답변)
  const newAnswers = questions.flatMap((q: any) =>
    (q.answers || [])
      .filter((a: any) => new Date(a.created_at) >= new Date(sevenDaysAgo))
      .map((a: any) => ({ ...a, questionTitle: q.title }))
  )

  // 미완료 강의
  const incompleteLectures = lectures.filter((l) => !completedLectureIds.has(l.id))

  // 미제출 과제 (마감 전)
  const pendingAssignments = assignments.filter(
    (a) => !submittedAssignmentIds.has(a.id) && new Date(a.due_date) > new Date()
  )

  // 통계 계산
  const lectureProgress = lectures.length > 0
    ? Math.round((completedLectureIds.size / lectures.length) * 100)
    : 0

  const assignmentProgress = assignments.length > 0
    ? Math.round((submittedAssignmentIds.size / assignments.length) * 100)
    : 0

  // 출석률 (등록된 클래스의 시작일~오늘 기준 평일 수)
  const calculateAttendanceRate = () => {
    let totalDays = 0
    enrollments?.forEach((e: any) => {
      const startDate = new Date(e.class.start_date)
      const endDate = new Date(e.class.end_date)
      const now = new Date()
      const effectiveEnd = now < endDate ? now : endDate

      const current = new Date(startDate)
      while (current <= effectiveEnd) {
        const day = current.getDay()
        if (day !== 0 && day !== 6) totalDays++
        current.setDate(current.getDate() + 1)
      }
    })
    return totalDays > 0 ? Math.round((attendances.length / totalDays) * 100) : 0
  }

  const attendanceRate = calculateAttendanceRate()

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">
        안녕하세요, {profile?.name}님!
      </h1>

      {/* 1. 업데이트 사항 */}
      {(newAnswers.length > 0 || (newLecturesRes.data?.length || 0) > 0 || (newAssignmentsRes.data?.length || 0) > 0 || (newAnnouncementsRes.data?.length || 0) > 0) && (
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-6 text-white">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span>🔔</span> 새로운 소식
          </h2>
          <div className="space-y-2">
            {(newAnnouncementsRes.data?.length || 0) > 0 && (
              <Link href="/announcements" className="flex items-center gap-2 bg-white/20 rounded-lg p-3 hover:bg-white/30">
                <span className="text-xl">📢</span>
                <div>
                  <p className="font-medium">
                    새 공지사항 {newAnnouncementsRes.data?.length}개
                    {newAnnouncementsRes.data?.some((a: any) => a.is_important) && (
                      <span className="ml-2 px-1.5 py-0.5 text-xs bg-red-500 rounded">중요</span>
                    )}
                  </p>
                  <p className="text-sm opacity-80">"{newAnnouncementsRes.data?.[0]?.title}"</p>
                </div>
              </Link>
            )}
            {newAnswers.length > 0 && (
              <Link href="/qna" className="flex items-center gap-2 bg-white/20 rounded-lg p-3 hover:bg-white/30">
                <span className="text-xl">💬</span>
                <div>
                  <p className="font-medium">내 질문에 새 답변 {newAnswers.length}개</p>
                  <p className="text-sm opacity-80">"{newAnswers[0].questionTitle}"에 답변이 달렸습니다</p>
                </div>
              </Link>
            )}
            {(newLecturesRes.data?.length || 0) > 0 && (
              <Link href="/lectures" className="flex items-center gap-2 bg-white/20 rounded-lg p-3 hover:bg-white/30">
                <span className="text-xl">📚</span>
                <div>
                  <p className="font-medium">새 강의 {newLecturesRes.data?.length}개 등록</p>
                  <p className="text-sm opacity-80">최근 7일 내 추가된 강의가 있습니다</p>
                </div>
              </Link>
            )}
            {(newAssignmentsRes.data?.length || 0) > 0 && (
              <Link href="/assignments" className="flex items-center gap-2 bg-white/20 rounded-lg p-3 hover:bg-white/30">
                <span className="text-xl">📝</span>
                <div>
                  <p className="font-medium">새 과제 {newAssignmentsRes.data?.length}개 등록</p>
                  <p className="text-sm opacity-80">최근 7일 내 추가된 과제가 있습니다</p>
                </div>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* 2. 할일 리마인드 */}
      {(incompleteLectures.length > 0 || pendingAssignments.length > 0 || !todayAttendance) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-amber-800 mb-4 flex items-center gap-2">
            <span>⏰</span> 해야 할 일
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {!todayAttendance && (
              <Link href="/attendance" className="bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center text-red-600">
                    ✅
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">오늘 출석</p>
                    <p className="text-sm text-red-600">아직 출석하지 않았어요</p>
                  </div>
                </div>
              </Link>
            )}
            {incompleteLectures.length > 0 && (
              <Link href="/lectures" className="bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                    📚
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">미완료 강의</p>
                    <p className="text-sm text-blue-600">{incompleteLectures.length}개 남음</p>
                  </div>
                </div>
              </Link>
            )}
            {pendingAssignments.length > 0 && (
              <Link href="/assignments" className="bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center text-orange-600">
                    📝
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">미제출 과제</p>
                    <p className="text-sm text-orange-600">{pendingAssignments.length}개 남음</p>
                  </div>
                </div>
              </Link>
            )}
          </div>

          {/* 상세 리스트 */}
          {pendingAssignments.length > 0 && (
            <div className="mt-4 pt-4 border-t border-amber-200">
              <p className="text-sm font-medium text-amber-800 mb-2">마감 임박 과제</p>
              <div className="space-y-2">
                {pendingAssignments.slice(0, 3).map((assignment: any) => (
                  <div key={assignment.id} className="flex justify-between items-center bg-white rounded-lg p-3 text-sm">
                    <span className="text-gray-900">{assignment.title}</span>
                    <span className="text-gray-500">
                      {new Date(assignment.due_date).toLocaleDateString('ko-KR')} 마감
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. 전체 학습 현황 */}
      <div className="bg-white rounded-xl p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <span>📊</span> 내 학습 현황
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* 수강 진행률 */}
          <div className="text-center">
            <div className="relative w-24 h-24 mx-auto mb-3">
              <svg className="w-24 h-24 transform -rotate-90">
                <circle cx="48" cy="48" r="40" fill="none" stroke="#e5e7eb" strokeWidth="8" />
                <circle
                  cx="48" cy="48" r="40" fill="none" stroke="#3b82f6" strokeWidth="8"
                  strokeDasharray={`${lectureProgress * 2.51} 251`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-gray-900">{lectureProgress}%</span>
              </div>
            </div>
            <p className="font-medium text-gray-900">수강 진행률</p>
            <p className="text-sm text-gray-500">{completedLectureIds.size}/{lectures.length} 완료</p>
          </div>

          {/* 출석률 */}
          <div className="text-center">
            <div className="relative w-24 h-24 mx-auto mb-3">
              <svg className="w-24 h-24 transform -rotate-90">
                <circle cx="48" cy="48" r="40" fill="none" stroke="#e5e7eb" strokeWidth="8" />
                <circle
                  cx="48" cy="48" r="40" fill="none" stroke="#10b981" strokeWidth="8"
                  strokeDasharray={`${attendanceRate * 2.51} 251`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-gray-900">{attendanceRate}%</span>
              </div>
            </div>
            <p className="font-medium text-gray-900">출석률</p>
            <p className="text-sm text-gray-500">{attendances.length}일 출석</p>
          </div>

          {/* 과제 제출률 */}
          <div className="text-center">
            <div className="relative w-24 h-24 mx-auto mb-3">
              <svg className="w-24 h-24 transform -rotate-90">
                <circle cx="48" cy="48" r="40" fill="none" stroke="#e5e7eb" strokeWidth="8" />
                <circle
                  cx="48" cy="48" r="40" fill="none" stroke="#f59e0b" strokeWidth="8"
                  strokeDasharray={`${assignmentProgress * 2.51} 251`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-gray-900">{assignmentProgress}%</span>
              </div>
            </div>
            <p className="font-medium text-gray-900">과제 제출률</p>
            <p className="text-sm text-gray-500">{submittedAssignmentIds.size}/{assignments.length} 제출</p>
          </div>
        </div>
      </div>

      {/* 내 클래스 목록 */}
      <div className="bg-white rounded-xl p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">내 클래스</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {enrollments?.map((enrollment: any) => (
            <div key={enrollment.class_id} className="border border-gray-200 rounded-lg p-4">
              <h3 className="font-medium text-gray-900">{enrollment.class.name}</h3>
              {enrollment.class.description && (
                <p className="text-sm text-gray-500 mt-1 line-clamp-2">{enrollment.class.description}</p>
              )}
              <p className="text-xs text-gray-400 mt-2">
                {new Date(enrollment.class.start_date).toLocaleDateString('ko-KR')} ~{' '}
                {new Date(enrollment.class.end_date).toLocaleDateString('ko-KR')}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function StatCard({ title, value, icon, color }: { title: string; value: number; icon: string; color?: string }) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-50 border-blue-200',
    green: 'bg-green-50 border-green-200',
    purple: 'bg-purple-50 border-purple-200',
    red: 'bg-red-50 border-red-200',
    orange: 'bg-orange-50 border-orange-200',
  }

  const valueColorClasses: Record<string, string> = {
    blue: 'text-blue-600',
    green: 'text-green-600',
    purple: 'text-purple-600',
    red: 'text-red-600',
    orange: 'text-orange-600',
  }

  return (
    <div className={`rounded-xl p-6 shadow-sm border ${color ? colorClasses[color] : 'bg-white border-gray-200'}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className={`text-3xl font-bold mt-1 ${color ? valueColorClasses[color] : 'text-gray-900'}`}>{value}</p>
        </div>
        <span className="text-3xl">{icon}</span>
      </div>
    </div>
  )
}
