// Importar una lista de SimulationCraft.
//
// Se pega el texto, se convierte (orden "import-simc" del analizador, con
// los hechizos y efectos de la rotación abierta) y antes de usarla se ve qué
// se ha hecho con cada línea: cuántas reglas salen, cuáles quedan
// desactivadas porque algo no tiene equivalente y qué se omite. Solo al
// aceptar se sustituye la lista de prioridades (y aun así no se guarda
// hasta pulsar Guardar en el editor).

using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;

namespace Analista.App
{
    sealed class ImportDialog : Form
    {
        readonly Dictionary<string, object> rotation;
        readonly TextBox input = new TextBox { Multiline = true, ScrollBars = ScrollBars.Both, WordWrap = false, Font = new Font("Consolas", 9f) };
        readonly ListView lines = new ListView { View = View.Details, FullRowSelect = true, HeaderStyle = ColumnHeaderStyle.Nonclickable };
        readonly Label summary = new Label { AutoSize = false, Height = 36, Dock = DockStyle.Top, ForeColor = EditorStyle.Muted, Padding = new Padding(0, 4, 0, 0) };
        readonly Button convert = new Button { Text = "Convertir", Width = 110, Height = EditorStyle.ButtonHeight };
        readonly Button accept = new Button { Text = "Sustituir la lista de prioridades", Width = 220, Height = EditorStyle.ButtonHeight, Enabled = false };

        public List<object> Priority { get; private set; }

        public ImportDialog(Dictionary<string, object> rotation)
        {
            this.rotation = rotation;
            Text = "Importar de SimulationCraft";
            Font = EditorStyle.Normal;
            ClientSize = new Size(820, 600);
            MinimumSize = new Size(600, 450);
            StartPosition = FormStartPosition.CenterParent;
            ShowInTaskbar = false;
            ShowIcon = false;
            MinimizeBox = false;
            Build();
            convert.Click += (s, e) => Convert();
            input.TextChanged += (s, e) => { accept.Enabled = false; };
        }

        void Build()
        {
            var help = new Label { Text = EditorStyle.SimcHelp, Dock = DockStyle.Top, Height = 64, Padding = new Padding(2, 4, 2, 0) };
            input.Dock = DockStyle.Fill;
            var top = new Panel { Dock = DockStyle.Fill };
            top.Controls.Add(input);
            top.Controls.Add(help);

            lines.Columns.Add("Línea de SimulationCraft", 430);
            lines.Columns.Add("Qué se hace", 340);
            lines.Dock = DockStyle.Fill;
            var bottom = new Panel { Dock = DockStyle.Fill };
            bottom.Controls.Add(lines);
            bottom.Controls.Add(summary);

            var split = new SplitContainer { Dock = DockStyle.Fill, Orientation = Orientation.Horizontal, SplitterDistance = 230 };
            split.Panel1.Controls.Add(top);
            split.Panel2.Controls.Add(bottom);
            split.Padding = new Padding(EditorStyle.Margin, EditorStyle.Margin, EditorStyle.Margin, 0);

            var cancel = new Button { Text = "Cancelar", DialogResult = DialogResult.Cancel, Width = 100, Height = EditorStyle.ButtonHeight };
            accept.DialogResult = DialogResult.OK;
            var buttons = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = 44, FlowDirection = FlowDirection.RightToLeft, Padding = new Padding(8) };
            buttons.Controls.AddRange(new Control[] { cancel, accept, convert });
            Controls.Add(split);
            Controls.Add(buttons);
            CancelButton = cancel;
        }

        void Convert()
        {
            convert.Enabled = false;
            summary.Text = "Convirtiendo…";
            var request = new Dictionary<string, object> { { "rotation", rotation }, { "text", input.Text } };
            RotationTool.Run("import-simc", null, request, ShowResult);
        }

        void ShowResult(ToolResult result)
        {
            convert.Enabled = true;
            lines.Items.Clear();
            if (!result.Ok)
            {
                summary.Text = result.Error;
                summary.ForeColor = EditorStyle.Bad;
                return;
            }
            Priority = Json.List(Json.Get(result.Data, "priority"));
            foreach (object item in Json.List(Json.Get(result.Data, "lines")))
            {
                var d = Json.Obj(item);
                string what = Json.Str(d, "result") ?? "";
                var row = new ListViewItem(new[] { Json.Str(d, "simc"), what });
                if (what.Contains("desactivada")) row.ForeColor = EditorStyle.OffTag;
                else if (what.StartsWith("se omite")) row.ForeColor = EditorStyle.Muted;
                lines.Items.Add(row);
            }
            summary.ForeColor = EditorStyle.Muted;
            summary.Text = Summary(Priority);
            accept.Enabled = Priority.Count > 0;
        }

        static string Summary(List<object> priority)
        {
            int off = 0;
            foreach (object r in priority) if (Rule.IsOff(Json.Obj(r))) off++;
            string text = string.Format("Salen {0} reglas", priority.Count);
            if (off > 0) text += string.Format(", {0} desactivadas: revísalas en el editor (la nota de cada una dice qué falta)", off);
            return text + ". Lo que había se sustituye, pero no se guarda hasta que pulses Guardar.";
        }
    }
}
