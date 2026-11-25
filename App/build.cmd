@echo off
rem Compila Analista.exe (la aplicacion de la bandeja) con el compilador
rem de C# que trae Windows (.NET Framework 4): no hace falta instalar nada.
rem El .exe queda en la carpeta del addon, junto a Analyzer\.
setlocal
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
"%CSC%" /nologo /target:winexe /optimize+ /codepage:65001 ^
  /out:"%~dp0..\Analista.exe" ^
  /win32icon:"%~dp0Analista.ico" ^
  /resource:"%~dp0Analista.ico",Analista.ico ^
  /resource:"%~dp0Analista-paused.ico",Analista-paused.ico ^
  /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /r:System.Core.dll ^
  "%~dp0src\*.cs"
if errorlevel 1 exit /b 1
echo Compilado: %~dp0..\Analista.exe
