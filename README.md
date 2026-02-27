# LMS (Learning Management System)

Next.js와 Supabase를 활용한 학습 관리 시스템입니다.

## 주요 기능

- **인증**: 회원가입, 로그인
- **대시보드**: 학습 현황 한눈에 보기
- **강의 관리**: 강의 목록 및 수강
- **과제**: 과제 제출 및 관리
- **출결**: 출석 체크 및 현황 확인
- **공지사항**: 공지 확인 및 관리
- **Q&A**: 질문/답변 게시판
- **FAQ**: 자주 묻는 질문
- **관리자 기능**: 강의/과제/공지 관리

## 기술 스택

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Backend**: Supabase (PostgreSQL, Auth, Storage)
- **Styling**: Tailwind CSS

## 실행 방법

```bash
# 의존성 설치
npm install

# 환경 변수 설정
# .env.local 파일에 Supabase 키 설정 필요
# NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
# NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key

# 개발 서버 실행
npm run dev
```

http://localhost:3000 에서 확인할 수 있습니다.

## 프로젝트 구조

```
src/
├── app/
│   ├── (auth)/           # 인증 관련 페이지
│   │   ├── login/
│   │   └── signup/
│   ├── (dashboard)/      # 대시보드 페이지
│   │   ├── admin/        # 관리자 기능
│   │   ├── announcements/
│   │   ├── assignments/
│   │   ├── attendance/
│   │   ├── lectures/
│   │   ├── qna/
│   │   └── faq/
│   └── auth/             # Supabase 콜백
├── components/           # 공통 컴포넌트
├── lib/                  # Supabase 클라이언트
├── middleware.ts         # 인증 미들웨어
└── types/                # TypeScript 타입
```
