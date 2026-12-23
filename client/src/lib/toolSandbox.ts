/**
 * 단일 HTML 미니도구를 안전한 "투명한 유리방(샌드박스 iframe)" 안에서 실행하기 위한
 * 래퍼 생성기와 AI 제작 주문서(프롬프트).
 */

export const SANDBOX_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none';";

function buildBridgeScript(accentColor: string): string {
  const safeAccent = /^#[0-9a-fA-F]{3,8}$/.test(accentColor) ? accentColor : '#14b8a6';
  return `<style>:root{--miyo-accent:${safeAccent};}</style><script>(function(){
  var pending={};
  var seq=0;
  function call(method,payload){
    return new Promise(function(resolve,reject){
      var id='m_'+(++seq)+'_'+Date.now();
      var timer=setTimeout(function(){
        delete pending[id];
        reject(new Error('응답 시간이 초과되었습니다.'));
      },15000);
      pending[id]={resolve:resolve,reject:reject,timer:timer};
      window.parent.postMessage({__miyoTool:true,reqId:id,method:method,payload:payload},'*');
    });
  }
  window.addEventListener('message',function(ev){
    var d=ev.data;
    if(!d||!d.__miyoReply||!d.reqId)return;
    var item=pending[d.reqId];
    if(!item)return;
    clearTimeout(item.timer);
    delete pending[d.reqId];
    if(d.error)item.reject(new Error(d.error));
    else item.resolve(d.result);
  });
  window.miyo={
    load:function(){return call('load');},
    save:function(data){return call('save',data);},
    getContext:function(){return call('getContext');},
    toast:function(type,message){return call('toast',{type:type||'info',message:String(message||'')});},
    addTodo:function(todo){return call('addTodo',todo);}
  };
})();</script>`;
}

/**
 * 사용자가 올린 HTML에 엄격한 CSP와 window.miyo 연결 스크립트를 맨 앞에 주입한다.
 * 원본 HTML에 임의의 CSP 메타 태그가 들어 있으면 먼저 제거해 정책 우회를 막는다.
 */
export function buildSandboxedToolHtml(rawHtml: string, accentColor = '#14b8a6'): string {
  const cleaned = rawHtml.replace(/<meta\b[^>]*http-equiv\s*=\s*['"]?Content-Security-Policy['"]?[^>]*>/gi, '');
  const headInject = `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">${buildBridgeScript(accentColor)}`;

  if (/<head\b[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<head\b[^>]*>/i, (m) => `${m}${headInject}`);
  }
  if (/<html\b[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<html\b[^>]*>/i, (m) => `${m}<head><meta charset="utf-8">${headInject}</head>`);
  }
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${headInject}</head><body>${cleaned}</body></html>`;
}

/** 챗GPT·클로드·제미나이에 그대로 붙여넣어 미요플래너 호환 도구를 만드는 주문서 */
export const TOOL_AI_PROMPT = `미요플래너("함께 만드는 도구함") 안에서 바로 실행되는 교사용 미니 도구를 단일 HTML 파일 1개로 만들어 줘.

[필수 규칙]
1. HTML·CSS·JS를 모두 한 파일 안에 인라인으로 작성해 줘. (외부 CDN, Google Fonts, 외부 이미지·스크립트 링크 절대 금지)
2. fetch, XMLHttpRequest, window.open, document.cookie, iframe 태그는 보안상 차단되므로 절대 쓰지 마.
3. 전체 크기는 500KB 이하, 한국어 UI로 깔끔하고 반응형(PC·모바일)으로 만들어 줘.
4. 강조 색상은 CSS 변수 var(--miyo-accent, #14b8a6)를 써서 미요플래너 테마와 자연스럽게 어울리게 해 줘.

[미요플래너 공용 연결 기능 (window.miyo — 이미 자동 연결돼 있음)]
- const saved = await window.miyo.load() : 내 구글 계정에 저장된 이 도구의 데이터(JSON 객체) 불러오기
- await window.miyo.save(data) : 내 구글 계정에 데이터(JSON 객체, 100KB 이하) 자동 저장하기
- const ctx = await window.miyo.getContext() : { today, school, periodTimes, timetable, theme, accentColor } 읽기 전용 조회
- window.miyo.toast('success' | 'info' | 'error', '메시지') : 미요플래너 알림 띄우기
- await window.miyo.addTodo({ text: '할 일 내용', category: '업무' | '교과' | '개인', dueDate?: 'YYYY-MM-DD' }) : 사용자 확인 후 데일리 To-Do에 1건 추가

[내가 만들고 싶은 도구]
여기에 원하는 도구를 편하게 적어 주세요 (예: 반별 수행평가 제출 체크표, 학급 상담일지, 학급비 정산기 등)`;
