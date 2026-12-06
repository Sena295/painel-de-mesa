// =========================================================
// SUAS CONFIGURAÇÕES
// Este é o único arquivo que você precisa mexer para personalizar.
// =========================================================

window.CONFIG = {
  // Pegue esses dois valores no Supabase:
  // Project Settings → API → "Project URL" e "anon / publishable key".
  // A chave "anon/publishable" é pública e pode ficar aqui (quem protege é o login + as regras do SQL).
  // NUNCA coloque aqui a chave "service_role" / "secret".
  // Deixe vazio ("") para usar o app em MODO DEMO (sem controlar o PC).
  SUPABASE_URL: "https://cnzpkxqireufuzhlwxes.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_ujjjlQitFHZBcdCghRUxxg_37ePjmwH",

  // Velocidade do mouse no touchpad (1 = normal, 2 = dobro).
  SENSIBILIDADE: 1.4,

  // Botões do stream deck.
  // "id" precisa existir também na lista ACOES do arquivo pc/servidor.py.
  DECK: [
    { id: "volume_menos",  icone: "🔉", nome: "Volume −" },
    { id: "volume_mais",   icone: "🔊", nome: "Volume +" },
    { id: "mudo",          icone: "🔇", nome: "Mudo" },
    { id: "play_pause",    icone: "⏯", nome: "Play/Pause" },
    { id: "anterior",      icone: "⏮", nome: "Anterior" },
    { id: "proxima",       icone: "⏭", nome: "Próxima" },
    { id: "trocar_janela", icone: "🗂", nome: "Alt+Tab" },
    { id: "area_trabalho", icone: "🖥", nome: "Desktop" },
    { id: "print",         icone: "✂", nome: "Print" },
    { id: "navegador",     icone: "🌐", nome: "Navegador" },
    { id: "explorer",      icone: "📁", nome: "Arquivos" },
    { id: "bloquear",      icone: "🔒", nome: "Bloquear" },
  ],
};
