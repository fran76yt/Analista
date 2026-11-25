// Órdenes al analizador para el editor (Analyzer\src\tool.js).
//
// El editor no lee ni comprueba las rotaciones por su cuenta: se lo pide al
// analizador, para que lo que da por bueno el editor sea exactamente lo que
// el analizador va a usar. Cada orden es un "node src\tool.js <orden>" sin
// ventana, con la entrada en JSON por la entrada estándar y la respuesta en
// una línea JSON. Se hace en segundo plano y la respuesta vuelve al hilo de
// la interfaz, para que la ventana no se congele mientras tanto.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;

namespace Analista.App
{
    sealed class ToolResult
    {
        public Dictionary<string, object> Data;   // la respuesta, si la hay
        public string Error;                      // qué ha fallado, en palabras

        public bool Ok
        {
            get { return Error == null; }
        }
    }

    static class RotationTool
    {
        const string Script = @"src\tool.js";
        static readonly Encoding Utf8 = new UTF8Encoding(false);

        // done se llama en el hilo desde el que se llamó a Run. La entrada se
        // convierte a JSON aquí, antes de pasar al segundo plano: el editor
        // puede seguir cambiándola mientras el analizador trabaja.
        public static void Run(string command, string argument, object input, Action<ToolResult> done)
        {
            var ui = SynchronizationContext.Current ?? new SynchronizationContext();
            string payload = input != null ? Json.Write(input) : "";
            ThreadPool.QueueUserWorkItem(_ =>
            {
                ToolResult result = RunNow(command, argument, payload);
                ui.Post(__ => done(result), null);
            });
        }

        static ToolResult RunNow(string command, string argument, string input)
        {
            string node = NodeLocator.Find();
            if (node == null) return Fail("No se encuentra Node.js. Instálalo desde " + AppInfo.NodeDownloadUrl + ".");
            string script = Path.Combine(AppInfo.AnalyzerDir, Script);
            if (!File.Exists(script)) return Fail("No se encuentra el analizador en " + AppInfo.AnalyzerDir + ".");
            try
            {
                return Parse(Execute(node, script, command, argument, input));
            }
            catch (Exception e)
            {
                return Fail("No se ha podido hablar con el analizador: " + e.Message);
            }
        }

        static string Execute(string node, string script, string command, string argument, string input)
        {
            string args = "\"" + script + "\" " + command + (argument != null ? " \"" + argument + "\"" : "");
            var info = new ProcessStartInfo(node, args)
            {
                WorkingDirectory = AppInfo.AnalyzerDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardInput = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8,
            };
            using (var p = Process.Start(info))
            {
                // El analizador lee toda la entrada antes de responder: se
                // escribe entera y se cierra, y después se lee la respuesta.
                byte[] bytes = Utf8.GetBytes(input);
                p.StandardInput.BaseStream.Write(bytes, 0, bytes.Length);
                p.StandardInput.Close();
                string stderr = null;
                var errReader = new Thread(() => stderr = p.StandardError.ReadToEnd());
                errReader.Start();
                string output = p.StandardOutput.ReadToEnd();
                p.WaitForExit();
                errReader.Join();
                return output.Trim().Length > 0 ? output : "{\"error\":" + Json.Write((stderr ?? "").Trim()) + "}";
            }
        }

        static ToolResult Parse(string output)
        {
            var data = Json.Obj(Json.Parse(output.Trim()));
            if (data == null) return Fail("El analizador ha respondido algo que no se entiende.");
            string error = Json.Str(data, "error");
            // "check" y "save" responden con ok y, si la rotación tiene
            // errores, también error: eso no es un fallo de la orden.
            bool commandFailed = error != null && !data.ContainsKey("ok");
            return new ToolResult { Data = data, Error = commandFailed ? Capitalize(error) : null };
        }

        static ToolResult Fail(string message)
        {
            return new ToolResult { Error = message };
        }

        public static string Capitalize(string s)
        {
            return string.IsNullOrEmpty(s) ? s : char.ToUpper(s[0]) + s.Substring(1);
        }
    }
}
