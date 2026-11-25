// Ajustes de la aplicación, en un .ini sencillo (clave=valor) en %APPDATA%.
//
//   Paused              true si el usuario la dejó en pausa: al arrancar
//                       sigue en pausa
//   AutostartDecided    true en cuanto se ha puesto el arranque con Windows
//                       la primera vez (después manda la casilla)
//   TrayHintShown       true si ya se explicó que al cerrar sigue en la bandeja

using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace Analista.App
{
    sealed class Settings
    {
        public bool Paused;
        public bool AutostartDecided;
        public bool TrayHintShown;

        public static Settings Load()
        {
            var s = new Settings();
            var values = Read(AppInfo.SettingsFile);
            s.Paused = Flag(values, "Paused");
            s.AutostartDecided = Flag(values, "AutostartDecided");
            s.TrayHintShown = Flag(values, "TrayHintShown");
            return s;
        }

        public void Save()
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(AppInfo.SettingsFile));
                var sb = new StringBuilder();
                sb.AppendLine("Paused=" + Paused);
                sb.AppendLine("AutostartDecided=" + AutostartDecided);
                sb.AppendLine("TrayHintShown=" + TrayHintShown);
                File.WriteAllText(AppInfo.SettingsFile, sb.ToString(), Encoding.UTF8);
            }
            catch (IOException)
            {
                // Sin poder guardar, la aplicación sigue funcionando; solo
                // olvidará los ajustes al cerrarse.
            }
        }

        static Dictionary<string, string> Read(string file)
        {
            var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            if (!File.Exists(file)) return values;
            foreach (string line in File.ReadAllLines(file, Encoding.UTF8))
            {
                int eq = line.IndexOf('=');
                if (eq > 0) values[line.Substring(0, eq).Trim()] = line.Substring(eq + 1).Trim();
            }
            return values;
        }

        static bool Flag(Dictionary<string, string> values, string key)
        {
            string v;
            return values.TryGetValue(key, out v) && string.Equals(v, "true", StringComparison.OrdinalIgnoreCase);
        }
    }
}
