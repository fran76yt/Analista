@echo off
rem Analiza los registros de combate y sigue mirando mientras juegas.
rem Cuando diga "informe al dia", haz /reload en el juego y /analista.
rem Hace falta Node.js (https://nodejs.org/).
cd /d "%~dp0Analyzer"
node src\cli.js --watch
pause
