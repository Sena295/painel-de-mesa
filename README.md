# Mesa: painel de mesa para o iPhone

Relógio, timer, alarmes, stream deck, touchpad e teclado para controlar o PC.
Visual inspirado no [kindle-claude](https://github.com/guithepc/kindle-claude). As fontes e o mascote "Claudinho chef" vêm desse projeto (licença MIT, Guilherme Pessoa).

**[Abrir a demo no navegador](https://sena295.github.io/painel-de-mesa/)** (modo demo: relógio, timer, alarmes e mascote funcionam; deck e touchpad só mostram "demo").

## Telas do app

| Início (relógio, dia e próximo alarme) | Timer (Claudinho cozinhando) |
| :---: | :---: |
| ![Tela Início](docs/inicio.png) | ![Tela Timer](docs/timer.png) |

| Stream Deck (atalhos do PC) | Mouse e Teclado (touchpad) |
| :---: | :---: |
| ![Tela Deck](docs/deck.png) | ![Tela Mouse](docs/mouse.png) |

## O que tem em cada arquivo

| Arquivo | Para que serve |
|---|---|
| `index.html` | Estrutura da página: painel preto, abas, botões |
| `style.css` | Aparência: cores, fontes, tamanhos, layout deitado e em pé |
| `app.js` | Comportamento: relógio, timer, alarmes, mascote, touchpad, teclado, conexão |
| `tela.js` | Visualização e controle da tela do PC |
| `config.js` | **Suas configurações**: chaves do Supabase, sensibilidade, botões do deck |
| `sprites.js` | Desenhos em pixel do mascote |
| `manifest.json` | Deixa "Adicionar à Tela de Início" abrir em tela cheia |
| `fonts/` | Fontes Inter Tight e JetBrains Mono |
| `supabase/seguranca.sql` | Regras para só você usar o canal do PC |
| `pc/servidor.py` | Programa do PC que executa os comandos (mouse, teclado, deck) |
| `pc/iniciar.bat` | Dois cliques e o programa do PC liga |

## Como funciona

```
iPhone (Safari, página na Vercel)  →  Supabase Realtime (canal particular)  →  pc/servidor.py  →  Windows
```

O navegador não pode mexer no seu PC por conta própria. Por isso o Python fica no PC escutando os comandos.

## Testar agora, sem configurar nada (modo demo)

Na pasta `mesa-app`, rode no terminal:

```powershell
python -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador. Relógio, timer, alarmes e mascote funcionam. Os botões do deck e o touchpad só mostram "demo".

Para testar se o Python consegue mexer no mouse, rode:

```powershell
cd pc; .\.venv\Scripts\python servidor.py --teste
```

## Passo a passo para ligar tudo

### 1. Supabase (uns 5 minutos)
1. Crie um projeto em supabase.com (o plano grátis serve).
2. Vá em **Authentication → Users → Add user**, crie o seu usuário (email e senha) e marque "Auto confirm".
3. Vá em **Authentication → Sign In / Providers** e **desligue "Allow new users to sign up"**. Assim ninguém mais cria conta.
4. Vá em **SQL Editor**, cole o conteúdo de `supabase/seguranca.sql` e clique em **Run**.
5. Vá em **Realtime → Settings** e desligue "Allow public access". Assim só canais com login funcionam.
6. Em **Project Settings → API**, copie a **Project URL** e a chave **anon / publishable**.

### 2. Página
Cole a URL e a chave no `config.js` (`SUPABASE_URL` e `SUPABASE_ANON_KEY`).

### 3. PC
1. Na pasta `pc`, copie `config.exemplo.env` para `config.env` e preencha a URL, a chave, o seu email e a sua senha.
2. Dê dois cliques em `pc/iniciar.bat`. Ele deve mostrar "Pronto! Esperando comandos do celular."
3. Para ligar junto com o Windows: aperte `Win + R`, digite `shell:startup` e coloque ali um atalho do `iniciar.bat`.

### 4. Vercel
1. Suba a pasta `mesa-app` para um repositório no GitHub. O `.gitignore` já impede que o `config.env` vá junto.
2. Em vercel.com, importe o repositório. Não precisa de configuração de build: é um site estático.
3. Abra o link no Safari do iPhone, toque em **Compartilhar → Adicionar à Tela de Início** e abra pelo ícone, em tela cheia.
4. Faça login nas abas Deck ou Mouse. O status no painel deve mostrar "● PC conectado".

## Dicas e limites
- **Tela sempre acesa:** o app pede isso sozinho. Se apagar mesmo assim, vá em Ajustes → Tela e Brilho → Bloqueio Automático → Nunca.
- **Alarme:** só toca com o app aberto na tela. O bipe respeita o botão de silencioso do iPhone.
- **Touchpad:** passa pela internet, então tem um pequeno atraso (uns 100 a 300 ms).
- **Novo botão no deck:** adicione um item em `DECK` no `config.js` **e** uma ação com o mesmo `id` em `ACOES` no `pc/servidor.py`.
