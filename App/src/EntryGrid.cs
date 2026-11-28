// Una tabla de hechizos, efectos o talentos de la rotación ("spells", "auras"
// o "talents"), editable como una hoja de cálculo: una fila por entrada y una
// columna por campo. Sirve para todas con distintas columnas (EntryColumn).
//
// La clave de cada entrada no se edita (las reglas la usan); una entrada
// nueva la recibe a partir de su nombre. Las listas de números (IDs) y de
// nombres (SimulationCraft) se escriben separadas por comas.

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Windows.Forms;

namespace Analista.App
{
    enum EntryField { Text, Ids, Seconds, Flag, Names }

    sealed class EntryColumn
    {
        public string Field;
        public string Header;
        public EntryField Kind;
        public int Width;

        public EntryColumn(string field, string header, EntryField kind, int width)
        {
            Field = field;
            Header = header;
            Kind = kind;
            Width = width;
        }
    }

    sealed class EntryGrid : Panel
    {
        const string KeyColumn = "__key";

        public event Action Changed;
        public event Action AddFromLogClicked;
        public Func<string, int> UsageCount;        // reglas que usan esa clave

        readonly EntryColumn[] columns;
        readonly DataGridView grid = new DataGridView();
        readonly string noun;
        Func<Dictionary<string, object>> map;
        bool loading;

        public EntryGrid(string title, string noun, EntryColumn[] columns, string addFromText)
        {
            this.columns = columns;
            this.noun = noun;
            var caption = new Label { Text = title, Font = EditorStyle.Bold, AutoSize = true, Location = new Point(0, 4) };
            var fromLog = new Button { Text = addFromText, Width = 220, Height = EditorStyle.ButtonHeight };
            var addEmpty = new Button { Text = "Añadir vacío", Width = 100, Height = EditorStyle.ButtonHeight };
            var remove = new Button { Text = "Quitar", Width = 80, Height = EditorStyle.ButtonHeight };
            var buttons = new FlowLayoutPanel { Dock = DockStyle.Bottom, Height = EditorStyle.ButtonHeight + 8, FlowDirection = FlowDirection.LeftToRight };
            buttons.Controls.AddRange(new Control[] { fromLog, addEmpty, remove });
            var top = new Panel { Dock = DockStyle.Top, Height = 24 };
            top.Controls.Add(caption);
            BuildGrid();
            Controls.Add(grid);
            Controls.Add(buttons);
            Controls.Add(top);
            fromLog.Click += (s, e) => { var h = AddFromLogClicked; if (h != null) h(); };
            addEmpty.Click += (s, e) => AddEntry("Nuevo " + noun, new List<object>());
            remove.Click += (s, e) => RemoveSelected();
        }

        void BuildGrid()
        {
            grid.Dock = DockStyle.Fill;
            grid.AllowUserToAddRows = false;
            grid.AllowUserToDeleteRows = false;
            grid.RowHeadersVisible = false;
            grid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            grid.BackgroundColor = SystemColors.Window;
            grid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.None;
            grid.Columns.Add(new DataGridViewTextBoxColumn { Name = KeyColumn, HeaderText = "Clave", ReadOnly = true, Width = 110, DefaultCellStyle = { ForeColor = EditorStyle.Muted } });
            foreach (var c in columns)
            {
                DataGridViewColumn col = c.Kind == EntryField.Flag ? (DataGridViewColumn)new DataGridViewCheckBoxColumn() : new DataGridViewTextBoxColumn();
                col.Name = c.Field;
                col.HeaderText = c.Header;
                col.Width = c.Width;
                grid.Columns.Add(col);
            }
            grid.CurrentCellDirtyStateChanged += (s, e) =>
            {
                // Las casillas se apuntan al marcarlas, no al salir de la celda.
                if (grid.IsCurrentCellDirty && grid.CurrentCell is DataGridViewCheckBoxCell) grid.CommitEdit(DataGridViewDataErrorContexts.Commit);
            };
            grid.CellValueChanged += (s, e) => { if (!loading && e.RowIndex >= 0) WriteRow(grid.Rows[e.RowIndex]); };
        }

        public void Show(Func<Dictionary<string, object>> source)
        {
            map = source;
            loading = true;
            grid.Rows.Clear();
            foreach (var kv in map()) AddRowFor(kv.Key, Json.Obj(kv.Value));
            loading = false;
        }

        int AddRowFor(string key, Dictionary<string, object> entry)
        {
            int i = grid.Rows.Add();
            var row = grid.Rows[i];
            row.Cells[KeyColumn].Value = key;
            foreach (var c in columns) row.Cells[c.Field].Value = Display(c.Kind, Json.Get(entry, c.Field));
            return i;
        }

        // ------------------------------------------------------------------
        // Del archivo a la celda y vuelta
        // ------------------------------------------------------------------

        static object Display(EntryField kind, object value)
        {
            switch (kind)
            {
                case EntryField.Flag: return value is bool && (bool)value;
                case EntryField.Ids:
                case EntryField.Names:
                    var parts = new List<string>();
                    foreach (object v in Json.List(value)) parts.Add(Convert.ToString(v, CultureInfo.InvariantCulture));
                    return string.Join(", ", parts);
                case EntryField.Seconds:
                    return value == null ? "" : ConditionSchema.FormatNumber(Convert.ToDouble(value));
                default:
                    return value == null ? "" : value.ToString();
            }
        }

        static object Parse(EntryField kind, object cell)
        {
            string text = cell == null ? "" : cell.ToString().Trim();
            switch (kind)
            {
                case EntryField.Flag: return cell is bool && (bool)cell;
                case EntryField.Ids: return ParseIds(text);
                case EntryField.Names: return ParseNames(text);
                case EntryField.Seconds:
                    double n;
                    return double.TryParse(text.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out n) && n > 0 ? Json.Number(n) : null;
                default: return text;
            }
        }

        static List<object> ParseIds(string text)
        {
            var ids = new List<object>();
            foreach (string part in text.Split(new[] { ',', ' ', ';' }, StringSplitOptions.RemoveEmptyEntries))
            {
                int id;
                if (int.TryParse(part, out id) && id > 0) ids.Add(id);
            }
            return ids;
        }

        static object ParseNames(string text)
        {
            var names = new List<object>();
            foreach (string part in text.Split(new[] { ',', ' ', ';' }, StringSplitOptions.RemoveEmptyEntries)) names.Add(part.ToLowerInvariant());
            return names.Count > 0 ? names : null;
        }

        void WriteRow(DataGridViewRow row)
        {
            string key = row.Cells[KeyColumn].Value as string;
            var entry = Json.Obj(Json.Get(map(), key));
            if (entry == null) return;
            foreach (var c in columns)
            {
                object value = Parse(c.Kind, row.Cells[c.Field].Value);
                if (c.Kind == EntryField.Ids) entry[c.Field] = value;      // siempre: sin IDs es un error que se debe ver
                else Json.Set(entry, c.Field, value);
            }
            Raise();
        }

        // ------------------------------------------------------------------
        // Añadir y quitar
        // ------------------------------------------------------------------

        // Añade una entrada, o si ya hay una con ese nombre le suma los IDs
        // nuevos (un rango que no estaba). Devuelve su clave.
        public string AddEntry(string name, List<object> ids)
        {
            var all = map();
            foreach (var kv in all)
            {
                var existing = Json.Obj(kv.Value);
                if (Json.Str(existing, "name") != name) continue;
                var list = Json.List(Json.Get(existing, "ids"));
                foreach (object id in ids) if (!list.Contains(id)) list.Add(id);
                existing["ids"] = list;
                Show(map);
                Raise();
                return kv.Key;
            }
            string key = RotationDocument.KeyFor(name, all.Keys);
            all[key] = new Dictionary<string, object> { { "name", name }, { "ids", ids } };
            Show(map);
            SelectKey(key);
            Raise();
            return key;
        }

        void SelectKey(string key)
        {
            foreach (DataGridViewRow row in grid.Rows)
            {
                if ((row.Cells[KeyColumn].Value as string) != key) continue;
                row.Selected = true;
                grid.CurrentCell = row.Cells[columns[0].Field];
                grid.FirstDisplayedScrollingRowIndex = row.Index;
            }
        }

        void RemoveSelected()
        {
            if (grid.CurrentRow == null) return;
            string key = grid.CurrentRow.Cells[KeyColumn].Value as string;
            int uses = UsageCount != null ? UsageCount(key) : 0;
            if (uses > 0)
            {
                string question = string.Format("Lo usan {0} {1}. Si lo quitas, esas reglas darán error hasta que elijas otro {2}. ¿Quitarlo?",
                    uses, uses == 1 ? "regla" : "reglas", noun);
                if (MessageBox.Show(this, question, EditorStyle.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
            }
            map().Remove(key);
            Show(map);
            Raise();
        }

        void Raise()
        {
            var h = Changed;
            if (h != null) h();
        }
    }
}
