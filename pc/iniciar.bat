@echo off
REM Clique duas vezes neste arquivo para ligar o servidor do PC.
cd /d "%~dp0"
if not exist .venv (
  echo Criando ambiente Python pela primeira vez...
  python -m venv .venv
)
REM Instala ou atualiza as bibliotecas (rapido se ja estiverem instaladas)
.venv\Scripts\python -m pip install -q -r requirements.txt
.venv\Scripts\python servidor.py
pause
