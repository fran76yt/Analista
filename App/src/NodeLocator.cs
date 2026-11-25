// Dónde está node.exe: el analizador es un programa de Node.js.
//
// Primero en el PATH (lo normal tras instalarlo) y después en la carpeta
// por defecto del instalador, por si el PATH de un programa arrancado con
// Windows aún no lo trae.

using System;
using System.IO;

namespace Analista.App
{
    static class NodeLocator
    {
        const string NodeExe = "node.exe";

        public static string Find()
        {
            string path = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (string dir in path.Split(Path.PathSeparator))
            {
                string candidate = SafeCombine(dir.Trim().Trim('"'), NodeExe);
                if (candidate != null && File.Exists(candidate)) return candidate;
            }
            foreach (var folder in new[] { Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86 })
            {
                string candidate = Path.Combine(Path.Combine(Environment.GetFolderPath(folder), "nodejs"), NodeExe);
                if (File.Exists(candidate)) return candidate;
            }
            return null;
        }

        // Una entrada del PATH mal escrita no debe tumbar la búsqueda.
        static string SafeCombine(string dir, string file)
        {
            if (dir.Length == 0) return null;
            try { return Path.Combine(dir, file); }
            catch (ArgumentException) { return null; }
        }
    }
}
