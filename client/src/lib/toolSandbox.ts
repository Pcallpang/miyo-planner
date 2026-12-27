/// <reference types="vite/client" />
import toolFont from './pre-kr.woff2?inline';
import { COLOR_THEMES } from './colorTheme';

/**
 * 단일 HTML 미니도구를 안전한 "투명한 유리방(샌드박스 iframe)" 안에서 실행하기 위한
 * 래퍼 생성기와 AI 제작 주문서(프롬프트).
 */

export const SANDBOX_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none';";

function buildBridgeScript(accentColor: string): string {
  const safeAccent = /^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.test(accentColor) ? accentColor : COLOR_THEMES.mint['500'];
  const ramp = Object.values(COLOR_THEMES).find(t => t['500'] === safeAccent) ?? COLOR_THEMES.mint;
  return `<style>
@font-face{font-family:"Pretendard Variable";src:url("${toolFont}") format("woff2");font-weight:300 800;font-display:swap}
:root{--miyo-accent:${safeAccent};--miyo-hover:${ramp['600']};--miyo-soft:${ramp['50']};--miyo-ink:${ramp['700']};--miyo-font:"Pretendard Variable",Pretendard,"Noto Sans KR",system-ui,sans-serif}
</style><script>(function(){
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
export function buildSandboxedToolHtml(rawHtml: string, accentColor = COLOR_THEMES.mint['500']): string {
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
4. 아래 기본 스타일을 그대로 포함하고 해당 클래스를 실제 화면에 적용해 줘. 도구함이 글꼴과 사용자 테마 변수를 제공하니 --miyo-* 값을 직접 덮어쓰지 마.

[미요플래너 디자인]
<style>
*{box-sizing:border-box}
body{margin:0;padding:16px;background:#f5f8f7;color:#1f2a28;font:400 14px/1.5 var(--miyo-font,"Pretendard Variable",Pretendard,"Noto Sans KR",system-ui,sans-serif);word-break:keep-all;overflow-wrap:anywhere}
main{max-width:1152px;margin:auto;display:grid;gap:12px}
.card{min-width:0;background:white;border:1px solid #f1f5f9;border-radius:16px;padding:20px;box-shadow:0 1px 3px #0f172a0d}
h2{margin:0 0 12px;color:#1e293b;font-size:16px;font-weight:700}
.hint{color:#64748b;font-size:13px}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
button,input,textarea,select{font:inherit;color:inherit;max-width:100%;min-width:0;background:white;border:1px solid #e2e8f0;border-radius:12px;padding:8px 12px}
button{cursor:pointer;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:6px}
button:hover,.active{color:var(--miyo-ink,#146e5e);background:var(--miyo-soft,#f0fbf8)}
.primary{padding:8px 16px;border-color:transparent;color:white;background:var(--miyo-accent,#23ab8e)}
.primary:hover{color:white;background:var(--miyo-hover,#178a74)}
:focus-visible{outline:2px solid var(--miyo-accent,#23ab8e);outline-offset:2px}
button:disabled{opacity:.4;cursor:default}
@media(max-width:640px){body{padding:8px}.card{padding:14px}.row>*{max-width:100%}button{min-height:40px}}
</style>
- 기본 구조 예시 <main><section class="card"><h2>학생 명단</h2><p class="hint">번호와 이름을 붙여 넣으세요.</p><div class="row"><button>예시 보기</button><button class="primary">배정하기</button></div></section></main>. 실제 도구의 목적에 맞춰 문구와 동작을 바꿔 줘.
- 도구함 상단에 제목이 이미 있어. 큰 배너나 중복 제목을 생략하고 첫 화면에서 핵심 작업을 시작하게 해 줘. 아이콘은 필요할 때만 Lucide의 16px 인라인 SVG를 쓰고 이모지는 쓰지 마.
- 입력 항목에 label을 연결하고, 휴대폰은 한 열로 배치해 줘. 넓은 표만 별도로 가로 스크롤하고 긴 이름, 빈 상태, 오류, 저장 실패도 확인해 줘.
- 캔버스나 이미지 출력에는 document.fonts.load('700 16px "Pretendard Variable"', '미요') 완료 후 같은 글꼴을 사용해 줘.
- 도구함에서는 localStorage 대신 아래 연결 기능으로 저장하고, 파일을 따로 열어 window.miyo가 없을 때도 화면은 표시해 줘.

[미요플래너 공용 연결 기능 (window.miyo — 이미 자동 연결돼 있음)]
- const saved = await window.miyo.load() : 내 구글 계정에 저장된 이 도구의 데이터(JSON 객체) 불러오기
- await window.miyo.save(data) : 내 구글 계정에 데이터(JSON 객체, 100KB 이하) 자동 저장하기
- const ctx = await window.miyo.getContext() : { today, school, periodTimes, timetable, theme, accentColor } 읽기 전용 조회
- window.miyo.toast('success' | 'info' | 'error', '메시지') : 미요플래너 알림 띄우기
- await window.miyo.addTodo({ text: '할 일 내용', category: '업무' | '교과' | '개인', dueDate?: 'YYYY-MM-DD' }) : 사용자 확인 후 데일리 To-Do에 1건 추가

[내가 만들고 싶은 도구]
여기에 원하는 도구를 편하게 적어 주세요 (예: 반별 수행평가 제출 체크표, 학급 상담일지, 학급비 정산기 등)`;
