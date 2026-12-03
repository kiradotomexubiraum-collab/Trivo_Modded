@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  Gerando o TrivoNeutronNova.exe (precisa de internet so nesta etapa)
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo  Instale o Node.js 22 ou mais novo em https://nodejs.org e rode de novo.
  pause
  exit /b 1
)
echo [1/3] Rodando os testes...
call node test\teste.js
if errorlevel 1 (
  echo.
  echo  Os testes falharam. O .exe NAO foi gerado.
  pause
  exit /b 1
)
echo.
echo [2/3] Empacotando (a primeira vez baixa o Node base, uns 40 MB)...
call npx --yes @yao-pkg/pkg . --targets node22-win-x64 --compress GZip --output dist\TrivoNeutronNova.exe
if errorlevel 1 (
  echo.
  echo  O empacotamento falhou. Veja a mensagem acima.
  pause
  exit /b 1
)
echo.
echo [3/3] Autoteste do executavel...
call dist\TrivoNeutronNova.exe verificar
if errorlevel 1 (
  echo.
  echo  O executavel gerado nao passou no autoteste. Nao use esse arquivo.
  pause
  exit /b 1
)
echo.
echo  Pronto: dist\TrivoNeutronNova.exe
for %%F in (dist\TrivoNeutronNova.exe) do echo  Tamanho: %%~zF bytes
echo.
pause
