// =========================================================
// MESA — o "cérebro" do app.
// Cada bloco abaixo cuida de uma parte. Leia de cima para baixo.
// =========================================================

// Atalhos para achar elementos do HTML.
// $("#relogio") devolve o elemento com id="relogio".
const $ = (seletor) => document.querySelector(seletor);
const $$ = (seletor) => document.querySelectorAll(seletor);

// Coloca um zero na frente: 7 → "07"
const doisDigitos = (n) => String(n).padStart(2, "0");

// Mostra uma mensagem rápida no rodapé da tela.
let avisoTimeout;
function avisar(texto) {
  const el = $("#aviso");
  el.textContent = texto;
  el.classList.add("visivel");
  clearTimeout(avisoTimeout);
  avisoTimeout = setTimeout(() => el.classList.remove("visivel"), 2200);
}

// Salvar e ler dados no próprio celular (continuam lá se você recarregar a página).
const guardar = (chave, valor) => localStorage.setItem(chave, JSON.stringify(valor));
const ler = (chave, padrao) => {
  try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; }
};


// =========================================================
// 1. ABAS
// =========================================================
let abaAtual = "inicio";

$$(".aba").forEach((botao) => {
  botao.addEventListener("click", () => {
    abaAtual = botao.dataset.aba;
    $$(".aba").forEach((b) => b.classList.toggle("ativa", b === botao));
    $$(".tela").forEach((t) => t.classList.toggle("ativa", t.id === "aba-" + abaAtual));
    atualizarLogin();
  });
});


// =========================================================
// 2. ANÉIS DE 24 SEGMENTOS (igual ao kindle-claude)
// =========================================================
// fracao vai de 0 a 1. valor e nome aparecem no meio do anel.
function desenharAnel(el, fracao, valor, nome) {
  const cheios = Math.round(Math.max(0, Math.min(1, fracao)) * 24);
  let svg = '<svg viewBox="0 0 200 200">';
  for (let i = 0; i < 24; i++) {
    const cor = i < cheios ? "#000" : "#D0D0D0";
    // um retângulo no topo, girado 15° de cada vez (24 × 15° = 360°)
    svg += `<rect x="92" y="4" width="16" height="26" fill="${cor}" transform="rotate(${i * 15} 100 100)"/>`;
  }
  svg += "</svg>";
  el.innerHTML = svg +
    `<div class="anel-centro"><div class="anel-valor">${valor}</div><div class="anel-nome">${nome}</div></div>`;
}


// =========================================================
// 3. SOM (bipe do alarme) E TELA SEMPRE ACESA
// =========================================================
let audio = null;      // o "motor" de som do navegador
let bipeLoop = null;
let travaTela = null;  // mantém a tela acesa

function bipe() {
  if (!audio) return;
  // três bipes curtos
  for (let i = 0; i < 3; i++) {
    const osc = audio.createOscillator();
    const vol = audio.createGain();
    osc.type = "square";
    osc.frequency.value = 880;
    const t = audio.currentTime + i * 0.18;
    vol.gain.setValueAtTime(0.25, t);
    vol.gain.setValueAtTime(0, t + 0.1);
    osc.connect(vol).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }
}

async function manterTelaAcesa() {
  try {
    if ("wakeLock" in navigator) travaTela = await navigator.wakeLock.request("screen");
  } catch { /* alguns navegadores não deixam: tudo bem */ }
}
// Quando você volta para o app, o iPhone solta a trava: pedimos de novo.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") manterTelaAcesa();
});

// O iPhone só libera som e tela acesa depois de um toque seu.
$("#inicio-toque").addEventListener("click", () => {
  audio = new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  manterTelaAcesa();
  $("#inicio-toque").classList.add("escondido");
});


// =========================================================
// 4. TOCANDO (alarme ou timer chegou na hora)
// =========================================================
let tocando = null; // { nome } enquanto estiver tocando

function comecarATocar(nome) {
  tocando = { nome };
  $("#tocando-nome").textContent = nome;
  $("#tocando").classList.remove("escondido");
  bipe();
  clearInterval(bipeLoop);
  bipeLoop = setInterval(bipe, 1000);
}

function pararDeTocar() {
  tocando = null;
  clearInterval(bipeLoop);
  $("#tocando").classList.add("escondido");
}

$("#btn-parar").addEventListener("click", pararDeTocar);
$("#btn-soneca").addEventListener("click", () => {
  soneca = { em: Date.now() + 5 * 60 * 1000, nome: tocando?.nome || "Soneca" };
  guardar("soneca", soneca);
  pararDeTocar();
  avisar("Soneca: toca de novo em 5 min");
});


// =========================================================
// 5. TIMER
// =========================================================
// total: duração em segundos
// fimEm: momento (em ms) em que acaba, quando está rodando
// restante: segundos que faltam, quando está pausado
let timer = ler("timer", { total: 0, restante: 0, fimEm: null });

function segundosRestantes() {
  if (timer.fimEm) return Math.max(0, Math.ceil((timer.fimEm - Date.now()) / 1000));
  return timer.restante;
}

function formatarTempo(seg) {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  return h > 0 ? `${h}:${doisDigitos(m)}:${doisDigitos(s)}` : `${doisDigitos(m)}:${doisDigitos(s)}`;
}

function definirTimer(segundos) {
  segundos = Math.max(0, segundos);
  const rodando = !!timer.fimEm;
  timer = { total: segundos, restante: segundos, fimEm: rodando ? Date.now() + segundos * 1000 : null };
  guardar("timer", timer);
  atualizarTela();
}

$$("[data-min]").forEach((b) =>
  b.addEventListener("click", () => definirTimer(Number(b.dataset.min) * 60)));

$$("[data-mais]").forEach((b) =>
  b.addEventListener("click", () => {
    const novo = Math.max(0, segundosRestantes() + Number(b.dataset.mais));
    const rodando = !!timer.fimEm;
    timer.total = Math.max(timer.total, novo);
    timer.restante = novo;
    timer.fimEm = rodando ? Date.now() + novo * 1000 : null;
    guardar("timer", timer);
    atualizarTela();
  }));

$("#timer-play").addEventListener("click", () => {
  if (timer.fimEm) {                     // rodando → pausar
    timer.restante = segundosRestantes();
    timer.fimEm = null;
  } else if (timer.restante > 0) {       // pausado → continuar
    timer.fimEm = Date.now() + timer.restante * 1000;
    animacaoCozinha = sortear(["sopa", "cebola", "frigideira", "tempero"]);
  }
  guardar("timer", timer);
  atualizarTela();
});

$("#timer-zerar").addEventListener("click", () => {
  timer = { total: 0, restante: 0, fimEm: null };
  guardar("timer", timer);
  atualizarTela();
});

function verificarTimer() {
  if (timer.fimEm && Date.now() >= timer.fimEm) {
    timer = { total: timer.total, restante: 0, fimEm: null };
    guardar("timer", timer);
    animacaoPronto = Date.now();
    comecarATocar("Timer");
  }
}


// =========================================================
// 6. ALARMES
// =========================================================
// Cada alarme: { id, hora: "07:00", nome: "Acordar", ativo: true }
let alarmes = ler("alarmes", []);
let soneca = ler("soneca", null);
let ultimoDisparo = ler("ultimoDisparo", ""); // evita tocar 2x no mesmo minuto

function desenharAlarmes() {
  const lista = $("#lista-alarmes");
  lista.innerHTML = "";
  if (alarmes.length === 0) {
    lista.innerHTML = '<li class="vazio">Nenhum alarme. Escolha um horário acima.</li>';
    return;
  }
  // ordena por horário
  [...alarmes].sort((a, b) => a.hora.localeCompare(b.hora)).forEach((a) => {
    const li = document.createElement("li");
    li.className = "alarme" + (a.ativo ? "" : " desligado");
    li.innerHTML = `
      <span class="alarme-hora">${a.hora}</span>
      <span class="alarme-nome"></span>
      <button class="btn" data-acao="alternar">${a.ativo ? "Ligado" : "Desligado"}</button>
      <button class="btn" data-acao="apagar">✕</button>`;
    li.querySelector(".alarme-nome").textContent = a.nome || "Alarme"; // textContent: seguro contra código
    li.querySelector('[data-acao="alternar"]').onclick = () => { a.ativo = !a.ativo; salvarAlarmes(); };
    li.querySelector('[data-acao="apagar"]').onclick = () => {
      alarmes = alarmes.filter((x) => x.id !== a.id);
      salvarAlarmes();
    };
    lista.appendChild(li);
  });
}

function salvarAlarmes() {
  guardar("alarmes", alarmes);
  desenharAlarmes();
  atualizarTela();
}

$("#form-alarme").addEventListener("submit", (e) => {
  e.preventDefault(); // impede a página de recarregar
  alarmes.push({
    id: Date.now(),
    hora: $("#alarme-hora").value,
    nome: $("#alarme-nome").value.trim(),
    ativo: true,
  });
  $("#alarme-nome").value = "";
  salvarAlarmes();
  avisar("Alarme criado");
});

function verificarAlarmes(agora) {
  const hhmm = `${doisDigitos(agora.getHours())}:${doisDigitos(agora.getMinutes())}`;
  const chave = agora.toDateString() + " " + hhmm;
  for (const a of alarmes) {
    if (a.ativo && a.hora === hhmm && ultimoDisparo !== chave) {
      ultimoDisparo = chave;
      guardar("ultimoDisparo", chave);
      comecarATocar(a.nome || "Alarme");
    }
  }
  if (soneca && Date.now() >= soneca.em) {
    const nome = soneca.nome;
    soneca = null;
    guardar("soneca", null);
    comecarATocar(nome);
  }
}

// Acha o próximo alarme ativo (hoje ou amanhã).
function proximoAlarme(agora) {
  const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
  let melhor = null;
  for (const a of alarmes) {
    if (!a.ativo) continue;
    const [h, m] = a.hora.split(":").map(Number);
    let faltam = h * 60 + m - minutosAgora;
    if (faltam <= 0) faltam += 24 * 60;
    if (!melhor || faltam < melhor.faltam) melhor = { ...a, faltam };
  }
  return melhor;
}


// =========================================================
// 7. MASCOTE (Claudinho chef do kindle-claude)
// =========================================================
const tela = $("#mascote").getContext("2d");
let quadro = 1;                    // cada animação tem 2 quadros
let animacaoCozinha = "sopa";
let animacaoPronto = 0;            // momento em que o timer terminou
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

function desenharMascote(nome) {
  const grade = window.SPRITES?.[`${nome}_${quadro}`];
  tela.fillStyle = "#000";
  tela.fillRect(0, 0, 216, 144);
  if (!grade) return;
  grade.forEach((linha, y) => {
    [...linha].forEach((celula, x) => {
      if (celula === ".") return;
      tela.fillStyle = celula === "+" ? "#888" : "#FFF";
      tela.fillRect(x * 6, y * 6, 6, 6); // cada célula vira um quadrado de 6×6
    });
  });
}


// =========================================================
// 8. ATUALIZAR A TELA (roda 1 vez por segundo)
// =========================================================
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function atualizarTela() {
  const agora = new Date();

  // Relógio e data
  $("#relogio").textContent = `${doisDigitos(agora.getHours())}:${doisDigitos(agora.getMinutes())}`;
  $("#data").textContent = `${DIAS[agora.getDay()]} ${doisDigitos(agora.getDate())}/${doisDigitos(agora.getMonth() + 1)}`;

  // Anel do dia: quanto do dia já passou
  const minutosDoDia = agora.getHours() * 60 + agora.getMinutes();
  const fracDia = minutosDoDia / 1440;
  desenharAnel($("#anel-dia"), fracDia, Math.round(fracDia * 100) + "%", "DIA");
  const faltamMin = 1440 - minutosDoDia;
  $("#legenda-dia").textContent = `faltam ${Math.floor(faltamMin / 60)}h${doisDigitos(faltamMin % 60)}`;

  // Timer (anel grande na aba Timer e anel pequeno no Início)
  const seg = segundosRestantes();
  const fracTimer = timer.total ? seg / timer.total : 0;
  const nomeTimer = timer.fimEm ? "RODANDO" : seg > 0 ? "PAUSADO" : "TIMER";
  desenharAnel($("#anel-timer"), fracTimer, formatarTempo(seg), nomeTimer);
  desenharAnel($("#anel-timer-mini"), fracTimer, formatarTempo(seg), nomeTimer);
  $("#legenda-timer").textContent = timer.fimEm
    ? "acaba às " + new Date(timer.fimEm).toTimeString().slice(0, 5)
    : seg > 0 ? "pausado" : "sem timer";
  $("#timer-play").textContent = timer.fimEm ? "Pausar" : seg > 0 && seg < timer.total ? "Continuar" : "Iniciar";

  // Próximo alarme
  const prox = proximoAlarme(agora);
  $("#proximo-alarme").textContent = prox ? prox.hora : "--";
  $("#proximo-alarme-info").textContent = prox
    ? `${prox.nome || "Alarme"} · em ${Math.floor(prox.faltam / 60)}h${doisDigitos(prox.faltam % 60)}`
    : "nenhum alarme ativo";

  // Mascote e status
  let animacao, titulo;
  if (tocando) {
    animacao = "esperando"; titulo = "✳ Tocando!";
  } else if (timer.fimEm) {
    animacao = animacaoCozinha; titulo = "✳ Cozinhando…";
  } else if (Date.now() - animacaoPronto < 60000) {
    animacao = "prato"; titulo = "✳ Pronto!";
  } else {
    animacao = "descansando"; titulo = "✳ Descansando";
  }
  $("#status-titulo").textContent = titulo;
  desenharMascote(animacao);
  atualizarStatusPC();
}

// O "relógio" do app: a cada segundo verifica tudo e redesenha.
setInterval(() => {
  quadro = quadro === 1 ? 2 : 1;
  verificarTimer();
  verificarAlarmes(new Date());
  atualizarTela();
}, 1000);


// =========================================================
// 9. CONEXÃO COM O PC (via Supabase Realtime)
// =========================================================
// O celular manda comandos num "canal" particular: pc:<seu id>.
// O programa Python no PC escuta esse canal e executa.
let supabase = null;
let canal = null;
let ultimoSinalPC = 0;       // última vez que o PC disse "estou ligado"
const configurado = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
let logado = false;

function enviar(comando) {
  if (!configurado) {
    console.log("[modo demo] comando:", comando);
    return;
  }
  if (!canal) return;
  canal.send({ type: "broadcast", event: "cmd", payload: comando });
}

function atualizarStatusPC() {
  const el = $("#status-sub");
  if (!configurado) { el.textContent = "modo demo · sem PC"; el.classList.remove("online"); return; }
  if (!logado) { el.textContent = "faça login"; el.classList.remove("online"); return; }
  const online = Date.now() - ultimoSinalPC < 12000;
  el.textContent = online ? "● PC conectado" : "○ PC desconectado";
  el.classList.toggle("online", online);
}

// Mostra o login só nas abas que controlam o PC.
function atualizarLogin() {
  const precisa = configurado && !logado && (abaAtual === "deck" || abaAtual === "mouse");
  $("#login").classList.toggle("escondido", !precisa);
}

async function conectarCanal(usuario) {
  if (canal) await supabase.removeChannel(canal);
  await supabase.realtime.setAuth(); // usa o seu login para entrar no canal particular
  canal = supabase.channel("pc:" + usuario.id, { config: { private: true } });
  canal.on("broadcast", { event: "status" }, () => {
    ultimoSinalPC = Date.now();
    atualizarStatusPC();
  });
  canal.subscribe((estado) => {
    if (estado === "SUBSCRIBED") avisar("Conectado ao canal do PC");
    if (estado === "CHANNEL_ERROR") avisar("Erro no canal: confira o SQL do Supabase");
  });
}

async function iniciarSupabase() {
  if (!configurado) return;
  // Carrega a biblioteca do Supabase direto da internet
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

  supabase.auth.onAuthStateChange((evento, sessao) => {
    const estavaLogado = logado;
    logado = !!sessao;
    atualizarLogin();
    atualizarStatusPC();
    if (sessao && (!estavaLogado || evento === "TOKEN_REFRESHED")) {
      // setTimeout: o Supabase pede para não esperar outras chamadas aqui dentro
      setTimeout(() => conectarCanal(sessao.user), 0);
    }
  });
}

$("#login").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#login-erro").textContent = "entrando…";
  const { error } = await supabase.auth.signInWithPassword({
    email: $("#login-email").value,
    password: $("#login-senha").value,
  });
  $("#login-erro").textContent = error ? "Não deu: " + error.message : "";
});

iniciarSupabase().catch((erro) => {
  console.error(erro);
  avisar("Não consegui carregar o Supabase");
});


// =========================================================
// 10. STREAM DECK
// =========================================================
CONFIG.DECK.forEach((item) => {
  const b = document.createElement("button");
  b.className = "deck-botao";
  b.innerHTML = `<span class="deck-icone"></span><span class="deck-nome"></span>`;
  b.querySelector(".deck-icone").textContent = item.icone;
  b.querySelector(".deck-nome").textContent = item.nome;
  b.addEventListener("click", () => {
    enviar({ tipo: "acao", id: item.id });
    b.classList.add("disparou");
    setTimeout(() => b.classList.remove("disparou"), 150);
    if (!configurado) avisar(`demo: "${item.nome}"`);
  });
  $("#deck").appendChild(b);
});


// =========================================================
// 11. TOUCHPAD
// =========================================================
const touchpad = $("#touchpad");
const mov = { dx: 0, dy: 0, rolar: 0 }; // movimento acumulado, enviado a cada 40 ms
let gesto = null; // { inicio, maxDedos, distancia, ultimo: {x, y} }

// Ponto médio entre os dedos na tela
function centro(toques) {
  let x = 0, y = 0;
  for (const t of toques) { x += t.clientX; y += t.clientY; }
  return { x: x / toques.length, y: y / toques.length };
}

// Aceleração: movimento rápido anda mais, devagar fica preciso
const acelerar = (d) => d * CONFIG.SENSIBILIDADE * (1 + Math.min(Math.abs(d), 30) / 12);

touchpad.addEventListener("touchstart", (e) => {
  e.preventDefault();
  if (!gesto) gesto = { inicio: Date.now(), maxDedos: 0, distancia: 0 };
  gesto.maxDedos = Math.max(gesto.maxDedos, e.touches.length);
  gesto.ultimo = centro(e.touches); // recomeça do ponto atual para não "pular"
}, { passive: false });

touchpad.addEventListener("touchmove", (e) => {
  e.preventDefault();
  if (!gesto) return;
  const c = centro(e.touches);
  const dx = c.x - gesto.ultimo.x;
  const dy = c.y - gesto.ultimo.y;
  gesto.distancia += Math.abs(dx) + Math.abs(dy);
  gesto.ultimo = c;
  if (e.touches.length === 1) {
    mov.dx += acelerar(dx);
    mov.dy += acelerar(dy);
  } else {
    mov.rolar += dy; // 2 dedos: rolar
  }
}, { passive: false });

touchpad.addEventListener("touchend", (e) => {
  e.preventDefault();
  if (!gesto) return;
  if (e.touches.length > 0) { gesto.ultimo = centro(e.touches); return; }
  // Toque rápido sem mexer = clique
  if (gesto.distancia < 10 && Date.now() - gesto.inicio < 250) {
    enviar({ tipo: "clique", botao: gesto.maxDedos >= 2 ? "right" : "left" });
  }
  gesto = null;
}, { passive: false });

// No computador (para testar com o mouse): arrastar = mover, clicar = clique
let arrastando = null;
touchpad.addEventListener("mousedown", (e) => { arrastando = { x: e.clientX, y: e.clientY, d: 0 }; });
window.addEventListener("mousemove", (e) => {
  if (!arrastando) return;
  const dx = e.clientX - arrastando.x, dy = e.clientY - arrastando.y;
  arrastando.d += Math.abs(dx) + Math.abs(dy);
  arrastando.x = e.clientX; arrastando.y = e.clientY;
  mov.dx += acelerar(dx); mov.dy += acelerar(dy);
});
window.addEventListener("mouseup", () => {
  if (arrastando && arrastando.d < 4) enviar({ tipo: "clique", botao: "left" });
  arrastando = null;
});

// A cada 40 ms manda o movimento acumulado (25 mensagens por segundo no máximo)
setInterval(() => {
  const dx = Math.round(mov.dx), dy = Math.round(mov.dy);
  if (dx || dy) {
    enviar({ tipo: "mover", dx, dy });
    mov.dx -= dx; mov.dy -= dy; // guarda o "resto" para a próxima
  }
  const passos = Math.trunc(mov.rolar / 12); // cada 12 px de dedo = 1 "clique" da rodinha
  if (passos) {
    enviar({ tipo: "rolar", dy: passos });
    mov.rolar -= passos * 12;
  }
}, 40);

$$("[data-clique]").forEach((b) =>
  b.addEventListener("click", () => enviar({ tipo: "clique", botao: b.dataset.clique })));


// =========================================================
// 12. TECLADO
// =========================================================
const campo = $("#campo-teclado");
campo.value = "  "; // sempre com texto, para o "apagar" funcionar

$("#btn-teclado").addEventListener("click", () => campo.focus()); // foco = iPhone abre o teclado
campo.addEventListener("focus", () => $("#teclas-extra").classList.add("visivel"));
campo.addEventListener("blur", () => $("#teclas-extra").classList.remove("visivel"));

// beforeinput: avisa o que você digitou ANTES de entrar no campo
campo.addEventListener("beforeinput", (e) => {
  e.preventDefault(); // não deixa o texto ficar no campo: só enviamos para o PC
  if (e.inputType === "insertText" && e.data) enviar({ tipo: "texto", texto: e.data });
  if (e.inputType === "deleteContentBackward") enviar({ tipo: "tecla", tecla: "backspace" });
});

// Teclas que não são texto (Enter, setas…)
const TECLAS_ESPECIAIS = {
  Enter: "enter", Escape: "esc", Tab: "tab",
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
};
campo.addEventListener("keydown", (e) => {
  const tecla = TECLAS_ESPECIAIS[e.key];
  if (tecla) { e.preventDefault(); enviar({ tipo: "tecla", tecla }); }
});

// Barra de teclas extras. pointerdown + preventDefault = o teclado não fecha.
$$("#teclas-extra button").forEach((b) => {
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (b.dataset.tecla) enviar({ tipo: "tecla", tecla: b.dataset.tecla });
    if (b.dataset.atalho) enviar({ tipo: "atalho", teclas: b.dataset.atalho.split("+") });
  });
});


// =========================================================
// COMEÇAR
// =========================================================
desenharAlarmes();
atualizarTela();
