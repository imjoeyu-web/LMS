-- 관리자 계정 생성
-- Supabase Dashboard > Authentication > Users에서 먼저 회원가입하거나
-- 아래 SQL을 SQL Editor에서 실행하세요

-- 방법 1: 이미 가입된 계정을 관리자로 변경
-- (이메일 주소를 본인 것으로 변경하세요)
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'admin@example.com';

-- 방법 2: 특정 사용자 ID로 변경
-- UPDATE public.profiles
-- SET role = 'admin'
-- WHERE id = 'your-user-uuid-here';
