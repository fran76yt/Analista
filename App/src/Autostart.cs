// Arrancar con Windows: un valor en la clave Run del usuario actual
// (HKCU\Software\Microsoft\Windows\CurrentVersion\Run), que es lo mismo que
// hace la casilla de "iniciar con Windows" de casi cualquier programa. Solo
// afecta a este usuario y no pide permisos de administrador.

using Microsoft.Win32;

namespace Analista.App
{
    static class Autostart
    {
        static string Command
        {
            get { return "\"" + AppInfo.ExePath + "\" " + AppInfo.MinimizedArg; }
        }

        public static bool IsEnabled()
        {
            using (var key = Registry.CurrentUser.OpenSubKey(AppInfo.RunKeyPath, false))
            {
                var value = key == null ? null : key.GetValue(AppInfo.RunValueName) as string;
                return value != null && value == Command;
            }
        }

        public static void SetEnabled(bool on)
        {
            using (var key = Registry.CurrentUser.CreateSubKey(AppInfo.RunKeyPath))
            {
                if (on) key.SetValue(AppInfo.RunValueName, Command);
                else if (key.GetValue(AppInfo.RunValueName) != null) key.DeleteValue(AppInfo.RunValueName);
            }
        }
    }
}
