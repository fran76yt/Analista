// Constantes de la aplicación de escritorio: nombres, rutas y textos fijos.
//
// La aplicación (Analista.exe) vive en la carpeta del addon, junto a
// Analyzer/, y lo que hace es tener el analizador funcionando en segundo
// plano mientras se juega, como la aplicación de TSM con su addon.

using System;
using System.IO;
using System.Reflection;

namespace Analista.App
{
    static class AppInfo
    {
        public const string Name = "Analista";

        // Una sola copia a la vez: la segunda solo pide a la primera que
        // enseñe su ventana y se cierra.
        public const string SingleInstanceMutex = "Analista.App.SingleInstance";
        public const string ShowWindowEvent = "Analista.App.ShowWindow";

        // Arranque con Windows: valor en la clave Run del usuario (no hace
        // falta ser administrador). Con MinimizedArg arranca en la bandeja.
        public const string RunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
        public const string RunValueName = "Analista";
        public const string MinimizedArg = "--minimized";
        // Con RotationsArg abre además el editor de rotaciones.
        public const string RotationsArg = "--rotaciones";

        // Iconos incrustados en el .exe (ver build.cmd).
        public const string IconResource = "Analista.ico";
        public const string PausedIconResource = "Analista-paused.ico";

        public const string NodeDownloadUrl = "https://nodejs.org/";
        public const string AnalyzerScript = @"src\cli.js";
        public const string AnalyzerArgs = "--watch --status-json";

        // Si el analizador se cae, se vuelve a lanzar con esperas crecientes.
        public const int RestartFirstDelayMs = 2000;
        public const int RestartMaxDelayMs = 60000;
        public const int StopTimeoutMs = 3000;

        // Líneas de actividad que se guardan en la ventana.
        public const int MaxActivityLines = 200;

        // El texto del icono de la bandeja no puede pasar de 63 caracteres.
        public const int TrayTextMax = 63;

        public static string ExeDir
        {
            get { return Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location); }
        }

        public static string ExePath
        {
            get { return Assembly.GetExecutingAssembly().Location; }
        }

        public static string AnalyzerDir
        {
            get { return Path.Combine(ExeDir, "Analyzer"); }
        }

        // Rotaciones editables con las que se juzga cada pulsación.
        public static string RotationsDir
        {
            get { return Path.Combine(ExeDir, "Rotations"); }
        }

        // Ajustes de la aplicación: %APPDATA%\Analista\settings.ini
        public static string SettingsFile
        {
            get
            {
                string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), Name);
                return Path.Combine(dir, "settings.ini");
            }
        }
    }
}
