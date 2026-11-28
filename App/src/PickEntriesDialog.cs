// Elegir hechizos o efectos de los que salen en tu último registro, para
// añadirlos a la rotación sin tener que saber sus IDs. La lista la da el
// analizador (orden "spells" de tool.js): nombre, IDs de los rangos usados y
// cuántas veces salen, de más a menos.

using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;

namespace Analista.App
{
    sealed class LoggedEntry
    {
        public string Name;
        public List<object> Ids;
        public int Count;
        public int Rank;        // talentos: rango puesto (y Max, el máximo); 0 en hechizos y efectos
        public int Max;

        public override string ToString()
        {
            var ids = new List<string>();
            foreach (object id in Ids) ids.Add(id.ToString());
            string amount = Rank > 0
                ? string.Format("rango {0}/{1}", Rank, Max)
                : string.Format("{0} {1}", Count, Count == 1 ? "vez" : "veces");
            return string.Format("{0}   ·   {1}   ·   ID {2}", Name, amount, string.Join(", ", ids));
        }

        public static List<LoggedEntry> ListFrom(object value)
        {
            var list = new List<LoggedEntry>();
            foreach (object item in Json.List(value))
            {
                var d = Json.Obj(item);
                list.Add(new LoggedEntry
                {
                    Name = Json.Str(d, "name"),
                    Ids = Json.List(Json.Get(d, "ids")),
                    Count = (int)(Json.Num(d, "count") ?? 0),
                    Rank = (int)(Json.Num(d, "rank") ?? 0),
                    Max = (int)(Json.Num(d, "max") ?? 0),
                });
            }
            return list;
        }
    }

    sealed class PickEntriesDialog : Form
    {
        readonly CheckedListBox list = new CheckedListBox { CheckOnClick = true, IntegralHeight = false };

        public PickEntriesDialog(string title, string source, List<LoggedEntry> entries)
        {
            Text = title;
            Font = EditorStyle.Normal;
            ClientSize = new Size(560, 440);
            StartPosition = FormStartPosition.CenterParent;
            MinimizeBox = false;
            MaximizeBox = false;
            ShowInTaskbar = false;
            ShowIcon = false;
            var info = new Label
            {
                Text = source + "\r\nMarca los que quieras añadir. Si ya hay uno con el mismo nombre, se le suman los rangos que falten.",
                Dock = DockStyle.Top, Height = 44, Padding = new Padding(4),
            };
            foreach (var e in entries) list.Items.Add(e);
            list.Dock = DockStyle.Fill;
            var ok = new Button { Text = "Añadir", DialogResult = DialogResult.OK, Width = 100, Height = EditorStyle.ButtonHeight };
            var cancel = new Button { Text = "Cancelar", DialogResult = DialogResult.Cancel, Width = 100, Height = EditorStyle.ButtonHeight };
            var buttons = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = 40, FlowDirection = FlowDirection.RightToLeft, Padding = new Padding(4) };
            buttons.Controls.AddRange(new Control[] { cancel, ok });
            Controls.Add(list);
            Controls.Add(buttons);
            Controls.Add(info);
            AcceptButton = ok;
            CancelButton = cancel;
        }

        public List<LoggedEntry> Selected
        {
            get
            {
                var chosen = new List<LoggedEntry>();
                foreach (object item in list.CheckedItems) chosen.Add((LoggedEntry)item);
                return chosen;
            }
        }
    }
}
