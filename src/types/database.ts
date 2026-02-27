export type Role = 'admin' | 'student'

export interface Profile {
  id: string
  email: string
  name: string
  phone: string | null
  role: Role
  created_at: string
  updated_at: string
}

export interface Class {
  id: string
  name: string
  description: string | null
  start_date: string
  end_date: string
  created_at: string
  updated_at: string
}

export interface Enrollment {
  id: string
  user_id: string
  class_id: string
  enrolled_at: string
}

export interface Lecture {
  id: string
  class_id: string
  title: string
  description: string | null
  video_url: string
  order_num: number
  created_at: string
}

export interface LectureProgress {
  id: string
  user_id: string
  lecture_id: string
  completed: boolean
  completed_at: string | null
}

export interface AttendanceCode {
  id: string
  class_id: string
  date: string
  code: string
  expires_at: string
  created_at: string
}

export interface Attendance {
  id: string
  user_id: string
  class_id: string
  date: string
  checked_at: string
}

export interface Assignment {
  id: string
  class_id: string
  title: string
  description: string | null
  due_date: string
  created_at: string
}

export interface Submission {
  id: string
  assignment_id: string
  user_id: string
  file_url: string | null
  link_url: string | null
  submitted_at: string
}

export interface Question {
  id: string
  class_id: string
  user_id: string
  title: string
  content: string
  is_public: boolean
  created_at: string
}

export interface Answer {
  id: string
  question_id: string
  user_id: string
  content: string
  created_at: string
}

// 확장 타입 (JOIN 결과용)
export interface EnrollmentWithClass extends Enrollment {
  class: Class
}

export interface LectureWithProgress extends Lecture {
  progress?: LectureProgress
}

export interface QuestionWithAnswers extends Question {
  answers: Answer[]
  user: Pick<Profile, 'name'>
}

export interface AssignmentWithSubmission extends Assignment {
  submission?: Submission
}

export interface Announcement {
  id: string
  class_id: string | null
  title: string
  content: string
  is_important: boolean
  created_at: string
  updated_at: string
}

export interface FAQ {
  id: string
  class_id: string | null
  category: string
  question: string
  answer: string
  order_num: number
  created_at: string
}
