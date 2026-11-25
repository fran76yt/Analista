// El corazón de la aplicación: el icono de la bandeja (junto al reloj), su
// menú, la ventana y el analizador en segundo plano, y lo que se hace con lo
// que pulsa el usuario.
//
//   * Al abrirla por primera vez se pone el arranque con Windows; luego
//     manda la casilla de la ventana.
//   * Pausar para el analizador (y lo recuerda al volver a abrirla); el icono
//     se pone gris.
//   * Cuando el analizador encuentra una visita nueva, un aviso de Windows
//     lo dice: "Análisis nuevo de ... En el juego: /reload".
//   * La X de la ventana la esconde; Salir, en el menú, cierra de verdad.

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

namespace Analista.App
{
    sealed class TrayApp : ApplicationContext
    {
        const int BalloonMs = 6000;

        readonly Settings settings = Settings.Load();
        readonly Icon normalIcon = LoadIcon(AppInfo.IconResource);
        readonly Icon pausedIcon = LoadIcon(AppInfo.PausedIconResource);
        readonly MainWindow window;
        readonly NotifyIcon tray;
        readonly AnalyzerProcess analyzer;
        readonly ToolStripMenuItem pauseItem;
        string logsFolder;
        string latestStamp;       // visita más reciente vista, para avisar de las nuevas
        bool firstAnalysis = true;

        public TrayApp(bool startMinimized, bool openRotations, EventWaitHandle showRequests)
        {
            window = new MainWindow(normalIcon);
            var handle = window.Handle;   // crea la ventana ya: los avisos del analizador vuelven a su hilo
            pauseItem = new ToolStripMenuItem("Pausar", null, (s, e) => TogglePause());
            tray = new NotifyIcon
            {
                Icon = normalIcon,
                Text = AppInfo.Name,
                Visible = true,
                ContextMenuStrip = BuildMenu(),
            };
            tray.DoubleClick += (s, e) => ShowWindow();
            tray.BalloonTipClicked += (s, e) => ShowWindow();

            analyzer = new AnalyzerProcess();
            analyzer.StatusReceived += OnStatus;
            analyzer.Crashed += message => { SetState(AppState.Error, "El analizador se ha parado"); window.AddActivity(message); };

            WireWindow();
            SetupAutostart();
            ListenForShowRequests(showRequests);

            if (settings.Paused) ApplyPaused();
            else StartAnalyzer();
            if (!startMinimized) ShowWindow();
            if (openRotations) OpenRotations();
        }

        static Icon LoadIcon(string resource)
        {
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(resource))
            {
                return s != null ? new Icon(s) : SystemIcons.Application;
            }
        }

        ContextMenuStrip BuildMenu()
        {
            var menu = new ContextMenuStrip();
            var open = new ToolStripMenuItem("Abrir Analista", null, (s, e) => ShowWindow());
            open.Font = new Font(open.Font, FontStyle.Bold);
            menu.Items.Add(open);
            menu.Items.Add(new ToolStripMenuItem("Analizar ahora", null, (s, e) => AnalyzeNow()));
            menu.Items.Add(new ToolStripMenuItem("Editar rotaciones", null, (s, e) => OpenRotations()));
            menu.Items.Add(pauseItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(new ToolStripMenuItem("Salir", null, (s, e) => Exit()));
            return menu;
        }

        void WireWindow()
        {
            window.PauseClicked += TogglePause;
            window.AnalyzeClicked += AnalyzeNow;
            window.OpenLogsClicked += OpenLogs;
            window.OpenRotationsClicked += OpenRotations;
            window.AutostartChanged += on =>
            {
                Autostart.SetEnabled(on);
                window.AddActivity(on ? "Arrancará con Windows." : "Ya no arrancará con Windows.");
            };
            window.HiddenToTray += () =>
            {
                if (settings.TrayHintShown) return;
                settings.TrayHintShown = true;
                settings.Save();
                tray.ShowBalloonTip(BalloonMs, AppInfo.Name,
                    "Sigue funcionando aquí, junto al reloj. Clic derecho en el icono para pausar o salir.", ToolTipIcon.Info);
            };
        }

        // La primera vez se pone el arranque con Windows (para eso es la
        // aplicación); después se respeta lo que diga la casilla.
        void SetupAutostart()
        {
            if (!settings.AutostartDecided)
            {
                Autostart.SetEnabled(true);
                settings.AutostartDecided = true;
                settings.Save();
            }
            window.SetAutostart(Autostart.IsEnabled());
        }

        // Otra copia de la aplicación pide enseñar la ventana (se abrió dos veces).
        void ListenForShowRequests(EventWaitHandle showRequests)
        {
            var thread = new Thread(() =>
            {
                while (showRequests.WaitOne()) window.BeginInvoke(new Action(ShowWindow));
            }) { IsBackground = true };
            thread.Start();
        }

        // ------------------------------------------------------------------
        // Analizador
        // ------------------------------------------------------------------

        void StartAnalyzer()
        {
            string problem = analyzer.Start();
            if (problem != null)
            {
                SetState(AppState.Error, "No se puede analizar");
                window.AddActivity(problem);
                ShowWindow();
                return;
            }
            SetState(AppState.Starting, "Arrancando el analizador...");
        }

        void OnStatus(AnalyzerStatus status)
        {
            switch (status.Type)
            {
                case "ready":
                    logsFolder = status.Logs;
                    window.SetLogsFolder(status.Logs);
                    break;
                case "analyzing":
                    SetState(AppState.Analyzing, "Analizando...");
                    break;
                case "analyzed":
                    OnAnalyzed(status);
                    break;
                case "watching":
                    SetState(AppState.Watching, "Vigilando los registros de combate");
                    break;
                case "error":
                    SetState(AppState.Error, "Error al analizar");
                    window.AddActivity("Error: " + status.Message);
                    break;
            }
        }

        void OnAnalyzed(AnalyzerStatus status)
        {
            window.ShowAnalysis(status);
            SetState(AppState.Watching, "Vigilando los registros de combate");
            window.AddActivity(string.Format("Informe al día ({0} {1}).", status.Files, status.Files == 1 ? "registro" : "registros"));
            ShowRotationWarnings(status);
            var newest = status.Recent.Count > 0 ? status.Recent[0] : null;
            string stamp = newest == null ? null : newest.Character + newest.Stamp;
            if (!firstAnalysis && newest != null && stamp != latestStamp) AnnounceNewRun(newest);
            latestStamp = stamp;
            firstAnalysis = false;
            tray.Text = Format.TrayText(AppInfo.Name + ": informe de las " + Format.Stamp(status.Time).Split(' ')[1]);
        }

        // Una rotación con errores no se usa: se dice en la actividad y, si es
        // un error nuevo, también con un aviso (acaban de editarla).
        string lastWarnings = "";
        void ShowRotationWarnings(AnalyzerStatus status)
        {
            string joined = string.Join("\n", status.Warnings);
            foreach (string w in status.Warnings) window.AddActivity("Rotación con errores, no se usa: " + w);
            if (joined.Length > 0 && joined != lastWarnings)
            {
                tray.ShowBalloonTip(BalloonMs, "Rotación con errores", status.Warnings[0], ToolTipIcon.Warning);
            }
            lastWarnings = joined;
        }

        void AnnounceNewRun(RecentRun run)
        {
            string text = string.Format("{0}, {1} {2}, {3} puntos por mejorar. En el juego: /reload y /analista.",
                run.Zone, run.Bosses, run.Bosses == 1 ? "jefe" : "jefes", run.Bad);
            tray.ShowBalloonTip(BalloonMs, "Análisis nuevo de " + run.Character, text, ToolTipIcon.Info);
            window.AddActivity("Análisis nuevo: " + text);
        }

        void SetState(AppState state, string text)
        {
            window.SetState(state, text);
            if (state != AppState.Watching) tray.Text = Format.TrayText(AppInfo.Name + ": " + text);
        }

        // ------------------------------------------------------------------
        // Acciones del usuario
        // ------------------------------------------------------------------

        void AnalyzeNow()
        {
            if (settings.Paused) return;
            analyzer.AnalyzeNow();
        }

        void TogglePause()
        {
            settings.Paused = !settings.Paused;
            settings.Save();
            if (settings.Paused)
            {
                analyzer.Stop();
                ApplyPaused();
                window.AddActivity("En pausa: no se analizan los registros.");
            }
            else
            {
                tray.Icon = normalIcon;
                window.SetPaused(false);
                pauseItem.Text = "Pausar";
                window.AddActivity("Reanudado.");
                StartAnalyzer();
            }
        }

        void ApplyPaused()
        {
            tray.Icon = pausedIcon;
            window.SetPaused(true);
            pauseItem.Text = "Reanudar";
            SetState(AppState.Paused, "En pausa");
        }

        void OpenLogs()
        {
            OpenFolder(logsFolder);
        }

        // El editor visual; al guardar una rotación el analizador vuelve a
        // analizar solo (vigila la carpeta Rotations).
        void OpenRotations()
        {
            RotationEditor.ShowSingle(normalIcon);
        }

        static void OpenFolder(string folder)
        {
            if (folder != null && Directory.Exists(folder)) Process.Start("explorer.exe", "\"" + folder + "\"");
        }

        void ShowWindow()
        {
            window.Show();
            if (window.WindowState == FormWindowState.Minimized) window.WindowState = FormWindowState.Normal;
            window.Activate();
        }

        void Exit()
        {
            analyzer.Stop();
            tray.Visible = false;
            window.AllowClose = true;
            window.Close();
            ExitThread();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                analyzer.Dispose();
                tray.Dispose();
                window.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
