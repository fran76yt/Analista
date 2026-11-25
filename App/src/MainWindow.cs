// Ventana de la aplicación: qué está haciendo el analizador y lo último que
// ha analizado, para saber que está ahí y que funciona.
//
//   ┌───────────────────────────────────────────────────────────┐
//   │ [icono] Analista                                      │ cabecera
//   │         ● Vigilando los registros de combate              │
//   ├───────────────────────────────────────────────────────────┤
//   │ Registros: C:\...\_forever_\Logs                          │
//   │ Último análisis: 25/11 12:30 (2 registros)                │
//   │ Últimas visitas                                           │
//   │  Personaje | Mazmorra | Fecha | Jefes | Por mejorar       │
//   │ En el juego: /reload y /analista                          │
//   │ Actividad                                                 │
//   │ [Pausar] [Analizar] [Registros] [Rotaciones] [x] Windows  │
//   └───────────────────────────────────────────────────────────┘
//
// No decide nada: avisa con eventos de lo que pulsa el usuario y TrayApp
// hace el resto. Al cerrarla con la X se esconde (la aplicación sigue en la
// bandeja); solo se cierra de verdad al salir desde el menú.

using System;
using System.Drawing;
using System.Windows.Forms;

namespace Analista.App
{
    enum AppState { Starting, Watching, Analyzing, Paused, Error }

    sealed class MainWindow : Form
    {
        public event Action PauseClicked;
        public event Action AnalyzeClicked;
        public event Action OpenLogsClicked;
        public event Action OpenRotationsClicked;
        public event Action<bool> AutostartChanged;
        public event Action HiddenToTray;

        // TrayApp lo pone a true justo antes de salir de verdad.
        public bool AllowClose;

        static readonly Color HeaderBack = Color.FromArgb(20, 28, 52);
        static readonly Color HeaderText = Color.FromArgb(255, 232, 160);
        const int Margin16 = 16;
        const int ContentWidth = 648;
        const int ButtonWidth = 118;
        const int ButtonGap = 8;

        readonly Label stateLabel = new Label();
        readonly Label logsLabel = new Label();
        readonly Label lastLabel = new Label();
        readonly ListView runsList = new ListView();
        readonly TextBox activityBox = new TextBox();
        readonly Button pauseButton = new Button();
        readonly Button analyzeButton = new Button();
        readonly Button logsButton = new Button();
        readonly Button rotationsButton = new Button();
        readonly CheckBox autostartCheck = new CheckBox();
        bool updatingAutostart;

        public MainWindow(Icon icon)
        {
            Text = AppInfo.Name;
            Icon = icon;
            ClientSize = new Size(ContentWidth + 2 * Margin16, 520);
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            Font = new Font("Segoe UI", 9f);
            BuildHeader(icon);
            BuildBody();
            BuildButtons();
        }

        // ------------------------------------------------------------------
        // Construcción
        // ------------------------------------------------------------------

        void BuildHeader(Icon icon)
        {
            var header = new Panel { Dock = DockStyle.Top, Height = 76, BackColor = HeaderBack };
            var picture = new PictureBox
            {
                Image = new Icon(icon, 48, 48).ToBitmap(),
                SizeMode = PictureBoxSizeMode.Zoom,
                Bounds = new Rectangle(Margin16, 14, 48, 48),
            };
            var title = new Label
            {
                Text = AppInfo.Name,
                ForeColor = HeaderText,
                Font = new Font("Segoe UI", 16f, FontStyle.Bold),
                AutoSize = true,
                Location = new Point(76, 10),
            };
            stateLabel.AutoSize = true;
            stateLabel.Location = new Point(79, 46);
            stateLabel.Font = new Font("Segoe UI", 10f);
            header.Controls.AddRange(new Control[] { picture, title, stateLabel });
            Controls.Add(header);
        }

        Label Caption(string text, int y)
        {
            var l = new Label { Text = text, AutoSize = true, Location = new Point(Margin16, y), Font = new Font("Segoe UI", 9f, FontStyle.Bold) };
            Controls.Add(l);
            return l;
        }

        void BuildBody()
        {
            logsLabel.SetBounds(Margin16, 88, ContentWidth, 18);
            logsLabel.AutoEllipsis = true;
            lastLabel.SetBounds(Margin16, 108, ContentWidth, 18);
            Controls.Add(logsLabel);
            Controls.Add(lastLabel);

            Caption("Últimas visitas", 136);
            runsList.SetBounds(Margin16, 156, ContentWidth, 150);
            runsList.View = View.Details;
            runsList.FullRowSelect = true;
            runsList.HeaderStyle = ColumnHeaderStyle.Nonclickable;
            runsList.Columns.Add("Personaje", 110);
            runsList.Columns.Add("Mazmorra o banda", 290);
            runsList.Columns.Add("Fecha", 100);
            runsList.Columns.Add("Jefes", 55, HorizontalAlignment.Right);
            runsList.Columns.Add("Por mejorar", 85, HorizontalAlignment.Right);
            Controls.Add(runsList);

            var hint = new Label
            {
                Text = "En el juego: /reload y después /analista (o el botón del minimapa) para ver el informe.",
                ForeColor = SystemColors.GrayText,
                AutoSize = true,
                Location = new Point(Margin16, 312),
            };
            Controls.Add(hint);

            Caption("Actividad", 340);
            activityBox.SetBounds(Margin16, 360, ContentWidth, 104);
            activityBox.Multiline = true;
            activityBox.ReadOnly = true;
            activityBox.ScrollBars = ScrollBars.Vertical;
            activityBox.BackColor = SystemColors.Window;
            Controls.Add(activityBox);
        }

        Button AddButton(Button b, string text, int x, Action click)
        {
            b.Text = text;
            b.SetBounds(x, 476, ButtonWidth, 30);
            b.Click += (s, e) => { if (click != null) click(); };
            Controls.Add(b);
            return b;
        }

        void BuildButtons()
        {
            int step = ButtonWidth + ButtonGap;
            AddButton(pauseButton, "Pausar", Margin16, () => Raise(PauseClicked));
            AddButton(analyzeButton, "Analizar ahora", Margin16 + step, () => Raise(AnalyzeClicked));
            AddButton(logsButton, "Abrir registros", Margin16 + 2 * step, () => Raise(OpenLogsClicked));
            AddButton(rotationsButton, "Rotaciones", Margin16 + 3 * step, () => Raise(OpenRotationsClicked));
            autostartCheck.Text = "Arrancar con Windows";
            autostartCheck.AutoSize = true;
            autostartCheck.Location = new Point(Margin16 + 4 * step + 4, 482);
            autostartCheck.CheckedChanged += (s, e) =>
            {
                var h = AutostartChanged;
                if (!updatingAutostart && h != null) h(autostartCheck.Checked);
            };
            Controls.Add(autostartCheck);
        }

        static void Raise(Action a)
        {
            if (a != null) a();
        }

        // ------------------------------------------------------------------
        // Lo que cambia
        // ------------------------------------------------------------------

        public void SetState(AppState state, string text)
        {
            stateLabel.Text = "● " + text;
            stateLabel.ForeColor = StateColor(state);
            analyzeButton.Enabled = state == AppState.Watching || state == AppState.Analyzing;
        }

        static Color StateColor(AppState state)
        {
            switch (state)
            {
                case AppState.Watching: return Color.FromArgb(110, 220, 120);
                case AppState.Analyzing: return Color.FromArgb(120, 200, 255);
                case AppState.Paused: return Color.FromArgb(170, 170, 170);
                case AppState.Error: return Color.FromArgb(255, 110, 110);
                default: return Color.White;
            }
        }

        public void SetPaused(bool paused)
        {
            pauseButton.Text = paused ? "Reanudar" : "Pausar";
        }

        public void SetAutostart(bool on)
        {
            updatingAutostart = true;
            autostartCheck.Checked = on;
            updatingAutostart = false;
        }

        public void SetLogsFolder(string folder)
        {
            logsLabel.Text = "Registros de combate: " + folder;
        }

        public void ShowAnalysis(AnalyzerStatus status)
        {
            lastLabel.Text = string.Format("Último análisis: {0} ({1} {2})",
                Format.Stamp(status.Time), status.Files, status.Files == 1 ? "registro" : "registros");
            runsList.BeginUpdate();
            runsList.Items.Clear();
            foreach (var run in status.Recent)
            {
                var item = new ListViewItem(new[]
                {
                    run.Character, run.Zone, Format.Stamp(run.Stamp), run.Bosses.ToString(), run.Bad.ToString(),
                });
                runsList.Items.Add(item);
            }
            runsList.EndUpdate();
        }

        public void AddActivity(string text)
        {
            string line = DateTime.Now.ToString("HH:mm:ss") + "  " + text;
            var lines = activityBox.Lines;
            int keep = Math.Min(lines.Length, AppInfo.MaxActivityLines - 1);
            var next = new string[keep + 1];
            Array.Copy(lines, lines.Length - keep, next, 0, keep);
            next[keep] = line;
            activityBox.Lines = next;
            activityBox.SelectionStart = activityBox.TextLength;
            activityBox.ScrollToCaret();
        }

        // La X esconde la ventana: la aplicación sigue en la bandeja.
        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!AllowClose && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
                Raise(HiddenToTray);
                return;
            }
            base.OnFormClosing(e);
        }
    }
}
