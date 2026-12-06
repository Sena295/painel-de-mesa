// =========================================================
// ABA "TELA": ver a tela do PC no celular.
//
// Como funciona:
//  - Enquanto a aba está aberta, o celular avisa o PC a cada 2 s: "quero a tela".
//  - O PC manda "fotos" da tela (JPEG) umas 4 vezes por segundo.
//  - Se a aba fecha, o celular para de pedir e o PC para de mandar
//    (economiza internet e as mensagens do Supabase).
//
// Este arquivo usa coisas que já existem no app.js:
// enviar(), canal, logado, abaAtual, mov, acelerar(), centro().
// =========================================================

const telaPc = $("#tela-pc");
const telaImg = $("#tela-img");
const telaCursor = $("#tela-cursor");
const telaMsg = $("#tela-msg");
let canalComTela = null;   // canal em que já pusemos o "ouvido" da tela
let ultimaFoto = 0;

// ---- 1. Receber as fotos ----
function quandoChegarFoto({ payload }) {
  ultimaFoto = Date.now();
  telaImg.src = "data:image/jpeg;base64," + payload.img;
  telaMsg.textContent = "";
  // posição do mouse (0 a 1) → bolinha por cima da imagem
  const r = areaDaImagem();
  if (r) {
    telaCursor.style.left = r.x + payload.mx * r.w + "px";
    telaCursor.style.top = r.y + payload.my * r.h + "px";
    telaCursor.style.display = "block";
  }
}

// O canal é recriado quando você faz login. Quando muda, ligamos o "ouvido" de novo.
setInterval(() => {
  if (canal && canal !== canalComTela) {
    canal.on("broadcast", { event: "tela" }, quandoChegarFoto);
    canalComTela = canal;
  }
}, 500);

// ---- 2. Pedir a tela enquanto a aba estiver aberta ----
setInterval(() => {
  if (abaAtual !== "tela") return;
  if (!configurado) { telaMsg.textContent = "modo demo: sem PC"; return; }
  if (!logado) { telaMsg.textContent = "faça login na aba Deck ou Mouse"; return; }
  enviar({ tipo: "tela" });
  if (Date.now() - ultimaFoto > 6000) {
    telaMsg.textContent = "esperando a tela do PC… (o servidor.py está ligado?)";
  }
}, 2000);

// Pede na hora quando você abre a aba (sem esperar 2 s)
$('[data-aba="tela"]').addEventListener("click", () => logado && enviar({ tipo: "tela" }));


// ---- 3. Onde a imagem realmente aparece ----
// A imagem fica "contida" (com faixas pretas), então calculamos o retângulo real dela.
function areaDaImagem() {
  const caixa = telaPc.getBoundingClientRect();
  const iw = telaImg.naturalWidth, ih = telaImg.naturalHeight;
  if (!iw || !ih) return null;
  const escala = Math.min(caixa.width / iw, caixa.height / ih);
  const w = iw * escala, h = ih * escala;
  return { x: (caixa.width - w) / 2, y: (caixa.height - h) / 2, w, h, caixa };
}

// Converte um toque na tela do celular para um ponto (0 a 1) na tela do PC
function pontoNoPC(clientX, clientY) {
  const r = areaDaImagem();
  if (!r) return null;
  const x = (clientX - r.caixa.left - r.x) / r.w;
  const y = (clientY - r.caixa.top - r.y) / r.h;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null; // tocou na faixa preta
  return { x, y };
}


// ---- 4. Gestos em cima da imagem ----
// 1 dedo arrastando: mexe o mouse (igual ao touchpad)
// toque rápido: o mouse VAI para onde você tocou e clica
// 2 dedos: rolar · toque com 2 dedos: botão direito
let gestoTela = null;

telaPc.addEventListener("touchstart", (e) => {
  e.preventDefault();
  if (!gestoTela) {
    const t = e.touches[0];
    gestoTela = { inicio: Date.now(), maxDedos: 0, distancia: 0, primeiro: { x: t.clientX, y: t.clientY } };
  }
  gestoTela.maxDedos = Math.max(gestoTela.maxDedos, e.touches.length);
  gestoTela.ultimo = centro(e.touches);
}, { passive: false });

telaPc.addEventListener("touchmove", (e) => {
  e.preventDefault();
  if (!gestoTela) return;
  const c = centro(e.touches);
  const dx = c.x - gestoTela.ultimo.x, dy = c.y - gestoTela.ultimo.y;
  gestoTela.distancia += Math.abs(dx) + Math.abs(dy);
  gestoTela.ultimo = c;
  if (e.touches.length === 1) { mov.dx += acelerar(dx); mov.dy += acelerar(dy); }
  else mov.rolar += dy;
}, { passive: false });

telaPc.addEventListener("touchend", (e) => {
  e.preventDefault();
  if (!gestoTela) return;
  if (e.touches.length > 0) { gestoTela.ultimo = centro(e.touches); return; }
  if (gestoTela.distancia < 10 && Date.now() - gestoTela.inicio < 250) {
    if (gestoTela.maxDedos >= 2) {
      enviar({ tipo: "clique", botao: "right" });
    } else {
      const p = pontoNoPC(gestoTela.primeiro.x, gestoTela.primeiro.y);
      if (p) enviar({ tipo: "posicionar", x: p.x, y: p.y });
      enviar({ tipo: "clique", botao: "left" });
    }
  }
  gestoTela = null;
}, { passive: false });

// No computador (para testar): clicar na imagem = mover para lá e clicar
telaPc.addEventListener("click", (e) => {
  if (e.pointerType === "touch") return;
  const p = pontoNoPC(e.clientX, e.clientY);
  if (p) { enviar({ tipo: "posicionar", x: p.x, y: p.y }); enviar({ tipo: "clique", botao: "left" }); }
});

// Botão de teclado da aba Tela usa o mesmo campo invisível da aba Mouse
$("[data-teclado]").addEventListener("click", () => $("#campo-teclado").focus());
