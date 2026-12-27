/* "Ask my projects in SQL": a small query engine over the tables on this page, and skills that show where they are used.
   It reads SELECT [DISTINCT] ... FROM ... [WHERE] [GROUP BY] [ORDER BY] [LIMIT], with COUNT, LIKE, IN, AND, OR and NOT. */
const MiniSQL = (() => {
  const WORDS = new Set(['select','distinct','from','where','group','by','order','asc','desc','limit','and','or','not','like','in','as','count']);
  function tokens(sql){
    const out = [], re = /\s+|--[^\n]*|('(?:[^']|'')*')|(\d+(?:\.\d+)?)|([A-Za-z_][\w]*)|(<=|>=|<>|!=|=|<|>|\(|\)|,|\*|;)|(.)/g;
    let m;
    while ((m = re.exec(sql))){
      if (m[1]) out.push({t:'str', v:m[1].slice(1, -1).replace(/''/g, "'")});
      else if (m[2]) out.push({t:'num', v:+m[2]});
      else if (m[3]){ const w = m[3].toLowerCase(); out.push({t: WORDS.has(w) ? 'kw' : 'id', v:w}); }
      else if (m[4]) out.push({t:'op', v:m[4]});
      else if (m[5]) throw new Error(m[5] === "'" ? 'There is a quote that never closes.' : m[5] === '"' ? "Put text in single quotes, like 'data'." : `I don't know what to do with ${m[5]} here.`);
    }
    while (out.length && out[out.length - 1].v === ';' ) out.pop();
    return out;
  }
  function run(sql, tables){
    const ts = tokens(sql); let i = 0;
    const peek = () => ts[i] || {t:'end', v:''};
    const is = v => peek().v === v && peek().t !== 'str';
    const eat = v => { if (is(v)){ i++; return true; } return false; };
    const want = (v, hint) => { if (!eat(v)) throw new Error(hint || `I expected ${v.toUpperCase()}${peek().t === 'end' ? ' next' : ` before ${String(peek().v)}`}.`); };
    if (!ts.length) throw new Error('Write a query first, or pick a question.');
    if (/^(insert|update|delete|drop|alter|create|truncate)$/.test(peek().v)) throw new Error('Nice try. This database is read-only, so start with SELECT.');
    want('select', 'Start with SELECT.');
    const distinct = eat('distinct');
    const list = [];
    do {
      if (eat('*')) { list.push({all:true}); continue; }
      const item = operand(); if (eat('as')) { if (peek().t === 'end') throw new Error('AS needs a name after it.'); item.as = String(ts[i++].v); }
      list.push(item);
    } while (eat(','));
    want('from');
    const name = peek().v; if (peek().t !== 'id' || !tables[name]) throw new Error(`There is no table called ${name || '(blank)'}. Try ${Object.keys(tables).join(', ')}.`);
    i++;
    const table = tables[name], cols = Object.keys(table[0]);
    const known = c => { if (!cols.includes(c)) throw new Error(`${name} has no column called ${c}. It has ${cols.join(', ')}.`); return c; };
    let where = () => true, group = [], order = [], limit = Infinity;
    if (eat('where')) where = orExpr();
    if (eat('group')) { want('by'); do group.push(known(column())); while (eat(',')); }
    if (eat('order')) { want('by'); do { const o = operand(); o.desc = eat('desc') || (eat('asc'), false); order.push(o); } while (eat(',')); }
    if (eat('limit')) { if (peek().t !== 'num') throw new Error('LIMIT needs a number.'); limit = ts[i++].v; }
    if (i < ts.length) throw new Error(`I got lost at ${ts[i].v}. This little engine knows SELECT, WHERE, GROUP BY, ORDER BY and LIMIT.`);

    const picked = list.flatMap(x => x.all ? cols.map(c => ({col:c})) : [x]);
    picked.forEach(p => { if (p.col) known(p.col); });
    const label = p => p.as || (p.count !== undefined ? 'count' : p.col);
    const rows = table.filter(where), grouped = group.length > 0 || picked.some(p => p.count !== undefined);
    const same = (p, o) => (p.as && p.as === o.col) || (p.col && p.col === o.col && o.count === undefined) || (p.count !== undefined && p.count === o.count);
    let sets;
    if (grouped){
      const loose = picked.find(p => p.col && !group.includes(p.col));
      if (loose) throw new Error(`Add ${loose.col} to GROUP BY, or take it out of SELECT.`);
      const map = new Map(); if (!group.length) map.set('[]', []);
      rows.forEach(r => { const k = JSON.stringify(group.map(g => r[g])); if (!map.has(k)) map.set(k, []); map.get(k).push(r); });
      sets = [...map.values()];
    } else sets = rows.map(r => [r]);
    const value = (p, set) => p.count !== undefined ? (p.count === '*' ? set.length : set.filter(r => r[known(p.count)] !== '' && r[p.count] != null).length) : (set[0] || {})[p.col];
    let out = sets.map(set => ({set, cells: picked.map(p => value(p, set))}));
    if (distinct){ const seen = new Set(); out = out.filter(o => { const k = JSON.stringify(o.cells); return !seen.has(k) && seen.add(k); }); }
    order.slice().reverse().forEach(o => {
      const at = picked.findIndex(p => same(p, o)); if (at < 0 && o.col) known(o.col);
      const get = x => at >= 0 ? x.cells[at] : value(o, x.set);
      out.sort((a, b) => compare(get(a), get(b)) * (o.desc ? -1 : 1));
    });
    return {columns: picked.map(label), rows: out.slice(0, limit).map(o => o.cells), sources: out.slice(0, limit).map(o => grouped ? null : o.set[0]), total: out.length};

    function column(){ const p = peek(); if (p.t !== 'id') throw new Error(`I expected a column name${p.t === 'end' ? ' next' : `, not ${p.v}`}.`); i++; return p.v; }
    function operand(){
      if (eat('count')){ want('('); const c = eat('*') ? '*' : column(); want(')'); return {count:c}; }
      return {col:column()};
    }
    function orExpr(){ let a = andExpr(); while (eat('or')){ const l = a, r = andExpr(); a = x => l(x) || r(x); } return a; }
    function andExpr(){ let a = notExpr(); while (eat('and')){ const l = a, r = notExpr(); a = x => l(x) && r(x); } return a; }
    function notExpr(){
      if (eat('not')){ const e = notExpr(); return x => !e(x); }
      if (eat('(')){ const e = orExpr(); want(')'); return e; }
      const c = known(column()), no = eat('not');
      const flip = f => no ? x => !f(x) : f;
      if (eat('like')){
        const v = literal(); const re = new RegExp('^' + String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'is');
        return flip(x => re.test(String(x[c])));
      }
      if (eat('in')){ want('('); const vs = []; do vs.push(literal()); while (eat(',')); want(')'); return flip(x => vs.some(v => compare(x[c], v) === 0)); }
      const op = peek().v; if (!['=','!=','<>','<','>','<=','>='].includes(op) || peek().t !== 'op') throw new Error(`After ${c} I expected something like = 'text' or LIKE '%text%'.`);
      i++; const v = literal();
      return x => { const d = compare(x[c], v); return op === '=' ? d === 0 : op === '!=' || op === '<>' ? d !== 0 : op === '<' ? d < 0 : op === '>' ? d > 0 : op === '<=' ? d <= 0 : d >= 0; };
    }
    function literal(){ const p = peek(); if (p.t !== 'str' && p.t !== 'num') throw new Error(p.t === 'id' ? `Put text in quotes: '${p.v}'.` : 'I expected a value here.'); i++; return p.v; }
  }
  function compare(a, b){ if (typeof a === 'number' && typeof b === 'number') return a - b; return String(a ?? '').localeCompare(String(b ?? ''), 'en', {sensitivity:'base', numeric:true}); }
  return {run};
})();
if (typeof module !== 'undefined') module.exports = MiniSQL;

if (typeof document !== 'undefined' && document.getElementById('query')) (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  /* The tables come from the page itself, so they always match what it says. */
  const experience = $$('.xp').map(x => {
    const [from, to] = $('.xp-when', x).textContent.split('–').map(s => s.trim());
    return {role: $('.xp-role', x).textContent.trim(), company: $('.xp-org', x).textContent.split('·')[0].trim(), started: +from, ended: to ? (/^\d+$/.test(to) ? +to : 'now') : +from};
  });
  const skills = $$('.tbl:not(.fact)').flatMap(t => $$('li', t).map(li => ({name: li.children[0].textContent.trim(), area: $('.tbl-h span', t).textContent.replace('dim_', ''), type: li.children[1].textContent.trim()})));
  const projects = PROJECTS.map(p => ({title: p.title, kind: p.kind, topic: p.kick.split('·')[0].trim(), tools: p.stack.join(', '), live: p.live ? 'yes' : 'no'}));
  const slugs = new Map(PROJECTS.map(p => [p.title, p.slug]));
  const tables = {projects, experience, skills};

  const text = $('#queryText'), ink = $('#queryInk'), out = $('#queryOut'); let typing = 0;
  const paint = () => {
    ink.innerHTML = esc(text.value).replace(/(&#39;.*?&#39;)|\b(select|distinct|from|where|group by|order by|asc|desc|limit|and|or|not|like|in|as|count)\b|\b(\d+)\b(?!;)/gi, (m, s, k, n) => s ? `<span class="s">${s}</span>` : k ? `<span class="k">${k}</span>` : n ? `<span class="n">${n}</span>` : m) + '\n';
    ink.scrollTop = text.scrollTop;
  };
  function show(){
    let r; try { r = MiniSQL.run(text.value, tables); } catch (e){ out.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    const num = r.columns.map((c, k) => r.rows.length > 0 && r.rows.every(x => typeof x[k] === 'number')), counts = r.columns.length === 2 && num[1] && !/start|end/.test(r.columns[1]);
    const max = counts ? Math.max(...r.rows.map(x => x[1])) : 1;
    const cell = (v, k, c) => {
      const slug = c === 'title' && slugs.get(v);
      if (slug) return `<td><button type="button" data-slug="${slug}">${esc(v)}</button></td>`;
      return `<td${num[k] ? ' class="num"' : ''}>${esc(v)}</td>`;
    };
    out.innerHTML = `<table><thead><tr>${r.columns.map((c, k) => `<th scope="col"${num[k] ? ' class="num"' : ''}>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.rows.map((x, n) => `<tr style="--i:${Math.min(n, 20)}">${counts ? `<td>${esc(x[0])}<span class="bar" style="width:${x[1] / max * 100}%"></span></td>` : cell(x[0], 0, r.columns[0])}${x.slice(1).map((v, k) => cell(v, k + 1, r.columns[k + 1])).join('')}</tr>`).join('')}</tbody></table><p class="rows">(${r.rows.length} row${r.rows.length === 1 ? '' : 's'}${r.total > r.rows.length ? ` of ${r.total}` : ''})</p>`;
    out.scrollTop = 0;
  }
  function type(sql){
    clearInterval(typing);
    if (reduce){ text.value = sql; paint(); show(); return; }
    let n = 0; text.value = '';
    typing = setInterval(() => { n = Math.min(sql.length, n + 3); text.value = sql.slice(0, n); paint(); if (n === sql.length){ clearInterval(typing); show(); } }, 16);
  }
  $('#queryPicks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) type(b.dataset.sql); });
  $('#queryForm').addEventListener('submit', e => { e.preventDefault(); clearInterval(typing); show(); });
  text.addEventListener('input', () => { clearInterval(typing); paint(); });
  text.addEventListener('scroll', () => { ink.scrollTop = text.scrollTop; });
  text.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)){ e.preventDefault(); clearInterval(typing); show(); } });
  out.addEventListener('click', e => { const b = e.target.closest('button[data-slug]'); if (b && window.TMView) window.TMView(b.dataset.slug); });
  paint(); show();

  /* ---------- Skills: press one to see where it was used ---------- */
  const schema = $('#schema');
  const res = document.createElement('div'); res.className = 'skill-out'; res.setAttribute('aria-live', 'polite');
  res.innerHTML = '<p>Press an underlined skill to see the projects that use it.</p>'; schema.after(res);
  const uses = name => PROJECTS.filter(p => p.stack.some(s => s.toLowerCase() === name.toLowerCase() || s.toLowerCase().split(/[ \-]/)[0] === name.toLowerCase()));
  $$('.tbl:not(.fact) li', schema).forEach(li => {
    const name = li.children[0].textContent.trim(), hits = uses(name); if (!hits.length) return;
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.append(...li.childNodes); li.append(b);
    b.addEventListener('click', () => {
      $$('.tbl li button', schema).forEach(x => x.setAttribute('aria-pressed', x === b));
      res.classList.add('on'); res.innerHTML = `<p>${esc(name)} in ${hits.length} project${hits.length === 1 ? '' : 's'}:</p>` + hits.map((p, i) => `<button type="button" data-slug="${p.slug}" style="--i:${i}">${esc(p.title)}</button>`).join('');
    });
  });
  res.addEventListener('click', e => { const b = e.target.closest('button[data-slug]'); if (b && window.TMView) window.TMView(b.dataset.slug); });
})();
