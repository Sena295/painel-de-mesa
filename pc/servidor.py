"""
MESA — programa do PC.

Ele entra no seu canal particular do Supabase e fica escutando.
Quando o celular manda um comando (mover mouse, clicar, digitar,
botão do deck), este programa executa no Windows.

Como rodar (dentro da pasta pc):
    .venv\\Scripts\\python servidor.py
Testar só o mouse/teclado, sem Supabase:
    .venv\\Scripts\\python servidor.py --teste
"""

import asyncio
import base64
import ctypes
import io
import os
import subprocess
import sys
import time
import webbrowser
from pathlib import Path

import mss
from dotenv import load_dotenv
from PIL import Image
from pynput.keyboard import Controller as Teclado, Key
from pynput.mouse import Button, Controller as Mouse

# Faz o Windows usar pixels "de verdade" (sem a escala de 125%/150%),
# para o print da tela e a posição do mouse baterem certinho.
try:
    ctypes.windll.shcore.SetProcessDpiAwareness(2)
except Exception:
    pass

mouse = Mouse()
teclado = Teclado()


# =========================================================
# 1. TECLAS: nome que vem do celular → tecla do pynput
# =========================================================
TECLAS = {
    "enter": Key.enter, "esc": Key.esc, "tab": Key.tab,
    "backspace": Key.backspace, "delete": Key.delete, "space": Key.space,
    "left": Key.left, "right": Key.right, "up": Key.up, "down": Key.down,
    "ctrl": Key.ctrl, "alt": Key.alt, "shift": Key.shift, "win": Key.cmd,
    "home": Key.home, "end": Key.end,
}


def tecla(nome):
    """Aperta e solta uma tecla. Aceita nomes da lista TECLAS ou uma letra ("c")."""
    k = TECLAS.get(nome, nome if len(nome) == 1 else None)
    if k is None:
        print(f"  tecla desconhecida: {nome}")
        return
    teclado.press(k)
    teclado.release(k)


def atalho(*nomes):
    """Aperta várias teclas juntas, ex.: atalho("ctrl", "c")."""
    teclas = [TECLAS.get(n, n) for n in nomes]
    for k in teclas:
        teclado.press(k)
    for k in reversed(teclas):
        teclado.release(k)


# =========================================================
# 2. AÇÕES DO STREAM DECK
# O "id" de cada uma precisa ser igual ao do DECK no config.js.
# Por segurança, o celular só escolhe AÇÕES DESTA LISTA:
# ele nunca manda um comando qualquer para o Windows rodar.
# =========================================================
ACOES = {
    "volume_mais":   lambda: tecla_midia(Key.media_volume_up),
    "volume_menos":  lambda: tecla_midia(Key.media_volume_down),
    "mudo":          lambda: tecla_midia(Key.media_volume_mute),
    "play_pause":    lambda: tecla_midia(Key.media_play_pause),
    "proxima":       lambda: tecla_midia(Key.media_next),
    "anterior":      lambda: tecla_midia(Key.media_previous),
    "trocar_janela": lambda: atalho("alt", "tab"),
    "area_trabalho": lambda: atalho("win", "d"),
    "print":         lambda: atalho("win", "shift", "s"),
    "navegador":     lambda: webbrowser.open("https://www.google.com"),
    "explorer":      lambda: subprocess.Popen(["explorer"]),
    "bloquear":      lambda: ctypes.windll.user32.LockWorkStation(),
    # Exemplo para abrir um programa seu (troque o caminho):
    # "spotify":     lambda: os.startfile(r"C:\Users\SEU_USUARIO\AppData\Roaming\Spotify\Spotify.exe"),
}


def tecla_midia(k):
    teclado.press(k)
    teclado.release(k)


# =========================================================
# 3. EXECUTAR UM COMANDO QUE CHEGOU DO CELULAR
# =========================================================
BOTOES = {"left": Button.left, "right": Button.right, "middle": Button.middle}


def executar(cmd: dict):
    tipo = cmd.get("tipo")

    if tipo == "mover":
        mouse.move(int(cmd.get("dx", 0)), int(cmd.get("dy", 0)))

    elif tipo == "clique":
        mouse.click(BOTOES.get(cmd.get("botao"), Button.left))

    elif tipo == "rolar":
        # dedo para cima = conteúdo sobe (igual ao iPhone)
        mouse.scroll(0, int(cmd.get("dy", 0)))

    elif tipo == "texto":
        texto = str(cmd.get("texto", ""))[:500]  # limite de segurança
        teclado.type(texto)

    elif tipo == "tecla":
        tecla(str(cmd.get("tecla", "")))

    elif tipo == "atalho":
        nomes = [str(n) for n in cmd.get("teclas", [])][:4]
        atalho(*nomes)

    elif tipo == "tela":
        # o celular está com a aba Tela aberta: continua mandando fotos
        global ultimo_pedido_tela
        ultimo_pedido_tela = time.time()

    elif tipo == "posicionar":
        # x e y vêm de 0 a 1 (proporção da tela) → pixel do monitor principal
        m = monitor_principal()
        x = min(max(float(cmd.get("x", 0)), 0), 1)
        y = min(max(float(cmd.get("y", 0)), 0), 1)
        mouse.position = (int(m["left"] + x * (m["width"] - 1)), int(m["top"] + y * (m["height"] - 1)))

    elif tipo == "acao":
        acao = ACOES.get(cmd.get("id"))
        if acao:
            print(f"  ação: {cmd.get('id')}")
            acao()
        else:
            print(f"  ação desconhecida: {cmd.get('id')} (adicione em ACOES)")

    else:
        print(f"  comando desconhecido: {cmd}")


# =========================================================
# 3b. TELA: tirar "fotos" da tela e mandar para o celular
# =========================================================
ultimo_pedido_tela = 0.0   # última vez que o celular pediu a tela
LARGURA_FOTO = 960         # tamanho da foto enviada (menor = mais rápido)
QUALIDADE_FOTO = 50        # qualidade do JPEG (0 a 100)
FOTOS_POR_SEGUNDO = 4


def monitor_principal():
    with mss.mss() as sct:
        return dict(sct.monitors[1])


def tirar_foto():
    """Print do monitor principal, reduzido e comprimido em JPEG (texto base64)."""
    with mss.mss() as sct:
        m = sct.monitors[1]
        print_tela = sct.grab(m)
    img = Image.frombytes("RGB", print_tela.size, print_tela.bgra, "raw", "BGRX")
    img.thumbnail((LARGURA_FOTO, LARGURA_FOTO))
    buffer = io.BytesIO()
    img.save(buffer, "JPEG", quality=QUALIDADE_FOTO)
    x, y = mouse.position
    return {
        "img": base64.b64encode(buffer.getvalue()).decode("ascii"),
        "mx": (x - m["left"]) / m["width"],   # posição do mouse de 0 a 1
        "my": (y - m["top"]) / m["height"],
    }


async def transmitir_tela(canal):
    """Fica rodando: só manda fotos se o celular pediu nos últimos 6 segundos."""
    while True:
        if time.time() - ultimo_pedido_tela < 6:
            try:
                foto = await asyncio.to_thread(tirar_foto)  # não trava os comandos do mouse
                await canal.send_broadcast("tela", foto)
            except Exception as erro:
                print(f"  erro ao mandar a tela: {erro}")
            await asyncio.sleep(1 / FOTOS_POR_SEGUNDO)
        else:
            await asyncio.sleep(0.5)


def ao_receber(mensagem):
    """Chamada pelo Supabase sempre que chega uma mensagem 'cmd'."""
    cmd = mensagem.get("payload", {})
    try:
        executar(cmd)
    except Exception as erro:  # um comando ruim não derruba o programa
        print(f"  erro ao executar {cmd}: {erro}")


# =========================================================
# 4. CONECTAR NO SUPABASE E FICAR ESCUTANDO
# =========================================================
async def principal():
    load_dotenv(Path(__file__).with_name("config.env"))
    url = os.getenv("SUPABASE_URL")
    chave = os.getenv("SUPABASE_ANON_KEY")
    email = os.getenv("EMAIL")
    senha = os.getenv("SENHA")
    if not all([url, chave, email, senha]):
        sys.exit("Faltam dados em pc/config.env (copie config.exemplo.env e preencha).")

    from supabase import acreate_client  # importado aqui: o --teste não precisa dele

    supabase = await acreate_client(url, chave)
    login = await supabase.auth.sign_in_with_password({"email": email, "password": senha})
    usuario = login.user
    print(f"Logado como {usuario.email}")

    # O mesmo canal particular que o celular usa: pc:<seu id>
    canal = supabase.channel(f"pc:{usuario.id}", {"config": {"private": True}})
    canal.on_broadcast("cmd", ao_receber)

    def estado(status, erro=None):
        print(f"Canal: {status}" + (f" ({erro})" if erro else ""))

    await canal.subscribe(estado)
    print("Pronto! Esperando comandos do celular. (Ctrl+C para sair)")
    asyncio.create_task(transmitir_tela(canal))

    # A cada 5 s avisa o celular que o PC está ligado.
    # A cada 30 min renova o login (ele expira em 1 hora).
    ultimo_refresh = time.time()
    while True:
        try:
            await canal.send_broadcast("status", {"online": True})
        except Exception as erro:
            print(f"Sem conexão por agora ({erro}), tentando de novo…")
        if time.time() - ultimo_refresh > 30 * 60:
            try:
                await supabase.auth.refresh_session()
                ultimo_refresh = time.time()
            except Exception as erro:
                print(f"Não consegui renovar o login: {erro}")
        await asyncio.sleep(5)


# =========================================================
# 5. MODO TESTE: mexe o mouse num quadradinho, sem Supabase
# =========================================================
def teste():
    print("Teste: o mouse vai andar num quadrado em 3 s…")
    time.sleep(3)
    for dx, dy in [(100, 0), (0, 100), (-100, 0), (0, -100)]:
        for _ in range(20):
            executar({"tipo": "mover", "dx": dx // 20, "dy": dy // 20})
            time.sleep(0.01)
    print("Funcionou se o mouse andou. Pronto para o servidor de verdade.")


if __name__ == "__main__":
    if "--teste" in sys.argv:
        teste()
    else:
        try:
            asyncio.run(principal())
        except KeyboardInterrupt:
            print("\nAté mais!")
