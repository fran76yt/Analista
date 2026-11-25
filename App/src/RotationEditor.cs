// Editor visual de rotaciones: la ventana y su disposición.
//
//   ┌──────────────────────────────────────────────────────────────────┐
//   │ Rotaciones  [Bruja aflicción ▾] [Nueva…]           Abrir carpeta │ cabecera
//   │ Nombre [...........]  Parche [.......]  Clase: Brujo              │
//   ├─[Prioridades]─[Hechizos y efectos]─[Probar]──────────────────────┤
//   │ ┌ 1 Descarga de las Sombras ───┐  Hechizo [..........] [x] activa│
//   │ │   cuando tienes Trance...    │  Grupo [.....]                   │
//   │ ├ 2 Maldición de los... grupo  │  Cuándo toca: filas de condición │
//   │ └ ...                          ┘  Consejo / Nota                  │
//   │ [▲] [▼] [Añadir] [Duplicar] [Quitar]                             │
//   ├──────────────────────────────────────────────────────────────────┤
//   │ ✓ Sin errores    [Importar de SimulationCraft…] [Probar] [Deshacer] [Guardar] │
//   └──────────────────────────────────────────────────────────────────┘
//
// Aquí solo se construye la ventana; lo que hace cada botón está en
// RotationEditorActions.cs. Lo que se edita es un RotationDocument; leer,
// comprobar, guardar, importar y probar se pide al analizador (RotationTool).

using System;
using System.Drawing;
using System.Windows.Forms;

namespace Analista.App
{
    sealed partial class RotationEditor : Form
    {
        static RotationEditor open;

        readonly ComboBox fileCombo = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Width = 260 };
        readonly Button newButton = new Button { Text = "Nueva…", Width = 80, Height = 26 };
        readonly LinkLabel folderLink = new LinkLabel { Text = "Abrir la carpeta", AutoSize = true, LinkColor = EditorStyle.HeaderText };
        readonly TextBox nameBox = new TextBox { Width = 240 };
        readonly TextBox patchBox = new TextBox { Width = 160 };
        readonly Label classLabel = new Label { AutoSize = true };
        readonly TabControl tabs = new TabControl { Dock = DockStyle.Fill };
        readonly TabPage rulesTab = new TabPage("Prioridades");
        readonly TabPage spellsTab = new TabPage("Hechizos y efectos");
        readonly TabPage tryTab = new TabPage("Probar");
        readonly RuleList ruleList = new RuleList { Dock = DockStyle.Fill };
        readonly Panel editorHost = new Panel { Dock = DockStyle.Right, Width = 490, AutoScroll = true };
        readonly SpellsPage spellsPage = new SpellsPage { Dock = DockStyle.Fill };
        readonly TryPage tryPage = new TryPage { Dock = DockStyle.Fill };
        readonly Label statusLabel = new Label { AutoSize = false, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true };
        readonly Button importButton = new Button { Text = "Importar de SimulationCraft…", Width = 200, Height = EditorStyle.ButtonHeight };
        readonly Button tryButton = new Button { Text = "Probar", Width = 90, Height = EditorStyle.ButtonHeight };
        readonly Button revertButton = new Button { Text = "Deshacer cambios", Width = 120, Height = EditorStyle.ButtonHeight };
        readonly Button saveButton = new Button { Text = "Guardar", Width = 90, Height = EditorStyle.ButtonHeight };
        readonly Button upButton = new Button { Text = "▲ Subir", Width = 80, Height = EditorStyle.ButtonHeight };
        readonly Button downButton = new Button { Text = "▼ Bajar", Width = 80, Height = EditorStyle.ButtonHeight };
        readonly Button addButton = new Button { Text = "Añadir", Width = 80, Height = EditorStyle.ButtonHeight };
        readonly Button duplicateButton = new Button { Text = "Duplicar", Width = 80, Height = EditorStyle.ButtonHeight };
        readonly Button removeButton = new Button { Text = "Quitar", Width = 80, Height = EditorStyle.ButtonHeight };
        readonly Timer validateTimer = new Timer { Interval = EditorStyle.ValidateDelayMs };

        // Una sola ventana del editor: si ya está abierta, se trae delante.
        public static void ShowSingle(Icon icon)
        {
            if (open == null || open.IsDisposed) open = new RotationEditor(icon);
            if (open.WindowState == FormWindowState.Minimized) open.WindowState = FormWindowState.Normal;
            open.Show();
            open.Activate();
        }

        RotationEditor(Icon icon)
        {
            Text = EditorStyle.Title;
            Icon = icon;
            Font = EditorStyle.Normal;
            ClientSize = new Size(1040, 700);
            MinimumSize = new Size(900, 560);
            StartPosition = FormStartPosition.CenterScreen;
            BuildTabs();
            Controls.Add(tabs);
            Controls.Add(BuildInfoRow());
            Controls.Add(BuildHeader());
            Controls.Add(BuildStatusBar());
            WireActions();
            SetEditable(false);
            SetStatus("Cargando…", false);
        }

        Control BuildHeader()
        {
            var header = new Panel { Dock = DockStyle.Top, Height = 52, BackColor = EditorStyle.HeaderBack };
            var title = new Label { Text = "Rotaciones", ForeColor = EditorStyle.HeaderText, Font = new Font("Segoe UI", 14f, FontStyle.Bold), AutoSize = true, Location = new Point(EditorStyle.Margin, 11) };
            fileCombo.Location = new Point(150, 15);
            newButton.Location = new Point(420, 14);
            // Sobre la cabecera oscura, el botón con su fondo normal.
            newButton.BackColor = SystemColors.Control;
            newButton.UseVisualStyleBackColor = true;
            header.Controls.AddRange(new Control[] { title, fileCombo, newButton, folderLink });
            // El enlace, siempre pegado a la derecha (la cabecera cambia de ancho).
            header.Resize += (s, e) => folderLink.Location = new Point(header.Width - folderLink.Width - EditorStyle.Margin, 19);
            return header;
        }

        Control BuildInfoRow()
        {
            var row = new FlowLayoutPanel { Dock = DockStyle.Top, Height = 38, Padding = new Padding(EditorStyle.Margin - 3, 7, 0, 0), WrapContents = false };
            row.Controls.Add(InlineLabel("Nombre"));
            row.Controls.Add(nameBox);
            row.Controls.Add(InlineLabel("    Parche"));
            row.Controls.Add(patchBox);
            row.Controls.Add(InlineLabel("    Clase:"));
            classLabel.Margin = new Padding(0, 5, 0, 0);
            classLabel.Font = EditorStyle.Bold;
            row.Controls.Add(classLabel);
            return row;
        }

        static Label InlineLabel(string text)
        {
            return new Label { Text = text, AutoSize = true, Margin = new Padding(0, 5, 4, 0) };
        }

        void BuildTabs()
        {
            var ruleButtons = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = EditorStyle.ButtonHeight + 10, Padding = new Padding(2, 4, 0, 0) };
            ruleButtons.Controls.AddRange(new Control[] { upButton, downButton, addButton, duplicateButton, removeButton });
            var hint = new Label
            {
                Dock = DockStyle.Top, Height = 34, ForeColor = EditorStyle.Muted, Padding = new Padding(2, 4, 0, 0),
                Text = "De arriba abajo: en cada momento tocaba la primera regla que se cumple. Arrastra una tarjeta para cambiar su prioridad.",
            };
            var left = new Panel { Dock = DockStyle.Fill, Padding = new Padding(EditorStyle.Margin, 4, 4, 4) };
            left.Controls.Add(ruleList);
            left.Controls.Add(ruleButtons);
            left.Controls.Add(hint);
            rulesTab.Controls.Add(left);
            rulesTab.Controls.Add(editorHost);
            spellsTab.Controls.Add(spellsPage);
            tryTab.Controls.Add(tryPage);
            tabs.TabPages.AddRange(new[] { rulesTab, spellsTab, tryTab });
        }

        Control BuildStatusBar()
        {
            var bar = new Panel { Dock = DockStyle.Bottom, Height = 46, Padding = new Padding(EditorStyle.Margin, 8, EditorStyle.Margin, 8) };
            var buttons = new FlowLayoutPanel { Dock = DockStyle.Right, Width = 540, FlowDirection = FlowDirection.RightToLeft, WrapContents = false };
            buttons.Controls.AddRange(new Control[] { saveButton, revertButton, tryButton, importButton });
            bar.Controls.Add(statusLabel);
            bar.Controls.Add(buttons);
            return bar;
        }

        // Sin rotación cargada (o mientras carga), nada se puede tocar.
        void SetEditable(bool on)
        {
            foreach (Control c in new Control[] { nameBox, patchBox, tabs, importButton, tryButton, revertButton, saveButton })
            {
                c.Enabled = on;
            }
        }

        void SetStatus(string text, bool bad)
        {
            statusLabel.Text = text;
            statusLabel.ForeColor = bad ? EditorStyle.Bad : EditorStyle.Ok;
        }
    }
}
