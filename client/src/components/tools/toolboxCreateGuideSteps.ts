export const TOOLBOX_CREATE_GUIDE_STORAGE_KEY = 'haru.toolboxCreateGuide.seen';

export interface ToolboxCreateStep {
  id: 'prompt' | 'ask-ai' | 'upload' | 'publish';
  target: string;
  title: string;
  summary: string;
  tip: string;
}

export const TOOLBOX_CREATE_STEPS: ToolboxCreateStep[] = [
  {
    id: 'prompt',
    target: 'toolbox-create-prompt',
    title: '1단계 · AI 주문서 복사하기',
    summary: '코딩을 전혀 몰라도 괜찮아요. 강조된 "AI 주문서 복사" 버튼을 누르면 미요플래너에 딱 맞는 규칙이 담긴 주문서가 복사돼요.',
    tip: '이 안내 카드 안의 복사 버튼을 지금 눌러 바로 체험해 보실 수 있어요.',
  },
  {
    id: 'ask-ai',
    target: 'toolbox-create-prompt',
    title: '2단계 · AI에게 만들고 싶은 도구 적기',
    summary: '복사한 주문서를 챗GPT·클로드·제미나이에 붙여넣고, 맨 아래에 만들고 싶은 도구를 편하게 적어 보내세요.',
    tip: 'AI가 HTML 코드(또는 .html 파일 1개)를 만들어 주면 그대로 복사하거나 내려받으면 준비 끝이에요.',
  },
  {
    id: 'upload',
    target: 'toolbox-create-form',
    title: '3단계 · 이름 적고 HTML 올리기',
    summary: '도구 이름, 제작자 이름(닉네임), 한 줄 설명을 적고 받은 HTML 파일을 불러오거나 코드를 그대로 붙여넣으세요.',
    tip: '외부 통신이나 위험한 코드는 올릴 때 자동으로 점검해 걸러 주며, 도구는 구글 계정·API 키와 분리된 안전 상자에서만 실행돼요.',
  },
  {
    id: 'publish',
    target: 'toolbox-create-actions',
    title: '4단계 · 나만 먼저 써 보고 공개하기',
    summary: '먼저 "나만 먼저 쓰기"로 내 플래너에 바로 꽂아 직접 써 보세요. 마음에 들면 "저장하고 장터 공개 신청"으로 다른 선생님과 나눌 수 있어요!',
    tip: '관리자 승인 후 공개 장터에 올라가며, 몇 명이 쓰고 있는지와 좋아요·응원 댓글도 함께 확인할 수 있어요.',
  },
];
