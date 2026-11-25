// Pestaña "Probar": analiza tu último registro con la rotación tal y como
// está en el editor y con la guardada, y enseña, de cada jefe, el
// porcentaje de aciertos con las dos y los fallos que más se repiten con la
// nueva. Así se ve si un cambio tiene sentido antes de guardarlo.

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;

namespace Analista.App
{
    sealed class TryPage : Panel
    {
        readonly Label info = new Label
        {
            Dock = DockStyle.Top, Height = 40, Padding = new Padding(EditorStyle.Margin, 8, EditorStyle.Margin, 0),
            Text = "Pulsa Probar para analizar tu último registro con la rotación tal y como está ahora, sin guardarla.",
        };
        readonly ListView fights = new ListView { View = View.Details, FullRowSelect = true, HeaderStyle = ColumnHeaderStyle.Nonclickable, Dock = DockStyle.Fill, ShowItemToolTips = true };

        public TryPage()
        {
            fights.Columns.Add("Jefe", 190);
            fights.Columns.Add("Guardada", 80, HorizontalAlignment.Right);
            fights.Columns.Add("Con los cambios", 110, HorizontalAlignment.Right);
            fights.Columns.Add("Decisiones", 80, HorizontalAlignment.Right);
            fights.Columns.Add("Fallos que más se repiten (con los cambios)", 480);
            var host = new Panel { Dock = DockStyle.Fill, Padding = new Padding(EditorStyle.Margin, 0, EditorStyle.Margin, EditorStyle.Margin) };
            host.Controls.Add(fights);
            Controls.Add(host);
            Controls.Add(info);
        }

        public void ShowRunning()
        {
            info.ForeColor = SystemColors.ControlText;
            info.Text = "Analizando tu último registro…";
            fights.Items.Clear();
        }

        public void ShowResult(ToolResult result)
        {
            fights.Items.Clear();
            if (!result.Ok)
            {
                info.ForeColor = EditorStyle.Bad;
                info.Text = result.Error;
                return;
            }
            info.ForeColor = SystemColors.ControlText;
            info.Text = string.Format("{0}, registro {1}. Solo se juzgan los jefes con al menos unas pocas pulsaciones de la rotación.",
                Json.Str(result.Data, "character"), Json.Str(result.Data, "log"));
            foreach (object item in Json.List(Json.Get(result.Data, "fights"))) fights.Items.Add(RowFor(Json.Obj(item)));
        }

        static ListViewItem RowFor(Dictionary<string, object> f)
        {
            double? before = Json.Num(f, "before");
            double? after = Json.Num(f, "after");
            var mistakes = new List<string>();
            foreach (object m in Json.List(Json.Get(f, "mistakes"))) mistakes.Add(m.ToString());
            var row = new ListViewItem(new[]
            {
                Json.Str(f, "boss"), Percent(before), Percent(after),
                after.HasValue ? ((int)(Json.Num(f, "decisions") ?? 0)).ToString() : "",
                after.HasValue ? string.Join(" · ", mistakes) : "pocas pulsaciones para juzgar",
            });
            row.UseItemStyleForSubItems = false;
            row.ToolTipText = string.Join(Environment.NewLine, mistakes);   // la columna de fallos no cabe entera
            if (before.HasValue && after.HasValue && Math.Abs(after.Value - before.Value) >= 0.5)
            {
                row.SubItems[2].ForeColor = after.Value > before.Value ? EditorStyle.Ok : EditorStyle.Bad;
                row.SubItems[2].Font = EditorStyle.Bold;
            }
            if (!after.HasValue) row.SubItems[4].ForeColor = EditorStyle.Muted;
            return row;
        }

        static string Percent(double? p)
        {
            return p.HasValue ? Math.Round(p.Value) + " %" : "—";
        }
    }
}
