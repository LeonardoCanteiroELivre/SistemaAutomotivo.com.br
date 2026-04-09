// ========================== GLOBAL SEARCH ==========================
function handleGlobalSearch(val) {
  const overlay = document.getElementById('global-search-results');
  if (!val.trim()) {
    overlay.style.display = 'none';
    return;
  }

  const query = val.toLowerCase();
  const results = [];

  // Clientes
  DB.clientes.forEach(c => {
    if (c.nome.toLowerCase().includes(query) || c.cpf.includes(query)) {
      results.push({ type: 'Cliente', title: c.nome, sub: c.cpf, action: `navigate('clientes'); verCliente(${c.id});` });
    }
  });

  // OS
  DB.ordens.forEach(o => {
    if (o.id.toString().includes(query) || o.cliente.toLowerCase().includes(query) || o.veiculo.toLowerCase().includes(query)) {
      results.push({ type: 'Ordem de Serviço', title: `OS #${o.id} - ${o.cliente}`, sub: o.veiculo, action: `navigate('ordens'); verOS(${o.id});` });
    }
  });

  // Veículos
  DB.veiculos.forEach(v => {
    if (v.placa.toLowerCase().includes(query) || v.modelo.toLowerCase().includes(query)) {
      results.push({ type: 'Veículo', title: v.placa, sub: v.modelo, action: `navigate('veiculos');` });
    }
  });

  if (results.length > 0) {
    overlay.style.display = 'block';
    overlay.innerHTML = results.map(r => `
      <div class="search-result-item" onclick="${r.action}; document.getElementById('global-search-results').style.display='none';">
        <div class="result-type">${r.type}</div>
        <div class="result-title">${r.title}</div>
        <div class="result-sub">${r.sub}</div>
      </div>`).join('');
  } else {
    overlay.style.display = 'none';
  }
}

// Close search overlay when clicking outside
document.addEventListener('click', (e) => {
  const overlay = document.getElementById('global-search-results');
  const searchInput = document.getElementById('global-search');
  if (overlay && !overlay.contains(e.target) && e.target !== searchInput) {
    overlay.style.display = 'none';
  }
});

// ========================== PERSISTENCE ==========================
const STORAGE_KEY = 'AUTOGESTAO_DB';

function saveToLocalStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DB));
}

function loadFromLocalStorage() {
  const data = localStorage.getItem(STORAGE_KEY);
  if (data) {
    const parsed = JSON.parse(data);
    Object.assign(DB, parsed);
  }
}

// ========================== DATA ==========================
const DB = {
  clientes: [],
  funcionarios: [],
  itens: [],
  ordens: [],
  contas: [],
  caixa: [],
  ponto: {
    hoje: []
  },
  veiculos: []
};

// ========================== NAVIGATION ==========================
let currentPage = 'dashboard';
const titles = {dashboard:'Dashboard',clientes:'Clientes',funcionarios:'Funcionários',itens:'Itens / Peças',veiculos:'Veículos',ordens:'Ordens de Serviço',estoque:'Estoque',notas:'Notas Fiscais',financeiro:'Fluxo de Caixa',contas:'Contas & Boletos',ponto:'Ponto Eletrônico',salarios:'Folha de Salários'};

function navigate(page) {
  currentPage = page;
  document.getElementById('page-title').textContent = titles[page] || page;
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(el => { if(el.getAttribute('onclick')?.includes(`'${page}'`)) el.classList.add('active'); });
  renderPage(page);
}

function renderPage(page) {
  const c = document.getElementById('content');
  const pages = {
    dashboard: renderDashboard,
    clientes: renderClientes,
    funcionarios: renderFuncionarios,
    itens: renderItens,
    veiculos: renderVeiculos,
    ordens: renderOrdens,
    estoque: renderEstoque,
    notas: renderNotas,
    financeiro: renderFinanceiro,
    contas: renderContas,
    ponto: renderPonto,
    salarios: renderSalarios,
  };
  if(pages[page]) { c.innerHTML = ''; pages[page](c); }
}

// ========================== DASHBOARD ==========================
function renderDashboard(c) {
  const totalEntradas = DB.caixa.filter(x=>x.tipo==='Entrada').reduce((a,b)=>a+b.valor,0);
  const totalSaidas = DB.caixa.filter(x=>x.tipo==='Saída').reduce((a,b)=>a+b.valor,0);
  const saldo = totalEntradas - totalSaidas;
  const osAbertas = DB.ordens.filter(x=>x.status!=='Entregue' && x.status!=='Concluído').length;
  const contasVenc = DB.contas.filter(x=>x.status==='Pendente' && x.tipo==='Pagar').reduce((a,b)=>a+b.valor,0);

  // Calcular dados por categoria para o gráfico
  const categorias = DB.caixa.reduce((acc, curr) => {
    acc[curr.cat] = (acc[curr.cat] || 0) + curr.valor;
    return acc;
  }, {});
  const maxVal = Math.max(...Object.values(categorias), 1);

  c.innerHTML = `
  <div class="cards-grid">
    <div class="stat-card">
      <div class="stat-icon">💰</div>
      <div class="stat-card-label">Saldo do Caixa <button class="help-btn" onclick="showHelp(this,'Saldo atual do caixa: diferença entre todas as entradas e saídas.')">?</button></div>
      <div class="stat-card-value" style="color:${saldo>=0?'var(--green)':'var(--red)'}">R$${saldo.toLocaleString('pt-BR',{minimumFractionDigits:2})}</div>
      <div class="stat-card-sub">Total acumulado</div>
    </div>
    <div class="stat-card">
      <div class="stat-icon">📋</div>
      <div class="stat-card-label">Ordens Abertas <button class="help-btn" onclick="showHelp(this,'Quantidade de ordens de serviço em andamento ou aguardando.')">?</button></div>
      <div class="stat-card-value">${osAbertas}</div>
      <div class="stat-card-sub">${DB.ordens.length} total histórico</div>
    </div>
    <div class="stat-card">
      <div class="stat-icon">👥</div>
      <div class="stat-card-label">Clientes Ativos <button class="help-btn" onclick="showHelp(this,'Total de clientes cadastrados.')">?</button></div>
      <div class="stat-card-value">${DB.clientes.length}</div>
      <div class="stat-card-sub">cadastrados</div>
    </div>
    <div class="stat-card">
      <div class="stat-icon">⚠️</div>
      <div class="stat-card-label">A Pagar (Pendente) <button class="help-btn" onclick="showHelp(this,'Total em reais de contas a pagar que ainda estão pendentes.')">?</button></div>
      <div class="stat-card-value" style="color:var(--red)">R$${contasVenc.toLocaleString('pt-BR',{minimumFractionDigits:2})}</div>
      <div class="stat-card-sub">Vencimentos pendentes</div>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px;">
    <div class="section">
      <div class="section-header"><span class="section-title">📈 Movimentação por Categoria</span></div>
      <div class="section-body">
        <div class="chart-bar">
          ${Object.entries(categorias).length ? Object.entries(categorias).map(([cat, val]) => `
            <div class="chart-row">
              <div class="chart-label">${cat}</div>
              <div class="chart-bar-track"><div class="chart-bar-fill" style="width:${(val/maxVal)*100}%;background:var(--blue)">R$${val.toFixed(0)}</div></div>
            </div>
          `).join('') : '<div class="empty-state" style="padding:20px 0;"><p>Sem dados financeiros para exibir.</p></div>'}
        </div>
        <div class="sep"></div>
        <div style="display:flex;gap:20px;font-size:12px;">
          <div><span class="status-dot" style="background:var(--green)"></span>Entradas: <strong style="color:var(--green)">R$${totalEntradas.toLocaleString('pt-BR',{minimumFractionDigits:2})}</strong></div>
          <div><span class="status-dot" style="background:var(--red)"></span>Saídas: <strong style="color:var(--red)">R$${totalSaidas.toLocaleString('pt-BR',{minimumFractionDigits:2})}</strong></div>
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-header"><span class="section-title">🔧 Últimas Ordens de Serviço</span></div>
      <div class="section-body" style="padding:0;">
        <div class="timeline" style="padding:16px 20px;">
          ${DB.ordens.length ? DB.ordens.slice(0, 5).map(o=>`
          <div class="timeline-item">
            <div class="timeline-line"><div class="timeline-dot"></div><div class="timeline-bar"></div></div>
            <div class="timeline-content">
              <div class="timeline-title">OS #${o.id} — ${o.cliente}</div>
              <div class="timeline-desc">${o.veiculo} | ${o.servico}</div>
              <div style="margin-top:4px;">${badgeStatus(o.status)}</div>
              <div class="timeline-time">${o.data} | Resp: ${o.responsavel}</div>
            </div>
          </div>`).join('') : '<div class="empty-state" style="padding:20px 0;"><p>Nenhuma OS cadastrada.</p></div>'}
        </div>
      </div>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
    <div class="section">
      <div class="section-header"><span class="section-title">📦 Estoque Crítico</span></div>
      <div class="section-body">
        ${DB.itens.filter(x=>x.estoque<=x.minimo).length ? DB.itens.filter(x=>x.estoque<=x.minimo).map(item=>`
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">
          <div>
            <div style="font-size:13px;font-weight:600;">${item.nome}</div>
            <div style="font-size:11px;color:var(--text3);">${item.estoque} unid. (mín: ${item.minimo})</div>
          </div>
          <span class="badge badge-red">⚠️ Crítico</span>
        </div>`).join('') : '<div class="empty-state" style="padding:10px 0;"><p>Estoque em dia.</p></div>'}
      </div>
    </div>
    <div class="section">
      <div class="section-header"><span class="section-title">📅 Contas Próximas de Vencer</span></div>
      <div class="section-body">
        ${DB.contas.filter(x=>x.status==='Pendente').length ? DB.contas.filter(x=>x.status==='Pendente').slice(0, 5).map(c=>`
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">
          <div>
            <div style="font-size:13px;font-weight:600;">${c.desc}</div>
            <div style="font-size:11px;color:var(--text3);">Vence: ${c.venc}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-family:'JetBrains Mono',monospace;font-size:13px;color:${c.tipo==='Pagar'?'var(--red)':'var(--green)'};">${c.tipo==='Pagar'?'-':'+'} R$${c.valor.toFixed(2)}</div>
            ${badgeTipo(c.tipo)}
          </div>
        </div>`).join('') : '<div class="empty-state" style="padding:10px 0;"><p>Sem contas pendentes.</p></div>'}
      </div>
    </div>
  </div>`;
}

// ========================== CLIENTES ==========================
function renderClientes(c) {
  c.innerHTML = `
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalNovoCliente()">➕ Novo Cliente</button>
    <button class="btn btn-secondary" onclick="exportToCSV('clientes')">📥 Exportar CSV</button>
    <div class="search-bar"><span>🔍</span><input type="text" id="search-cli" placeholder="Buscar cliente..." oninput="filterTable('tbl-clientes','search-cli')"></div>
    <button class="help-btn" style="width:28px;height:28px;font-size:13px;" onclick="showHelp(this,'Aqui você cadastra todos os clientes da sua oficina. Cada cliente é categorizado pelo tipo de serviço prestado.')">?</button>
  </div>
  <div class="section">
    <div class="section-header">
      <span class="section-title">👥 Clientes Cadastrados (${DB.clientes.length})</span>
    </div>
    <div class="table-wrap">
      <table id="tbl-clientes">
        <thead><tr><th>Nome</th><th>CPF</th><th>Telefone</th><th>Tipo de Serviço</th><th>Cidade</th><th>Status</th><th>Cadastro</th><th>Ações</th></tr></thead>
        <tbody>
          ${DB.clientes.map(cl=>`<tr>
            <td><strong>${cl.nome}</strong></td>
            <td style="font-family:'JetBrains Mono',monospace;font-size:12px;">${cl.cpf}</td>
            <td>${cl.tel}</td>
            <td><span class="badge badge-blue">${cl.tipo}</span></td>
            <td>${cl.cidade}</td>
            <td>${cl.status==='Ativo'?'<span class="badge badge-green">Ativo</span>':'<span class="badge badge-red">Inativo</span>'}</td>
            <td style="font-size:12px;color:var(--text3);">${cl.cadastro}</td>
            <td><button class="btn btn-secondary btn-sm" onclick="verCliente(${cl.id})">👁 Ver</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function modalNovoCliente() {
  showModal('Novo Cliente', `
  <div class="form-grid">
    <div class="form-group"><label class="form-label">Nome Completo *</label><input class="form-input" placeholder="Ex: João da Silva" id="cli-nome"></div>
    <div class="form-group"><label class="form-label">CPF / CNPJ</label><input class="form-input" placeholder="000.000.000-00" id="cli-cpf"></div>
    <div class="form-group"><label class="form-label">Telefone</label><input class="form-input" placeholder="(17) 99999-0000" id="cli-tel"></div>
    <div class="form-group"><label class="form-label">Cidade</label><input class="form-input" placeholder="Barretos" id="cli-cidade"></div>
    <div class="form-group">
      <label class="form-label">Tipo de Serviço <button class="help-btn" onclick="showHelp(this,'Escolha o principal tipo de serviço que esse cliente usa na sua oficina.')">?</button></label>
      <select class="form-select" id="cli-tipo">
        <option>Mecânica</option><option>Funilaria</option><option>Elétrica</option><option>Revisão Geral</option><option>Pintura</option><option>Alinhamento</option><option>Outro</option>
      </select>
    </div>
    <div class="form-group"><label class="form-label">E-mail</label><input class="form-input" placeholder="cliente@email.com" id="cli-email"></div>
    <div class="form-group full"><label class="form-label">Observações</label><textarea class="form-textarea" placeholder="Informações adicionais..." id="cli-obs"></textarea></div>
  </div>`,
  [
    {label:'Cancelar', class:'btn-secondary', action:'closeModal()'},
    {label:'✅ Salvar Cliente', class:'btn-primary', action:`saveCliente()`}
  ]);
}

function saveCliente() {
  const nome = document.getElementById('cli-nome').value;
  if(!nome) { alert('Preencha o nome do cliente!'); return; }
  const novo = {
    id: DB.clientes.length+1,
    nome, cpf: document.getElementById('cli-cpf').value,
    tel: document.getElementById('cli-tel').value,
    tipo: document.getElementById('cli-tipo').value,
    cidade: document.getElementById('cli-cidade').value,
    status: 'Ativo', obs: document.getElementById('cli-obs').value,
    cadastro: new Date().toLocaleDateString('pt-BR')
  };
  DB.clientes.push(novo);
  saveToLocalStorage();
  closeModal();
  navigate('clientes');
  showToast('✅ Cliente cadastrado com sucesso!');
}

function verCliente(id) {
  const cl = DB.clientes.find(x=>x.id===id);
  const osCliente = DB.ordens.filter(x=>x.cliente===cl.nome);
  showModal('Ficha do Cliente', `
  <div style="display:flex;gap:20px;margin-bottom:20px;align-items:center;">
    <div style="width:64px;height:64px;border-radius:50%;background:var(--accent);display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;color:#000;flex-shrink:0;">${cl.nome[0]}</div>
    <div>
      <div style="font-size:18px;font-weight:700;">${cl.nome}</div>
      <div style="font-size:13px;color:var(--text2);">${cl.tel} | ${cl.cidade}</div>
      <div style="margin-top:6px;">${cl.status==='Ativo'?'<span class="badge badge-green">Ativo</span>':'<span class="badge badge-red">Inativo</span>'} <span class="badge badge-blue">${cl.tipo}</span></div>
    </div>
  </div>
  <div class="sep"></div>
  <div style="font-size:13px;font-weight:700;margin-bottom:12px;">📋 Histórico de Ordens de Serviço</div>
  ${osCliente.length ? osCliente.map(o=>`
  <div style="background:var(--surface2);border-radius:var(--radius-sm);padding:12px;margin-bottom:8px;">
    <div style="display:flex;justify-content:space-between;">
      <strong>OS #${o.id} — ${o.servico}</strong> ${badgeStatus(o.status)}
    </div>
    <div style="font-size:12px;color:var(--text2);margin-top:4px;">${o.veiculo} | Data: ${o.data} | Valor: R$${o.valor.toFixed(2)}</div>
  </div>`).join('') : '<div style="color:var(--text3);font-size:13px;">Nenhuma ordem encontrada.</div>'}`,
  [{label:'Fechar', class:'btn-secondary', action:'closeModal()'}]);
}

// ========================== FUNCIONÁRIOS ==========================
function renderFuncionarios(c) {
  c.innerHTML = `
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalNovoFunc()">➕ Novo Funcionário</button>
    <div class="search-bar"><span>🔍</span><input type="text" id="search-func" placeholder="Buscar funcionário..." oninput="filterTable('tbl-func','search-func')"></div>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">👤 Funcionários (${DB.funcionarios.length})</span></div>
    <div class="table-wrap">
      <table id="tbl-func">
        <thead><tr><th>Nome</th><th>CPF</th><th>Cargo</th><th>Salário</th><th>Admissão</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${DB.funcionarios.map(f=>`<tr>
            <td><strong>${f.nome}</strong><div style="font-size:11px;color:var(--text3);">${f.tel}</div></td>
            <td style="font-family:'JetBrains Mono',monospace;font-size:12px;">${f.cpf}</td>
            <td><span class="badge badge-purple">${f.cargo}</span></td>
            <td style="font-family:'JetBrains Mono',monospace;color:var(--green);">R$${f.salario.toFixed(2)}</td>
            <td style="font-size:12px;">${f.admissao}</td>
            <td><span class="badge badge-green">${f.status}</span></td>
            <td style="display:flex;gap:6px;">
              <button class="btn btn-secondary btn-sm" onclick="verFuncionario(${f.id})">👁 Ver</button>
              <button class="btn btn-success btn-sm" onclick="showToast('📍 Abrindo histórico de ponto...')">⏰ Ponto</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function modalNovoFunc() {
  showModal('Novo Funcionário', `
  <div class="form-grid">
    <div class="form-group"><label class="form-label">Nome Completo *</label><input class="form-input" id="func-nome" placeholder="Nome do funcionário"></div>
    <div class="form-group"><label class="form-label">CPF *</label><input class="form-input" id="func-cpf" placeholder="000.000.000-00"></div>
    <div class="form-group"><label class="form-label">Telefone</label><input class="form-input" id="func-tel" placeholder="(17) 99999-0000"></div>
    <div class="form-group">
      <label class="form-label">Cargo</label>
      <select class="form-select" id="func-cargo">
        <option>Mecânico</option><option>Funileiro</option><option>Pintor</option><option>Eletricista</option><option>Atendente</option><option>Financeiro</option><option>Gerente</option>
      </select>
    </div>
    <div class="form-group"><label class="form-label">Salário Base (R$)</label><input class="form-input" id="func-salario" type="number" placeholder="0.00"></div>
    <div class="form-group"><label class="form-label">Data de Admissão</label><input class="form-input" id="func-admissao" type="date"></div>
    <div class="form-group"><label class="form-label">E-mail</label><input class="form-input" id="func-email" placeholder="func@email.com"></div>
    <div class="form-group"><label class="form-label">PIS/PASEP</label><input class="form-input" id="func-pis" placeholder="000.00000.00-0"></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:'✅ Salvar', class:'btn-primary', action:'saveFunc()'}]);
}

function saveFunc() {
  const nome = document.getElementById('func-nome').value;
  if(!nome) { alert('Preencha o nome!'); return; }
  DB.funcionarios.push({id:DB.funcionarios.length+1, nome, cpf:document.getElementById('func-cpf').value, cargo:document.getElementById('func-cargo').value, salario:parseFloat(document.getElementById('func-salario').value)||0, admissao:new Date().toLocaleDateString('pt-BR'), status:'Ativo', tel:document.getElementById('func-tel').value});
  saveToLocalStorage();
  closeModal(); navigate('funcionarios'); showToast('✅ Funcionário cadastrado!');
}

function verFuncionario(id) {
  const f = DB.funcionarios.find(x=>x.id===id);
  const osRealizadas = DB.ordens.filter(o => o.responsavel === f.nome && (o.status === 'Concluído' || o.status === 'Entregue'));
  const totalFaturado = osRealizadas.reduce((acc, o) => acc + o.valor, 0);
  const comissao = totalFaturado * 0.10; // 10% commission

  showModal('Ficha do Funcionário', `
  <div style="display:flex;gap:16px;align-items:center;margin-bottom:20px;">
    <div style="width:56px;height:56px;border-radius:50%;background:var(--purple);display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;color:#fff;">${f.nome[0]}</div>
    <div>
      <div style="font-size:17px;font-weight:700;">${f.nome}</div>
      <div style="font-size:12px;color:var(--text2);">${f.cargo} | Admitido em ${f.admissao}</div>
      <span class="badge badge-green">${f.status}</span>
    </div>
  </div>

  <div class="tabs">
    <div class="tab active" onclick="this.parentElement.nextElementSibling.style.display='grid'; this.nextElementSibling.classList.remove('active'); this.classList.add('active'); document.getElementById('func-performance-view').style.display='none';">Dados</div>
    <div class="tab" onclick="this.parentElement.nextElementSibling.style.display='none'; this.previousElementSibling.classList.remove('active'); this.classList.add('active'); document.getElementById('func-performance-view').style.display='block';">Desempenho</div>
  </div>

  <div class="form-grid" id="func-data-view">
    <div class="form-group"><label class="form-label">CPF</label><input class="form-input" value="${f.cpf}" readonly></div>
    <div class="form-group"><label class="form-label">Telefone</label><input class="form-input" value="${f.tel}" readonly></div>
    <div class="form-group"><label class="form-label">Salário Base</label><input class="form-input" value="R$ ${f.salario.toFixed(2)}" readonly style="color:var(--green);"></div>
  </div>

  <div id="func-performance-view" style="display:none;">
    <div class="cards-grid" style="grid-template-columns: 1fr 1fr; margin-bottom: 16px;">
      <div class="stat-card">
        <div class="stat-card-label">OS Concluídas</div>
        <div class="stat-card-value">${osRealizadas.length}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-label">Comissão (10%)</div>
        <div class="stat-card-value" style="color:var(--green);">R$ ${comissao.toFixed(2)}</div>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>OS</th><th>Data</th><th>Serviço</th><th>Valor MO</th></tr></thead>
        <tbody>
          ${osRealizadas.map(o => `
          <tr>
            <td>#${o.id}</td>
            <td>${o.data}</td>
            <td>${o.servico}</td>
            <td>R$ ${o.valor.toFixed(2)}</td>
          </tr>`).join('')}
          ${!osRealizadas.length ? '<tr><td colspan="4" style="text-align:center; color:var(--text3);">Nenhuma OS concluída.</td></tr>' : ''}
        </tbody>
      </table>
    </div>
  </div>

  <div class="sep"></div>
  <div style="display:flex;gap:10px;">
    <button class="btn btn-secondary" onclick="showToast('📝 Abrindo edição...')">✏️ Editar</button>
    <button class="btn btn-danger" onclick="showToast('⚠️ Funcionário desativado.')">🚫 Desativar</button>
  </div>`,
  [{label:'Fechar', class:'btn-secondary', action:'closeModal()'}]);
}

// ========================== ITENS ==========================
function renderItens(c) {
  c.innerHTML = `
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalNovoItem()">➕ Novo Item</button>
    <div class="search-bar"><span>🔍</span><input type="text" id="search-item" placeholder="Buscar item..." oninput="filterTable('tbl-itens','search-item')"></div>
    <button class="help-btn" style="width:28px;height:28px;font-size:13px;" onclick="showHelp(this,'Cadastre peças, materiais e produtos usados nos serviços. O sistema alerta quando o estoque estiver baixo.')">?</button>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">🔧 Itens Cadastrados (${DB.itens.length})</span></div>
    <div class="table-wrap">
      <table id="tbl-itens">
        <thead><tr><th>Código</th><th>Nome</th><th>Categoria</th><th>Unid.</th><th>Custo</th><th>Preço Venda</th><th>Estoque</th><th>Mínimo</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${DB.itens.map(it=>`<tr>
            <td style="font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--text3);">${it.cod}</td>
            <td><strong>${it.nome}</strong></td>
            <td><span class="badge badge-gray">${it.cat}</span></td>
            <td style="font-size:12px;">${it.unid}</td>
            <td style="font-family:'JetBrains Mono',monospace;font-size:12px;">R$${it.custo.toFixed(2)}</td>
            <td style="font-family:'JetBrains Mono',monospace;color:var(--green);">R$${it.preco.toFixed(2)}</td>
            <td style="font-family:'JetBrains Mono',monospace;">${it.estoque}</td>
            <td style="font-size:12px;color:var(--text3);">${it.minimo}</td>
            <td>${it.estoque<=it.minimo?'<span class="badge badge-red">⚠️ Crítico</span>':'<span class="badge badge-green">OK</span>'}</td>
            <td style="display:flex;gap:4px;">
              <button class="btn btn-secondary btn-sm" onclick="showToast('✏️ Edição em breve...')">✏️</button>
              <button class="btn btn-danger btn-sm" onclick="showToast('🗑️ Item removido.')">🗑️</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function modalNovoItem() {
  showModal('Novo Item / Peça', `
  <div class="form-grid">
    <div class="form-group"><label class="form-label">Nome do Item *</label><input class="form-input" id="it-nome" placeholder="Ex: Filtro de Óleo"></div>
    <div class="form-group"><label class="form-label">Código</label><input class="form-input" id="it-cod" placeholder="IT007"></div>
    <div class="form-group">
      <label class="form-label">Categoria</label>
      <select class="form-select" id="it-cat"><option>Motor</option><option>Freio</option><option>Filtro</option><option>Lubrificante</option><option>Fluido</option><option>Elétrico</option><option>Funilaria</option><option>Outro</option></select>
    </div>
    <div class="form-group"><label class="form-label">Unidade</label><select class="form-select" id="it-unid"><option>Unid</option><option>Litro</option><option>Jogo</option><option>Kit</option><option>Metro</option></select></div>
    <div class="form-group"><label class="form-label">Custo (R$) <button class="help-btn" onclick="showHelp(this,'Valor que você pagou para comprar o item do fornecedor.')">?</button></label><input class="form-input" id="it-custo" type="number" placeholder="0.00"></div>
    <div class="form-group"><label class="form-label">Preço de Venda (R$)</label><input class="form-input" id="it-preco" type="number" placeholder="0.00"></div>
    <div class="form-group"><label class="form-label">Qtd. Inicial em Estoque</label><input class="form-input" id="it-est" type="number" placeholder="0"></div>
    <div class="form-group"><label class="form-label">Qtd. Mínima (Alerta) <button class="help-btn" onclick="showHelp(this,'Quando o estoque chegar nesse número, o sistema vai te avisar para comprar mais.')">?</button></label><input class="form-input" id="it-min" type="number" placeholder="5"></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:'✅ Salvar', class:'btn-primary', action:'saveItem()'}]);
}

function saveItem() {
  const nome = document.getElementById('it-nome').value;
  if(!nome) { alert('Preencha o nome!'); return; }
  DB.itens.push({id:DB.itens.length+1, cod:document.getElementById('it-cod').value||`IT00${DB.itens.length+1}`, nome, cat:document.getElementById('it-cat').value, unid:document.getElementById('it-unid').value, preco:parseFloat(document.getElementById('it-preco').value)||0, custo:parseFloat(document.getElementById('it-custo').value)||0, estoque:parseInt(document.getElementById('it-est').value)||0, minimo:parseInt(document.getElementById('it-min').value)||5});
  saveToLocalStorage();
  closeModal(); navigate('itens'); showToast('✅ Item cadastrado!');
}

// ========================== VEÍCULOS ==========================
function renderVeiculos(c) {
  c.innerHTML = `
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalNovoVeiculo()">➕ Novo Veículo</button>
    <div class="search-bar"><span>🔍</span><input type="text" id="search-veic" placeholder="Buscar por placa ou cliente..." oninput="filterTable('tbl-veic','search-veic')"></div>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">🚙 Veículos Cadastrados (${DB.veiculos.length})</span></div>
    <div class="table-wrap">
      <table id="tbl-veic">
        <thead><tr><th>Placa</th><th>Modelo</th><th>Cliente</th><th>Cor</th><th>KM Atual</th><th>Ações</th></tr></thead>
        <tbody>
          ${DB.veiculos.map(v=>`<tr>
            <td style="font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--accent);">${v.placa}</td>
            <td><strong>${v.modelo}</strong></td>
            <td>${v.cliente}</td>
            <td>${v.cor}</td>
            <td style="font-family:'JetBrains Mono',monospace;">${v.km} km</td>
            <td><button class="btn btn-secondary btn-sm" onclick="showToast('🚗 Histórico do veículo...')">📋 Histórico</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function modalNovoVeiculo() {
  showModal('Cadastrar Veículo', `
  <div class="form-grid">
    <div class="form-group"><label class="form-label">Placa *</label><input class="form-input" id="veic-placa" placeholder="ABC-1234 ou ABC1D23"></div>
    <div class="form-group"><label class="form-label">Modelo *</label><input class="form-input" id="veic-modelo" placeholder="Ex: Fiat Strada 2020"></div>
    <div class="form-group"><label class="form-label">Cliente Proprietário</label><select class="form-select" id="veic-cliente">${DB.clientes.map(cl=>`<option>${cl.nome}</option>`).join('')}</select></div>
    <div class="form-group"><label class="form-label">Cor</label><input class="form-input" id="veic-cor" placeholder="Branca"></div>
    <div class="form-group"><label class="form-label">KM Atual</label><input class="form-input" id="veic-km" type="number" placeholder="0"></div>
    <div class="form-group"><label class="form-label">Chassi (RENAVAM)</label><input class="form-input" id="veic-chassi" placeholder="00000000000"></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:'✅ Salvar', class:'btn-primary', action:'saveVeiculo()'}]);
}

function saveVeiculo() {
  const placa = document.getElementById('veic-placa').value;
  if(!placa) { alert('Informe a placa!'); return; }
  DB.veiculos.push({id:DB.veiculos.length+1, placa, modelo:document.getElementById('veic-modelo').value, cliente:document.getElementById('veic-cliente').value, cor:document.getElementById('veic-cor').value, km:document.getElementById('veic-km').value||'0'});
  saveToLocalStorage();
  closeModal(); navigate('veiculos'); showToast('✅ Veículo cadastrado!');
}

// ========================== ORDENS ==========================
function renderOrdens(c) {
  c.innerHTML = `
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalNovaOS()">➕ Nova Ordem de Serviço</button>
    <div class="search-bar"><span>🔍</span><input type="text" id="search-os" placeholder="Buscar OS, cliente, veículo..." oninput="filterTable('tbl-os','search-os')"></div>
    <button class="help-btn" style="width:28px;height:28px;font-size:13px;" onclick="showHelp(this,'A Ordem de Serviço registra todo o trabalho feito no veículo do cliente: serviços, peças usadas, responsável e prazo.')">?</button>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">📋 Ordens de Serviço</span></div>
    <div class="table-wrap">
      <table id="tbl-os">
        <thead><tr><th>Nº OS</th><th>Cliente</th><th>Veículo</th><th>Serviço</th><th>Responsável</th><th>Status</th><th>Prazo</th><th>Valor</th><th>Ações</th></tr></thead>
        <tbody>
          ${DB.ordens.map(o=>`<tr>
            <td style="font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--accent);">#${o.id}</td>
            <td><strong>${o.cliente}</strong></td>
            <td style="font-size:12px;">${o.veiculo}</td>
            <td style="font-size:12px;">${o.servico}</td>
            <td style="font-size:12px;">${o.responsavel}</td>
            <td>${badgeStatus(o.status)}</td>
            <td style="font-size:12px;">${o.prazo}</td>
            <td style="font-family:'JetBrains Mono',monospace;color:var(--green);">R$${o.valor.toFixed(2)}</td>
            <td style="display:flex;gap:4px;">
              <button class="btn btn-secondary btn-sm" onclick="verOS(${o.id})">👁 Ver</button>
              <button class="btn btn-primary_sm" onclick="showToast('🖨️ Imprimindo OS #${o.id}...')">🖨️</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function modalNovaOS() {
  showModal('Nova Ordem de Serviço', `
  <div class="form-grid">
    <div class="form-group"><label class="form-label">Cliente *</label><select class="form-select" id="os-cliente">${DB.clientes.map(cl=>`<option>${cl.nome}</option>`).join('')}</select></div>
    <div class="form-group"><label class="form-label">Veículo *</label><select class="form-select" id="os-veiculo">${DB.veiculos.map(v=>`<option>${v.modelo} (${v.placa})</option>`).join('')}</select></div>
    <div class="form-group"><label class="form-label">Tipo de Serviço *</label><select class="form-select" id="os-tipo"><option>Mecânica</option><option>Funilaria</option><option>Elétrica</option><option>Revisão</option><option>Troca de Óleo</option><option>Alinhamento</option><option>Pintura</option><option>Outro</option></select></div>
    <div class="form-group"><label class="form-label">Responsável</label><select class="form-select" id="os-resp">${DB.funcionarios.map(f=>`<option>${f.nome}</option>`).join('')}</select></div>
    <div class="form-group"><label class="form-label">Data de Entrada</label><input class="form-input" id="os-data" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
    <div class="form-group"><label class="form-label">Prazo de Entrega</label><input class="form-input" id="os-prazo" type="date"></div>
    <div class="form-group"><label class="form-label">Valor Estimado (R$)</label><input class="form-input" id="os-valor" type="number" placeholder="0.00"></div>
    <div class="form-group full"><label class="form-label">Descrição do Serviço *</label><textarea class="form-textarea" id="os-desc" placeholder="Descreva o problema relatado e os serviços a realizar..."></textarea></div>
    <div class="form-group full"><label class="form-label">Observações Internas</label><textarea class="form-textarea" id="os-obs" placeholder="Informações para a equipe..."></textarea></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:'✅ Abrir OS', class:'btn-primary', action:'saveOS()'}], 'modal-lg');
}

function saveOS() {
  const desc = document.getElementById('os-desc').value;
  if(!desc) { alert('Descreva o serviço!'); return; }
  const newId = Math.max(...DB.ordens.map(x=>x.id))+1;
  DB.ordens.unshift({id:newId, cliente:document.getElementById('os-cliente').value, veiculo:document.getElementById('os-veiculo').value, servico:document.getElementById('os-tipo').value+' - '+desc.substring(0,40), status:'Em Andamento', valor:parseFloat(document.getElementById('os-valor').value)||0, responsavel:document.getElementById('os-resp').value, data:new Date().toLocaleDateString('pt-BR'), prazo:document.getElementById('os-prazo').value||'A definir', itens:[]});
  saveToLocalStorage();
  closeModal(); navigate('ordens'); showToast(`✅ OS #${newId} aberta com sucesso!`);
}

function verOS(id) {
  const o = DB.ordens.find(x=>x.id===id);
  const totalItens = (o.itens || []).reduce((acc, it) => acc + (it.preco * it.qtd), 0);
  
  showModal(`Ordem de Serviço #${o.id}`, `
  <div class="alert alert-info"><div class="alert-icon">ℹ️</div><div class="alert-text"><strong>OS #${o.id} — ${o.status}</strong>Aberta em ${o.data} | Prazo: ${o.prazo}</div></div>
  
  <div class="tabs">
    <div class="tab active" onclick="this.parentElement.nextElementSibling.style.display='grid'; this.nextElementSibling.classList.remove('active'); this.classList.add('active'); document.getElementById('os-itens-view').style.display='none';">Geral</div>
    <div class="tab" onclick="this.parentElement.nextElementSibling.style.display='none'; this.previousElementSibling.classList.remove('active'); this.classList.add('active'); document.getElementById('os-itens-view').style.display='block';">Peças / Itens</div>
  </div>

  <div class="form-grid" id="os-general-view">
    <div class="form-group"><label class="form-label">Cliente</label><input class="form-input" value="${o.cliente}" readonly></div>
    <div class="form-group"><label class="form-label">Veículo</label><input class="form-input" value="${o.veiculo}" readonly></div>
    <div class="form-group"><label class="form-label">Serviço</label><input class="form-input" value="${o.servico}" readonly></div>
    <div class="form-group"><label class="form-label">Responsável</label><input class="form-input" value="${o.responsavel}" readonly></div>
    <div class="form-group"><label class="form-label">Valor Mão de Obra</label><input class="form-input" value="R$ ${o.valor.toFixed(2)}" readonly style="color:var(--green);"></div>
    <div class="form-group"><label class="form-label">Total Peças</label><input class="form-input" value="R$ ${totalItens.toFixed(2)}" readonly style="color:var(--accent);"></div>
    <div class="form-group full"><label class="form-label">Total Geral</label><div style="font-size:24px; font-weight:800; color:var(--green); font-family:'JetBrains Mono',monospace;">R$ ${(o.valor + totalItens).toFixed(2)}</div></div>
  </div>

  <div id="os-itens-view" style="display:none;">
    <div class="quick-actions" style="margin-bottom:12px;">
      <select class="form-select" id="add-item-select" style="flex:1;">
        ${DB.itens.map(it => `<option value="${it.id}">${it.nome} (Estoque: ${it.estoque}) - R$${it.preco.toFixed(2)}</option>`).join('')}
      </select>
      <input type="number" id="add-item-qtd" value="1" min="1" class="form-input" style="width:70px;">
      <button class="btn btn-primary btn-sm" onclick="addItemToOS(${o.id})">➕ Add</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Item</th><th>Qtd</th><th>Preço</th><th>Subtotal</th><th>Ações</th></tr></thead>
        <tbody>
          ${(o.itens || []).map((it, idx) => `
          <tr>
            <td>${it.nome}</td>
            <td>${it.qtd}</td>
            <td>R$${it.preco.toFixed(2)}</td>
            <td>R$${(it.preco * it.qtd).toFixed(2)}</td>
            <td><button class="btn btn-danger btn-sm" onclick="removeItemFromOS(${o.id}, ${idx})">🗑️</button></td>
          </tr>`).join('')}
          ${!(o.itens || []).length ? '<tr><td colspan="5" style="text-align:center; color:var(--text3);">Nenhum item adicionado.</td></tr>' : ''}
        </tbody>
      </table>
    </div>
  </div>

  <div class="sep"></div>
  <div style="display:flex;gap:10px;flex-wrap:wrap;">
    <button class="btn btn-success" onclick="updateOSStatus(${o.id},'Concluído')">✅ Marcar Concluído</button>
    <button class="btn btn-primary" onclick="updateOSStatus(${o.id},'Entregue')">🚗 Marcar Entregue</button>
    <button class="btn btn-secondary" onclick="showToast('🖨️ Gerando PDF da OS...')">🖨️ Imprimir</button>
  </div>`,
  [{label:'Fechar', class:'btn-secondary', action:'closeModal()'}], 'modal-lg');
}

function addItemToOS(osId) {
  const itemId = parseInt(document.getElementById('add-item-select').value);
  const qtd = parseInt(document.getElementById('add-item-qtd').value);
  const os = DB.ordens.find(x => x.id === osId);
  const item = DB.itens.find(x => x.id === itemId);

  if (item.estoque < qtd) {
    alert('Estoque insuficiente!');
    return;
  }

  item.estoque -= qtd;
  if (!os.itens) os.itens = [];
  
  const existing = os.itens.find(i => i.id === itemId);
  if (existing) {
    existing.qtd += qtd;
  } else {
    os.itens.push({ id: item.id, nome: item.nome, preco: item.preco, qtd: qtd });
  }

  saveToLocalStorage();
  renderNotifications(); // update low stock notifications
  verOS(osId); // refresh modal
  showToast(`✅ ${item.nome} adicionado à OS!`);
}

function removeItemFromOS(osId, idx) {
  const os = DB.ordens.find(x => x.id === osId);
  const itemInOS = os.itens[idx];
  const itemInDB = DB.itens.find(x => x.id === itemInOS.id);

  itemInDB.estoque += itemInOS.qtd;
  os.itens.splice(idx, 1);

  saveToLocalStorage();
  renderNotifications();
  verOS(osId);
  showToast(`🗑️ Item removido e devolvido ao estoque.`);
}

function updateOSStatus(id, status) {
  const o = DB.ordens.find(x=>x.id===id);
  if(o) o.status = status;
  saveToLocalStorage();
  closeModal(); navigate('ordens'); showToast(`✅ OS #${id} atualizada para "${status}"`);
}

// ========================== ESTOQUE ==========================
function renderEstoque(c) {
  const criticos = DB.itens.filter(x=>x.estoque<=x.minimo);
  c.innerHTML = `
  ${criticos.length ? `<div class="alert alert-danger"><div class="alert-icon">⚠️</div><div class="alert-text"><strong>${criticos.length} item(ns) com estoque crítico!</strong>${criticos.map(x=>x.nome).join(', ')} — necessita reposição urgente.</div></div>` : ''}
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalMovEstoque('entrada')">📥 Entrada de Estoque</button>
    <button class="btn btn-secondary" onclick="modalMovEstoque('saida')">📤 Saída de Estoque</button>
    <button class="help-btn" style="width:28px;height:28px;font-size:13px;" onclick="showHelp(this,'Controle de entradas e saídas do almoxarifado. Registre quando comprar peças ou usar em serviços.')">?</button>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">📦 Posição do Estoque</span></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Item</th><th>Categoria</th><th>Em Estoque</th><th>Mínimo</th><th>Situação</th><th>Valor em Estoque</th><th>Movimentar</th></tr></thead>
        <tbody>
          ${DB.itens.map(it=>{
            const pct = Math.min(100, Math.round((it.estoque/Math.max(it.minimo*3,1))*100));
            return `<tr>
              <td><strong>${it.nome}</strong><div style="font-size:11px;color:var(--text3);">${it.cod} | ${it.unid}</div></td>
              <td><span class="badge badge-gray">${it.cat}</span></td>
              <td><div style="font-family:'JetBrains Mono',monospace;font-size:15px;font-weight:700;">${it.estoque}</div><div class="progress-bar" style="width:100px;margin-top:4px;"><div class="progress-fill" style="width:${pct}%;background:${it.estoque<=it.minimo?'var(--red)':'var(--green)'}"></div></div></td>
              <td style="color:var(--text3);">${it.minimo}</td>
              <td>${it.estoque<=it.minimo?'<span class="badge badge-red">⚠️ Crítico</span>':it.estoque<=it.minimo*2?'<span class="badge badge-orange">⚡ Baixo</span>':'<span class="badge badge-green">OK</span>'}</td>
              <td style="font-family:'JetBrains Mono',monospace;color:var(--accent);">R$${(it.estoque*it.custo).toFixed(2)}</td>
              <td style="display:flex;gap:4px;">
                <button class="btn btn-success btn-sm" onclick="addEstoque(${it.id})">+</button>
                <button class="btn btn-danger btn-sm" onclick="removeEstoque(${it.id})">-</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <div class="summary-row">
      <span>Valor total do estoque:</span>
      <strong style="color:var(--accent);">R$${DB.itens.reduce((a,b)=>a+b.estoque*b.custo,0).toLocaleString('pt-BR',{minimumFractionDigits:2})}</strong>
    </div>
  </div>`;
}

function addEstoque(id) {
  const qtd = prompt('Quantas unidades deseja adicionar?','1');
  if(qtd && !isNaN(qtd) && parseInt(qtd)>0) {
    const it = DB.itens.find(x=>x.id===id);
    it.estoque += parseInt(qtd);
    saveToLocalStorage();
    navigate('estoque');
    showToast(`✅ ${it.nome}: +${qtd} unidade(s) adicionada(s).`);
  }
}

function removeEstoque(id) {
  const qtd = prompt('Quantas unidades deseja retirar?','1');
  if(qtd && !isNaN(qtd) && parseInt(qtd)>0) {
    const it = DB.itens.find(x=>x.id===id);
    if(parseInt(qtd) > it.estoque) { alert('Quantidade maior que o estoque!'); return; }
    it.estoque -= parseInt(qtd);
    saveToLocalStorage();
    navigate('estoque');
    showToast(`✅ ${it.nome}: -${qtd} unidade(s) retirada(s).`);
  }
}

function modalMovEstoque(tipo) {
  showModal(tipo==='entrada'?'📥 Entrada de Estoque':'📤 Saída de Estoque', `
  <div class="form-grid">
    <div class="form-group"><label class="form-label">Item</label><select class="form-select" id="mov-item">${DB.itens.map(it=>`<option value="${it.id}">${it.nome} (Atual: ${it.estoque})</option>`).join('')}</select></div>
    <div class="form-group"><label class="form-label">Quantidade</label><input class="form-input" id="mov-qtd" type="number" placeholder="0" min="1"></div>
    <div class="form-group"><label class="form-label">Data</label><input class="form-input" id="mov-data" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
    <div class="form-group"><label class="form-label">${tipo==='entrada'?'Fornecedor':'Motivo'}</label><input class="form-input" id="mov-ref" placeholder="${tipo==='entrada'?'Nome do fornecedor':'Ex: Usado em OS #47'}"></div>
    <div class="form-group full"><label class="form-label">Observações</label><textarea class="form-textarea" id="mov-obs" placeholder="Informações adicionais..."></textarea></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:`✅ Confirmar ${tipo==='entrada'?'Entrada':'Saída'}`, class:'btn-primary', action:`saveMov('${tipo}')`}]);
}

function saveMov(tipo) {
  const id = parseInt(document.getElementById('mov-item').value);
  const qtd = parseInt(document.getElementById('mov-qtd').value)||0;
  if(!qtd) { alert('Informe a quantidade!'); return; }
  const it = DB.itens.find(x=>x.id===id);
  if(tipo==='entrada') it.estoque += qtd;
  else { if(qtd > it.estoque) { alert('Quantidade maior que o estoque!'); return; } it.estoque -= qtd; }
  saveToLocalStorage();
  closeModal(); navigate('estoque'); showToast(`✅ Movimentação registrada: ${tipo==='entrada'?'+':'−'}${qtd} × ${it.nome}`);
}

// ========================== FINANCEIRO ==========================
function renderFinanceiro(c) {
  const entradas = DB.caixa.filter(x=>x.tipo==='Entrada').reduce((a,b)=>a+b.valor,0);
  const saidas = DB.caixa.filter(x=>x.tipo==='Saída').reduce((a,b)=>a+b.valor,0);
  const saldo = entradas - saidas;

  // Mock data for categories
  const catSummary = DB.caixa.reduce((acc, item) => {
    if (!acc[item.cat]) acc[item.cat] = 0;
    acc[item.cat] += item.valor;
    return acc;
  }, {});

  c.innerHTML = `
  <div class="cards-grid">
    <div class="stat-card"><div class="stat-icon">📈</div><div class="stat-card-label">Total de Entradas</div><div class="stat-card-value" style="color:var(--green)">R$${entradas.toLocaleString('pt-BR',{minimumFractionDigits:2})}</div></div>
    <div class="stat-card"><div class="stat-icon">📉</div><div class="stat-card-label">Total de Saídas</div><div class="stat-card-value" style="color:var(--red)">R$${saidas.toLocaleString('pt-BR',{minimumFractionDigits:2})}</div></div>
    <div class="stat-card"><div class="stat-icon">💰</div><div class="stat-card-label">Saldo do Período</div><div class="stat-card-value" style="color:${saldo>=0?'var(--green)':'var(--red)'}">R$${saldo.toLocaleString('pt-BR',{minimumFractionDigits:2})}</div></div>
  </div>

  <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
    <div class="section">
      <div class="section-header"><span class="section-title">📊 Gastos por Categoria</span></div>
      <div class="section-body">
        <div class="chart-bar">
          ${Object.entries(catSummary).map(([cat, val]) => {
            const pct = Math.min(100, (val / (entradas + saidas)) * 100);
            return `
            <div class="chart-row">
              <div class="chart-label">${cat}</div>
              <div class="chart-bar-track"><div class="chart-bar-fill" style="width:${pct}%; background:var(--blue)">R$${val.toFixed(0)}</div></div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-header"><span class="section-title">⚙️ Ações Rápidas</span></div>
      <div class="section-body">
        <div class="quick-actions" style="flex-direction: column; align-items: stretch;">
          <button class="btn btn-success" onclick="modalLancamento('Entrada')">📈 Registrar Nova Entrada</button>
          <button class="btn btn-danger" onclick="modalLancamento('Saída')">📉 Registrar Nova Saída</button>
          <button class="btn btn-secondary" onclick="exportToCSV('caixa')">📥 Exportar Relatório de Caixa</button>
        </div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-header"><span class="section-title">💰 Fluxo de Caixa — Março 2025</span></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Tipo</th><th>Valor</th></tr></thead>
        <tbody>
          ${DB.caixa.map(lc=>`<tr>
            <td style="font-size:12px;">${lc.data}</td>
            <td><strong>${lc.desc}</strong></td>
            <td><span class="badge badge-gray">${lc.cat}</span></td>
            <td>${lc.tipo==='Entrada'?'<span class="badge badge-green">📈 Entrada</span>':'<span class="badge badge-red">📉 Saída</span>'}</td>
            <td style="font-family:\'JetBrains Mono\',monospace;font-weight:700;color:${lc.tipo==='Entrada'?'var(--green)':'var(--red)'};">${lc.tipo==='Entrada'?'+':'−'} R$${lc.valor.toLocaleString('pt-BR',{minimumFractionDigits:2})}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div class="summary-row">
      <span>Saldo do período:</span>
      <strong style="color:${saldo>=0?'var(--green)':'var(--red)'};">R$${saldo.toLocaleString('pt-BR',{minimumFractionDigits:2})}</strong>
    </div>
  </div>`;
}

function modalLancamento(tipo) {
  showModal(`${tipo==='Entrada'?'📈 Nova Entrada':'📉 Nova Saída'} de Caixa`, `
  <div class="form-grid">
    <div class="form-group full"><label class="form-label">Descrição *</label><input class="form-input" id="lc-desc" placeholder="Ex: Pagamento OS #48"></div>
    <div class="form-group"><label class="form-label">Valor (R$) *</label><input class="form-input" id="lc-valor" type="number" placeholder="0.00"></div>
    <div class="form-group"><label class="form-label">Data</label><input class="form-input" id="lc-data" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
    <div class="form-group"><label class="form-label">Categoria</label><select class="form-select" id="lc-cat"><option>Serviço</option><option>Fornecedor</option><option>RH</option><option>Imóvel</option><option>Manutenção</option><option>Impostos</option><option>Outro</option></select></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:`✅ Salvar ${tipo}`, class:'btn-primary', action:`saveLancamento('${tipo}')`}]);
}

function saveLancamento(tipo) {
  const desc = document.getElementById('lc-desc').value;
  const valor = parseFloat(document.getElementById('lc-valor').value);
  if(!desc || !valor) { alert('Preencha descrição e valor!'); return; }
  DB.caixa.unshift({id:DB.caixa.length+1, desc, tipo, valor, data:new Date().toLocaleDateString('pt-BR'), cat:document.getElementById('lc-cat').value});
  saveToLocalStorage();
  closeModal(); navigate('financeiro'); showToast(`✅ ${tipo} de R$${valor.toFixed(2)} registrada!`);
}

// ========================== CONTAS ==========================
function renderContas(c) {
  const apagar = DB.contas.filter(x=>x.tipo==='Pagar'&&x.status==='Pendente').reduce((a,b)=>a+b.valor,0);
  const areceber = DB.contas.filter(x=>x.tipo==='Receber'&&x.status==='Pendente').reduce((a,b)=>a+b.valor,0);
  c.innerHTML = `
  <div class="cards-grid">
    <div class="stat-card"><div class="stat-icon">📤</div><div class="stat-card-label">A Pagar (Pendente)</div><div class="stat-card-value" style="color:var(--red)">R$${apagar.toLocaleString('pt-BR',{minimumFractionDigits:2})}</div></div>
    <div class="stat-card"><div class="stat-icon">📥</div><div class="stat-card-label">A Receber (Pendente)</div><div class="stat-card-value" style="color:var(--green)">R$${areceber.toLocaleString('pt-BR',{minimumFractionDigits:2})}</div></div>
    <div class="stat-card"><div class="stat-icon">⚖️</div><div class="stat-card-label">Saldo Previsto</div><div class="stat-card-value" style="color:${areceber-apagar>=0?'var(--green)':'var(--red)'}">R$${(areceber-apagar).toLocaleString('pt-BR',{minimumFractionDigits:2})}</div></div>
  </div>
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalNovaConta()">➕ Nova Conta / Boleto</button>
    <button class="help-btn" style="width:28px;height:28px;font-size:13px;" onclick="showHelp(this,'Cadastre contas a pagar (fornecedores, aluguel, energia) e a receber (clientes). O sistema avisa quando vencer.')">?</button>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">📅 Contas & Boletos</span></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Descrição</th><th>Tipo</th><th>Categoria</th><th>Valor</th><th>Vencimento</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${DB.contas.map(ct=>`<tr>
            <td><strong>${ct.desc}</strong></td>
            <td>${badgeTipo(ct.tipo)}</td>
            <td><span class="badge badge-gray">${ct.cat}</span></td>
            <td style="font-family:'JetBrains Mono',monospace;font-weight:700;color:${ct.tipo==='Pagar'?'var(--red)':'var(--green)'};">${ct.tipo==='Pagar'?'-':'+'}R$${ct.valor.toFixed(2)}</td>
            <td style="font-size:12px;">${ct.venc}</td>
            <td>${ct.status==='Pago'?'<span class="badge badge-green">✅ Pago</span>':'<span class="badge badge-orange">⏳ Pendente</span>'}</td>
            <td>${ct.status==='Pendente'?`<button class="btn btn-success btn-sm" onclick="pagarConta(${ct.id})">✅ Baixar</button>`:'<span style="color:var(--text3);font-size:12px;">—</span>'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function modalNovaConta() {
  showModal('Nova Conta / Boleto', `
  <div class="form-grid">
    <div class="form-group full"><label class="form-label">Descrição *</label><input class="form-input" id="ct-desc" placeholder="Ex: Aluguel Galpão, Nota Fiscal Fornecedor..."></div>
    <div class="form-group"><label class="form-label">Tipo <button class="help-btn" onclick="showHelp(this,'Pagar: dinheiro que sai. Receber: dinheiro que entra.')">?</button></label><select class="form-select" id="ct-tipo"><option>Pagar</option><option>Receber</option></select></div>
    <div class="form-group"><label class="form-label">Categoria</label><select class="form-select" id="ct-cat"><option>Fornecedor</option><option>Cliente</option><option>Imóvel</option><option>Serviço</option><option>Impostos</option><option>RH</option><option>Outro</option></select></div>
    <div class="form-group"><label class="form-label">Valor (R$) *</label><input class="form-input" id="ct-valor" type="number" placeholder="0.00"></div>
    <div class="form-group"><label class="form-label">Data de Vencimento * <button class="help-btn" onclick="showHelp(this,'O sistema vai te avisar automaticamente quando essa data estiver chegando!')">?</button></label><input class="form-input" id="ct-venc" type="date"></div>
    <div class="form-group"><label class="form-label">Nº do Boleto / NF</label><input class="form-input" id="ct-num" placeholder="Opcional"></div>
    <div class="form-group full"><label class="form-label">Observações</label><textarea class="form-textarea" id="ct-obs" placeholder="Informações adicionais..."></textarea></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:'✅ Salvar Conta', class:'btn-primary', action:'saveConta()'}]);
}

function saveConta() {
  const desc = document.getElementById('ct-desc').value;
  const valor = parseFloat(document.getElementById('ct-valor').value);
  const venc = document.getElementById('ct-venc').value;
  if(!desc || !valor || !venc) { alert('Preencha todos os campos obrigatórios!'); return; }
  const d = new Date(venc);
  DB.contas.push({id:DB.contas.length+1, desc, tipo:document.getElementById('ct-tipo').value, valor, venc:d.toLocaleDateString('pt-BR'), status:'Pendente', cat:document.getElementById('ct-cat').value});
  saveToLocalStorage();
  closeModal(); navigate('contas'); showToast('✅ Conta cadastrada! O sistema vai te avisar quando vencer.');
}

function pagarConta(id) {
  const ct = DB.contas.find(x=>x.id===id);
  if(ct) {
    ct.status = 'Pago';
    DB.caixa.unshift({id:DB.caixa.length+1, desc:`Baixa: ${ct.desc}`, tipo:ct.tipo==='Pagar'?'Saída':'Entrada', valor:ct.valor, data:new Date().toLocaleDateString('pt-BR'), cat:ct.cat});
    saveToLocalStorage();
    navigate('contas');
    showToast(`✅ Conta "${ct.desc}" baixada! Lançamento automático no caixa.`);
  }
}

// ========================== PONTO ==========================
function renderPonto(c) {
  const agora = new Date();
  const hora = agora.toLocaleTimeString('pt-BR');
  c.innerHTML = `
  <div class="alert alert-info"><div class="alert-icon">⏰</div><div class="alert-text"><strong>Hora atual: ${hora}</strong>Clique em "Registrar Ponto" para marcar a entrada, almoço ou saída do funcionário.</div></div>
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalRegistrarPonto()">⏰ Registrar Ponto</button>
    <button class="help-btn" style="width:28px;height:28px;font-size:13px;" onclick="showHelp(this,'O ponto eletrônico registra os horários de cada funcionário. O sistema calcula horas extras e descontos automaticamente.')">?</button>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">📋 Ponto de Hoje — ${agora.toLocaleDateString('pt-BR')}</span></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Funcionário</th><th>Entrada</th><th>Saída Almoço</th><th>Volta Almoço</th><th>Saída</th><th>Total Horas</th><th>Situação</th></tr></thead>
        <tbody>
          ${DB.ponto.hoje.map(p=>{
            const calcHoras = (p.entrada && p.saida) ? '8h 02min' : p.entrada ? 'Em andamento' : '—';
            return `<tr>
              <td><strong>${p.func}</strong></td>
              <td style="font-family:'JetBrains Mono',monospace;color:var(--green);">${p.entrada||'—'}</td>
              <td style="font-family:'JetBrains Mono',monospace;color:var(--orange);">${p.almoco_saida||'—'}</td>
              <td style="font-family:'JetBrains Mono',monospace;color:var(--blue);">${p.almoco_volta||'—'}</td>
              <td style="font-family:'JetBrains Mono',monospace;color:var(--red);">${p.saida||'—'}</td>
              <td style="font-family:'JetBrains Mono',monospace;font-weight:700;">${calcHoras}</td>
              <td>${p.status==='Completo'?'<span class="badge badge-green">✅ Completo</span>':'<span class="badge badge-orange">🔄 Em andamento</span>'}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">📊 Resumo da Semana</span></div>
    <div class="section-body">
      <div class="point-grid">
        ${DB.funcionarios.map(f=>`
        <div class="point-card">
          <div style="font-size:11px;font-weight:700;margin-bottom:8px;color:var(--text2);">${f.nome.split(' ')[0]}</div>
          <div class="point-time">42h</div>
          <div class="point-label">Semana atual</div>
          <div style="margin-top:8px;">${Math.random()>.5?'<span class="badge badge-green">Normal</span>':'<span class="badge badge-orange">+2h Extra</span>'}</div>
        </div>`).join('')}
      </div>
    </div>
  </div>`;
}

function modalRegistrarPonto() {
  const agora = new Date().toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'});
  showModal('⏰ Registrar Ponto', `
  <div class="alert alert-info"><div class="alert-icon">🕐</div><div class="alert-text">Hora atual: <strong>${agora}</strong></div></div>
  <div class="form-grid">
    <div class="form-group"><label class="form-label">Funcionário *</label><select class="form-select" id="pt-func">${DB.funcionarios.map(f=>`<option>${f.nome}</option>`).join('')}</select></div>
    <div class="form-group"><label class="form-label">Tipo de Registro <button class="help-btn" onclick="showHelp(this,'Entrada: chegada. Saída Almoço: foi almoçar. Volta Almoço: voltou. Saída: foi embora.')">?</button></label>
      <select class="form-select" id="pt-tipo">
        <option>Entrada</option><option>Saída para Almoço</option><option>Volta do Almoço</option><option>Saída</option>
      </select>
    </div>
    <div class="form-group"><label class="form-label">Hora (automática)</label><input class="form-input" id="pt-hora" value="${agora}" readonly style="color:var(--accent);font-family:'JetBrains Mono',monospace;"></div>
    <div class="form-group"><label class="form-label">Data</label><input class="form-input" id="pt-data" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:'✅ Registrar Ponto', class:'btn-primary', action:'savePonto()'}]);
}

function savePonto() {
  const func = document.getElementById('pt-func').value;
  const tipo = document.getElementById('pt-tipo').value;
  const hora = document.getElementById('pt-hora').value;
  const p = DB.ponto.hoje.find(x=>x.func===func);
  if(p) {
    if(tipo==='Entrada') p.entrada = hora;
    else if(tipo==='Saída para Almoço') p.almoco_saida = hora;
    else if(tipo==='Volta do Almoço') p.almoco_volta = hora;
    else if(tipo==='Saída') { p.saida = hora; p.status='Completo'; }
  }
  saveToLocalStorage();
  closeModal(); navigate('ponto');
  showToast(`✅ Ponto registrado: ${func} — ${tipo} às ${hora}`);
}

// ========================== SALÁRIOS ==========================
function renderSalarios(c) {
  const totalFolha = DB.funcionarios.reduce((a,b)=>a+b.salario,0);
  c.innerHTML = `
  <div class="cards-grid">
    <div class="stat-card"><div class="stat-icon">💳</div><div class="stat-card-label">Total da Folha</div><div class="stat-card-value">R$${totalFolha.toLocaleString('pt-BR',{minimumFractionDigits:2})}</div></div>
    <div class="stat-card"><div class="stat-icon">👥</div><div class="stat-card-label">Funcionários Ativos</div><div class="stat-card-value">${DB.funcionarios.filter(x=>x.status==='Ativo').length}</div></div>
    <div class="stat-card"><div class="stat-icon">📅</div><div class="stat-card-label">Competência</div><div class="stat-card-value" style="font-size:18px;">Mar/2025</div></div>
  </div>
  <div class="section">
    <div class="section-header">
      <span class="section-title">💳 Folha de Salários — Março 2025</span>
      <button class="btn btn-primary" onclick="showToast('📄 Gerando holerites em PDF...')">🖨️ Gerar Holerites</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Funcionário</th><th>Cargo</th><th>Salário Base</th><th>H. Extras</th><th>Descontos</th><th>INSS (7.5%)</th><th>Líquido</th><th>Status</th></tr></thead>
        <tbody>
          ${DB.funcionarios.map(f=>{
            const extra = Math.random()>0.5 ? Math.round(Math.random()*200) : 0;
            const desc = Math.round(Math.random()*100);
            const inss = Math.round(f.salario * 0.075);
            const liquido = f.salario + extra - desc - inss;
            return `<tr>
              <td><strong>${f.nome}</strong></td>
              <td><span class="badge badge-purple">${f.cargo}</span></td>
              <td style="font-family:'JetBrains Mono',monospace;">R$${f.salario.toFixed(2)}</td>
              <td style="font-family:'JetBrains Mono',monospace;color:var(--green);">+R$${extra.toFixed(2)}</td>
              <td style="font-family:'JetBrains Mono',monospace;color:var(--red);">-R$${desc.toFixed(2)}</td>
              <td style="font-family:'JetBrains Mono',monospace;color:var(--orange);">-R$${inss.toFixed(2)}</td>
              <td style="font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--accent);">R$${liquido.toFixed(2)}</td>
              <td><span class="badge badge-orange">⏳ Pendente</span></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <div class="summary-row">
      <span>Total a pagar:</span>
      <strong style="color:var(--red);">R$${totalFolha.toLocaleString('pt-BR',{minimumFractionDigits:2})}</strong>
    </div>
  </div>
  <div style="margin-top:16px;">
    <button class="btn btn-success" onclick="showToast('💳 Pagamentos processados com sucesso!')">✅ Confirmar Pagamento da Folha</button>
  </div>`;
}

// ========================== NOTAS ==========================
function renderNotas(c) {
  c.innerHTML = `
  <div class="quick-actions">
    <button class="btn btn-primary" onclick="modalNovaNota()">➕ Emitir Nota Fiscal</button>
    <button class="help-btn" style="width:28px;height:28px;font-size:13px;" onclick="showHelp(this,'Emita notas fiscais para os seus serviços. Guarde o histórico de todas as notas emitidas.')">?</button>
  </div>
  <div class="section">
    <div class="section-header"><span class="section-title">🧾 Notas Fiscais Emitidas</span></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Nº NF</th><th>Cliente</th><th>OS Referência</th><th>Serviço</th><th>Valor</th><th>Data Emissão</th><th>Status</th><th>Ações</th></tr></thead>
        <tbody>
          ${DB.ordens.filter(x=>x.status==='Entregue'||x.status==='Concluído').map((o,i)=>`<tr>
            <td style="font-family:'JetBrains Mono',monospace;font-weight:700;color:var(--accent);">NF-${1000+i}</td>
            <td>${o.cliente}</td>
            <td>OS #${o.id}</td>
            <td style="font-size:12px;">${o.servico}</td>
            <td style="font-family:'JetBrains Mono',monospace;color:var(--green);">R$${o.valor.toFixed(2)}</td>
            <td style="font-size:12px;">${o.data}</td>
            <td><span class="badge badge-green">✅ Emitida</span></td>
            <td><button class="btn btn-secondary btn-sm" onclick="showToast('🖨️ Baixando NF-${1000+i} em PDF...')">📥 Baixar</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function modalNovaNota() {
  showModal('🧾 Emitir Nota Fiscal', `
  <div class="form-grid">
    <div class="form-group"><label class="form-label">OS de Referência</label><select class="form-select" id="nf-os">${DB.ordens.map(o=>`<option value="${o.id}">OS #${o.id} — ${o.cliente}</option>`).join('')}</select></div>
    <div class="form-group"><label class="form-label">Tipo de NF</label><select class="form-select" id="nf-tipo"><option>NFS-e (Serviço)</option><option>NF-e (Produto)</option></select></div>
    <div class="form-group"><label class="form-label">Data de Emissão</label><input class="form-input" id="nf-data" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
    <div class="form-group full"><label class="form-label">Descrição Adicional</label><textarea class="form-textarea" id="nf-desc" placeholder="Observações que devem constar na nota..."></textarea></div>
  </div>`,
  [{label:'Cancelar', class:'btn-secondary', action:'closeModal()'},{label:'🧾 Gerar Prévia', class:'btn-primary', action:`previaNota()`}]);
}

function previaNota() {
  const osId = parseInt(document.getElementById('nf-os').value);
  const os = DB.ordens.find(x => x.id === osId);
  const totalItens = (os.itens || []).reduce((acc, it) => acc + (it.preco * it.qtd), 0);
  const totalGeral = os.valor + totalItens;

  showModal('📄 Prévia da Nota Fiscal', `
  <div style="background: #fff; color: #000; padding: 30px; border-radius: 4px; font-family: 'JetBrains Mono', monospace; font-size: 12px; line-height: 1.5;">
    <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px;">
      <div style="font-size: 16px; font-weight: 800;">AUTO GESTÃO AUTOMOTIVA LTDA</div>
      <div>CNPJ: 00.000.000/0001-00</div>
      <div>Rua da Oficina, 123 - Barretos/SP</div>
    </div>
    <div style="display: flex; justify-content: space-between; margin-bottom: 20px;">
      <div>
        <strong>CLIENTE:</strong> ${os.cliente}<br>
        <strong>VEÍCULO:</strong> ${os.veiculo}
      </div>
      <div style="text-align: right;">
        <strong>NOTA Nº:</strong> ${Math.floor(Math.random() * 9000) + 1000}<br>
        <strong>DATA:</strong> ${new Date().toLocaleDateString('pt-BR')}
      </div>
    </div>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; color: #000;">
      <thead>
        <tr style="border-bottom: 1px solid #000;">
          <th style="text-align: left;">DESCRIÇÃO</th>
          <th style="text-align: right;">QTD</th>
          <th style="text-align: right;">UNIT</th>
          <th style="text-align: right;">TOTAL</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Mão de Obra: ${os.servico}</td>
          <td style="text-align: right;">1</td>
          <td style="text-align: right;">${os.valor.toFixed(2)}</td>
          <td style="text-align: right;">${os.valor.toFixed(2)}</td>
        </tr>
        ${(os.itens || []).map(it => `
        <tr>
          <td>PEÇA: ${it.nome}</td>
          <td style="text-align: right;">${it.qtd}</td>
          <td style="text-align: right;">${it.preco.toFixed(2)}</td>
          <td style="text-align: right;">${(it.preco * it.qtd).toFixed(2)}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    <div style="text-align: right; font-size: 14px; border-top: 2px solid #000; padding-top: 10px;">
      <strong>VALOR TOTAL DA NOTA: R$ ${totalGeral.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</strong>
    </div>
  </div>`,
  [{label:'Fechar', class:'btn-secondary', action:'closeModal()'}, {label:'🖨️ Emitir e Baixar', class:'btn-primary', action:`showToast('✅ Nota Fiscal emitida e salva no sistema!'); closeModal();`}]);
}

// ========================== HELPERS ==========================
function exportToCSV(type) {
  const data = DB[type];
  if (!data || data.length === 0) {
    showToast('❌ Nenhum dado para exportar');
    return;
  }

  const headers = Object.keys(data[0]);
  const csvContent = [
    headers.join(','),
    ...data.map(row => headers.map(header => {
      const cell = row[header] === null ? '' : row[header];
      return `"${String(cell).replace(/"/g, '""')}"`;
    }).join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${type}_export_${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast(`✅ Relatório de ${type} exportado!`);
}

function badgeStatus(s) {
  const map = {'Em Andamento':'badge-blue','Aguardando Peça':'badge-orange','Concluído':'badge-green','Entregue':'badge-gray'};
  const icons = {'Em Andamento':'🔄','Aguardando Peça':'⏳','Concluído':'✅','Entregue':'🚗'};
  return `<span class="badge ${map[s]||'badge-gray'}">${icons[s]||''} ${s}</span>`;
}

function badgeTipo(t) {
  return t==='Pagar'?'<span class="badge badge-red">📤 Pagar</span>':'<span class="badge badge-green">📥 Receber</span>';
}

function filterTable(tableId, inputId) {
  const val = document.getElementById(inputId).value.toLowerCase().trim();
  const rows = document.querySelectorAll(`#${tableId} tbody tr`);
  
  if (val === '') {
    rows.forEach(row => row.style.display = '');
    return;
  }

  const searchTerms = val.split(' ');
  
  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    const matchesAll = searchTerms.every(term => text.includes(term));
    row.style.display = matchesAll ? '' : 'none';
    
    if (matchesAll) {
      row.style.animation = 'none';
      row.offsetHeight; // trigger reflow
      row.style.animation = 'fadeIn 0.2s ease-out';
    }
  });
}

// ========================== MODAL ==========================
function showModal(title, body, btns=[], cls='') {
  const mc = document.getElementById('modal-container');
  const btnHtml = btns.map(b=>`<button class="btn ${b.class}" onclick="${b.action}">${b.label}</button>`).join('');
  mc.innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this)closeModal()">
    <div class="modal ${cls}">
      <div class="modal-header">
        <span class="modal-title">${title}</span>
        <button class="modal-close" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">${body}</div>
      ${btns.length?`<div class="modal-footer">${btnHtml}</div>`:''}
    </div>
  </div>`;
}

function closeModal() {
  document.getElementById('modal-container').innerHTML = '';
}

// ========================== TOOLTIP ==========================
function showHelp(btn, text) {
  const tip = document.getElementById('tooltip');
  const rect = btn.getBoundingClientRect();
  tip.textContent = text;
  tip.classList.remove('hidden');
  tip.style.left = Math.min(rect.left, window.innerWidth - 280) + 'px';
  tip.style.top = (rect.bottom + 8) + 'px';
  const hide = () => { tip.classList.add('hidden'); document.removeEventListener('click', hide); };
  setTimeout(() => document.addEventListener('click', hide), 100);
}

// ========================== TOAST ==========================
function showToast(msg) {
  const t = document.createElement('div');
  t.style.cssText = 'position:fixed;bottom:24px;right:24px;background:#1e2436;border:1px solid var(--accent);border-radius:10px;padding:12px 18px;font-size:13px;color:var(--text);z-index:9999;box-shadow:0 4px 24px rgba(0,0,0,.4);animation:fadeIn .2s;max-width:340px;';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// ========================== NOTIFICATIONS ==========================
function renderNotifications() {
  const list = document.getElementById('notif-list');
  const badge = document.getElementById('notif-count');
  if (!list) return;

  const notifs = [];

  // 1. Contas vencendo em breve (3 dias)
  const hoje = new Date();
  DB.contas.filter(c => c.status === 'Pendente').forEach(c => {
    const venc = new Date(c.venc.split('/').reverse().join('-'));
    const diff = Math.ceil((venc - hoje) / (1000 * 60 * 60 * 24));
    if (diff <= 3) {
      notifs.push({
        icon: c.tipo === 'Pagar' ? '⚠️' : '💰',
        title: c.tipo === 'Pagar' ? 'Boleto vencendo' : 'Conta a receber',
        text: `<strong>${c.desc}</strong>: R$${c.valor.toFixed(2)} vence em ${diff <= 0 ? 'HOJE' : diff + ' dias'}`,
        time: 'Agora',
        color: diff <= 0 ? '' : 'warn'
      });
    }
  });

  // 2. Estoque crítico
  DB.itens.filter(i => i.estoque <= i.minimo).forEach(i => {
    notifs.push({
      icon: '📦',
      title: 'Estoque crítico',
      text: `<strong>${i.nome}</strong> abaixo do mínimo (${i.estoque} unid.)`,
      time: 'Agora',
      color: ''
    });
  });

  // 3. OS Aguardando Peça
  DB.ordens.filter(o => o.status === 'Aguardando Peça').forEach(o => {
    notifs.push({
      icon: '🔧',
      title: 'OS Aguardando',
      text: `<strong>OS #${o.id}</strong> — ${o.veiculo} de ${o.cliente}`,
      time: 'Hoje',
      color: 'warn'
    });
  });

  badge.textContent = notifs.length;
  badge.style.display = notifs.length ? 'flex' : 'none';

  list.innerHTML = notifs.length ? notifs.map(n => `
    <div class="notif-item">
      <div class="notif-dot ${n.color}"></div>
      <div>
        <div class="notif-text">${n.icon} <strong>${n.title}</strong> — ${n.text}</div>
        <div class="notif-time">${n.time}</div>
      </div>
    </div>`).join('') : '<div class="empty-state"><p>Nenhuma notificação nova.</p></div>';
}

function toggleNotifPanel() {
  renderNotifications();
  const p = document.getElementById('notifPanel');
  p.classList.toggle('open');
}

// ========================== CLOCK ==========================
function updateClock() {
  const clockEl = document.getElementById('clock');
  if(clockEl) clockEl.textContent = new Date().toLocaleTimeString('pt-BR');
}
setInterval(updateClock, 1000);
updateClock();

// ========================== INIT ==========================
document.addEventListener('DOMContentLoaded', () => {
  // Se quiser limpar tudo permanentemente do seu navegador, 
  // você pode descomentar a linha abaixo uma vez:
  // localStorage.clear(); 
  
  loadFromLocalStorage();
  renderNotifications();
  navigate('dashboard');

  // Remover tela de carregamento após um pequeno delay para suavidade
  setTimeout(() => {
    const loader = document.getElementById('loader');
    if (loader) loader.classList.add('hidden');
  }, 800);
});
