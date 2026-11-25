// El analizador en segundo plano.
//
// Lanza "node src\cli.js --watch --status-json" sin ventana, lee lo que
// cuenta (AnalyzerStatus) y lo pasa a la interfaz en su hilo. Si se cae, lo
// vuelve a lanzar con esperas crecientes (2 s, 4 s... hasta 1 min), para no
// quedarse en un bucle si el fallo es permanente.
//
// Para pararlo se le cierra la entrada estándar: el analizador termina solo
// al ver que la aplicación ya no está. Si no lo hace a tiempo, se mata.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;

namespace Analista.App
{
    sealed class AnalyzerProcess : IDisposable
    {
        public event Action<AnalyzerStatus> StatusReceived;
        public event Action<string> Crashed;     // texto del error, para enseñarlo

        readonly SynchronizationContext ui;
        readonly List<string> lastErrors = new List<string>();
        Process process;
        bool wanted;                              // si debería estar funcionando
        int restartDelay = AppInfo.RestartFirstDelayMs;
        System.Threading.Timer restartTimer;

        public AnalyzerProcess()
        {
            // Se crea desde la interfaz: los avisos se devuelven a ese hilo.
            ui = SynchronizationContext.Current ?? new SynchronizationContext();
        }

        public bool IsRunning
        {
            get { return process != null && !process.HasExited; }
        }

        // Devuelve el motivo si no se puede lanzar (falta Node o el analizador).
        public string Start()
        {
            wanted = true;
            if (IsRunning) return null;
            string node = NodeLocator.Find();
            if (node == null) return "No se encuentra Node.js. Instálalo desde " + AppInfo.NodeDownloadUrl + " y vuelve a abrir Analista.";
            string script = Path.Combine(AppInfo.AnalyzerDir, AppInfo.AnalyzerScript);
            if (!File.Exists(script)) return "No se encuentra el analizador en " + AppInfo.AnalyzerDir + ".";
            Launch(node, script);
            return null;
        }

        void Launch(string node, string script)
        {
            lock (lastErrors) lastErrors.Clear();
            var info = new ProcessStartInfo(node, "\"" + script + "\" " + AppInfo.AnalyzerArgs)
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
            var p = new Process { StartInfo = info, EnableRaisingEvents = true };
            p.OutputDataReceived += (s, e) => OnOutput(e.Data);
            p.ErrorDataReceived += (s, e) => OnError(e.Data);
            p.Exited += (s, e) => OnExited(p);
            p.Start();
            p.BeginOutputReadLine();
            p.BeginErrorReadLine();
            process = p;
        }

        public void Stop()
        {
            wanted = false;
            CancelRestart();
            var p = process;
            process = null;
            if (p == null) return;
            try
            {
                if (!p.HasExited)
                {
                    p.StandardInput.Close();
                    if (!p.WaitForExit(AppInfo.StopTimeoutMs)) p.Kill();
                }
            }
            catch (InvalidOperationException) { }
            catch (System.ComponentModel.Win32Exception) { }
            catch (IOException) { }
            p.Dispose();
        }

        // Pide al analizador que analice ya, sin esperar a que el juego escriba.
        public void AnalyzeNow()
        {
            if (!IsRunning) return;
            try
            {
                process.StandardInput.WriteLine("analyze");
                process.StandardInput.Flush();
            }
            catch (IOException) { }
        }

        void OnOutput(string line)
        {
            var status = AnalyzerStatus.Parse(line);
            if (status == null) return;
            if (status.Type == "analyzed") restartDelay = AppInfo.RestartFirstDelayMs;
            ui.Post(_ => { var h = StatusReceived; if (h != null) h(status); }, null);
        }

        void OnError(string line)
        {
            if (string.IsNullOrWhiteSpace(line)) return;
            lock (lastErrors)
            {
                lastErrors.Add(line);
                if (lastErrors.Count > 5) lastErrors.RemoveAt(0);
            }
        }

        void OnExited(Process p)
        {
            if (!wanted || p != process) return;
            string errors;
            lock (lastErrors) errors = string.Join(Environment.NewLine, lastErrors);
            int delay = restartDelay;
            restartDelay = Math.Min(restartDelay * 2, AppInfo.RestartMaxDelayMs);
            ui.Post(_ =>
            {
                var h = Crashed;
                if (h != null) h(string.Format("El analizador se ha parado; se vuelve a lanzar en {0} s. {1}", delay / 1000, errors).Trim());
            }, null);
            restartTimer = new System.Threading.Timer(_ => ui.Post(__ => { if (wanted) { process = null; Start(); } }, null), null, delay, Timeout.Infinite);
        }

        void CancelRestart()
        {
            if (restartTimer == null) return;
            restartTimer.Dispose();
            restartTimer = null;
        }

        public void Dispose()
        {
            Stop();
        }
    }
}
