// ── Data ──────────────────────────────────────────────────────────────────
const TAGS = [
  { id: 'reject', label: '🙅 거절' },
  { id: 'delay',  label: '⏳ 시간끌기' },
  { id: 'thanks', label: '🙏 감사' },
  { id: 'avoid',  label: '😶 애매하게 넘기기' },
  { id: 'agree',  label: '✅ 수락' },
  { id: 'other',  label: '💬 기타' },
];

const TONES = [
  { value: 'polite',   emoji: '🎩', label: '공손하게' },
  { value: 'friendly', emoji: '😊', label: '친근하게' },
  { value: 'cool',     emoji: '😎', label: '쿨하게' },
];

const TEMPLATES = [
  { icon: '📅', name: '갑작스런 약속',  msg: '야 이번 주 토요일에 갑자기 모임 있는데 너도 와~ 다들 보고싶다고!', tags: ['reject','delay','avoid'] },
  { icon: '💰', name: '돈 빌려달라는', msg: '혹시 잠깐 5만원만 빌려줄 수 있어? 다음 주에 꼭 갚을게',           tags: ['reject','avoid'] },
  { icon: '📚', name: '과제 도와달라', msg: '야 이번 레포트 어떻게 썼어? 나 좀 참고해도 돼?',                   tags: ['avoid','delay'] },
  { icon: '🤔', name: '어색한 선배',   msg: '오랜만이다~ 요즘 어떻게 지내? 밥 한번 먹자!',                     tags: ['delay','avoid'] },
  { icon: '🎉', name: '단톡방 행사',   msg: '이번 주 금요일 MT 신청 마감이에요~ 빨리 신청해주세요!!',           tags: ['reject','delay'] },
  { icon: '😅', name: '설명하기 힘든', msg: '저번에 한 말이 무슨 뜻이었어? 좀 섭섭했어',                       tags: ['avoid','thanks','other'] },
];

let selectedTags = new Set();
let currentResults = [];
let history = JSON.parse(localStorage.getItem('replyHelperHistory') || '[]');

// ── Init ──────────────────────────────────────────────────────────────────
function init() {
  // Tags
  const tg = document.getElementById('tagGroup');
  TAGS.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'tag';
    btn.textContent = t.label;
    btn.dataset.id = t.id;
    btn.onclick = () => toggleTag(t.id, btn);
    tg.appendChild(btn);
  });

  // Tones
  const toneG = document.getElementById('toneGroup');
  TONES.forEach((t, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'tone-option';
    wrap.innerHTML = `
      <input type="radio" name="tone" id="tone-${t.value}" value="${t.value}" ${i===1?'checked':''}>
      <label class="tone-label" for="tone-${t.value}">
        <span class="tone-emoji">${t.emoji}</span>${t.label}
      </label>`;
    toneG.appendChild(wrap);
  });

  // Templates
  const tg2 = document.getElementById('tplGrid');
  TEMPLATES.forEach(tpl => {
    const card = document.createElement('div');
    card.className = 'tpl-card';
    card.innerHTML = `<span class="tpl-icon">${tpl.icon}</span><span class="tpl-name">${tpl.name}</span>`;
    card.onclick = () => applyTemplate(tpl);
    tg2.appendChild(card);
  });
}

function toggleTag(id, btn) {
  if (selectedTags.has(id)) { selectedTags.delete(id); btn.classList.remove('active'); }
  else { selectedTags.add(id); btn.classList.add('active'); }
}

function applyTemplate(tpl) {
  document.getElementById('msgInput').value = tpl.msg;
  updateCharCount();
  selectedTags.clear();
  document.querySelectorAll('.tag').forEach(b => b.classList.remove('active'));
  tpl.tags.forEach(tid => {
    selectedTags.add(tid);
    document.querySelector(`.tag[data-id="${tid}"]`)?.classList.add('active');
  });
  document.getElementById('view-main').scrollIntoView({ behavior: 'smooth' });
  showToast('✅ 템플릿이 입력됐어요!');
}

function updateCharCount() {
  const v = document.getElementById('msgInput').value.length;
  const el = document.getElementById('charCount');
  el.textContent = `${v} / 500`;
  el.classList.toggle('warn', v > 450);
}

// ── Generate ──────────────────────────────────────────────────────────────
async function generate() {
  const msg = document.getElementById('msgInput').value.trim();
  const tone = document.querySelector('input[name="tone"]:checked')?.value || 'friendly';
  const tags = [...selectedTags].map(id => TAGS.find(t => t.id === id)?.label).filter(Boolean);
  const errBox = document.getElementById('errorBox');

  errBox.classList.remove('show');

  if (!msg) { showError('메시지를 입력해주세요!'); return; }
  if (selectedTags.size === 0) { showError('상황 태그를 최소 1개 선택해주세요!'); return; }

  const btn = document.getElementById('genBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;display:inline-block;vertical-align:middle;margin-right:8px;"></span> 생성 중...';

  document.getElementById('resultsArea').innerHTML = `
    <div class="loading-box">
      <div class="spinner"></div>
      <div style="font-size:0.88rem;color:var(--text-sub)">AI가 센스있는 답장을 만들고 있어요...</div>
    </div>`;

  const toneMap = { polite: '공손하고 예의바르게', friendly: '친근하고 자연스럽게', cool: '쿨하고 간결하게' };
  const prompt = `당신은 대한민국 대학생·사회초년생을 위한 "센스있는 답장 도우미"입니다.

받은 메시지: "${msg}"
상황 태그: ${tags.join(', ')}
원하는 톤: ${toneMap[tone]}

위 메시지에 대한 답장을 ${toneMap[tone]} 스타일로 3가지 작성해주세요.
각 답장은 실제로 카카오톡에 보낼 수 있을 만큼 자연스럽고 현실적으로 써주세요.

반드시 아래 형식으로만 답하세요 (번호와 내용만, 설명 없이):
1. [첫 번째 답장]
2. [두 번째 답장]
3. [세 번째 답장]`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await res.json();
    const text = data.content?.map(c => c.text || '').join('') || '';
    const replies = parseReplies(text);

    if (replies.length === 0) throw new Error('답장 파싱 실패');

    currentResults = replies;
    renderResults(replies);

    const record = {
      id: Date.now(),
      ts: new Date().toLocaleString('ko-KR'),
      input: msg,
      tags: tags.join(', '),
      tone: toneMap[tone],
      replies: replies.map(r => ({ text: r, fav: false }))
    };
    history.unshift(record);
    if (history.length > 50) history.pop();
    saveHistory();
    showToast('✨ 답장 3개가 생성됐어요!');
  } catch (e) {
    document.getElementById('resultsArea').innerHTML = `<div class="results-placeholder"><div class="ph-icon">😥</div><p>오류가 발생했어요.<br>잠시 후 다시 시도해주세요.</p></div>`;
    showError('API 오류: ' + (e.message || '알 수 없는 오류'));
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>✨</span> 답장 3개 생성하기';
  }
}

function parseReplies(text) {
  const lines = text.split('\n').filter(l => l.trim());
  const replies = [];
  let cur = '';
  lines.forEach(line => {
    const m = line.match(/^[1-3]\.\s*(.+)/);
    if (m) {
      if (cur) replies.push(cur.trim());
      cur = m[1];
    } else if (cur) {
      cur += '\n' + line;
    }
  });
  if (cur) replies.push(cur.trim());
  return replies.slice(0, 3);
}

function renderResults(replies) {
  const area = document.getElementById('resultsArea');
  area.innerHTML = '';
  replies.forEach((r, i) => {
    const card = document.createElement('div');
    card.className = `result-card card-${i}`;
    card.innerHTML = `
      <div class="card-header">
        <span class="card-num">옵션 ${i + 1}</span>
        <div class="card-actions">
          <button class="btn-fav" title="즐겨찾기" onclick="toggleFavInline(this, ${i})">⭐</button>
          <button class="btn-copy" onclick="copyText(this, \`${r.replace(/`/g, '\\`')}\`)">복사</button>
        </div>
      </div>
      <div class="card-text">${escHtml(r)}</div>`;
    area.appendChild(card);
  });
}

function copyText(btn, text) {
  navigator.clipboard.writeText(text).then(() => {
    btn.textContent = '복사됨!';
    btn.style.color = 'var(--success)';
    setTimeout(() => { btn.textContent = '복사'; btn.style.color = ''; }, 1500);
  });
}

function toggleFavInline(btn, idx) {
  if (history.length === 0) return;
  const latest = history[0];
  if (!latest.replies[idx]) return;
  latest.replies[idx].fav = !latest.replies[idx].fav;
  saveHistory();
  btn.classList.toggle('active', latest.replies[idx].fav);
  showToast(latest.replies[idx].fav ? '⭐ 즐겨찾기에 추가됐어요!' : '즐겨찾기가 해제됐어요');
}

// ── History ──────────────────────────────────────────────────────────────
function renderHistory() {
  const list = document.getElementById('historyList');
  if (history.length === 0) {
    list.innerHTML = `<div class="empty-history"><div class="eh-icon">📭</div><p>아직 생성한 답장이 없어요.<br>첫 번째 답장을 만들어보세요!</p></div>`;
    return;
  }
  list.innerHTML = '';
  history.forEach(rec => {
    const item = document.createElement('div');
    item.className = 'history-item';
    const repliesHtml = rec.replies.map(r => `
      <div class="history-reply">
        <span class="history-reply-text">${escHtml(r.text)}</span>
        <span>${r.fav ? '<span class="history-fav-icon">⭐</span>' : ''}</span>
        <button class="btn-copy" style="font-size:0.75rem;padding:3px 9px;" onclick="copyText(this, \`${r.text.replace(/`/g,'\\`')}\`)">복사</button>
      </div>`).join('');

    item.innerHTML = `
      <div class="history-header">
        <div>
          <div class="history-meta">🏷️ ${rec.tags} · ${rec.tone}</div>
          <div class="history-meta">${rec.ts}</div>
        </div>
        <button class="btn-delete" title="삭제" onclick="deleteRecord(${rec.id})">🗑️</button>
      </div>
      <div class="history-input-text">💬 ${escHtml(rec.input)}</div>
      <div class="history-replies">${repliesHtml}</div>`;
    list.appendChild(item);
  });
}

function deleteRecord(id) {
  if (!confirm('이 기록을 삭제할까요?')) return;
  history = history.filter(r => r.id !== id);
  saveHistory();
  renderHistory();
  showToast('🗑️ 삭제됐어요');
}

function clearAll() {
  if (!confirm('모든 기록을 삭제할까요?')) return;
  history = [];
  saveHistory();
  renderHistory();
}

function saveHistory() {
  localStorage.setItem('replyHelperHistory', JSON.stringify(history));
}

// ── Tabs ──────────────────────────────────────────────────────────────────
function switchTab(tab) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`view-${tab}`).classList.add('active');
  event.target.classList.add('active');
  if (tab === 'history') renderHistory();
}

// ── Utils ─────────────────────────────────────────────────────────────────
function showError(msg) {
  const el = document.getElementById('errorBox');
  el.textContent = msg;
  el.classList.add('show');
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

init();
