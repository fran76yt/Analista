// Pestaña "Hechizos y efectos": las tablas de la rotación (hechizos que se
// pueden pedir en las reglas, y efectos tuyos y talentos que pueden mirar las
// condiciones) y el añadirlos sin saberse los IDs: hechizos y efectos desde
// el último registro de tu clase, talentos desde los que ha apuntado el addon.

using System;
using System.Collections.Generic;
using System.Windows.Forms;

namespace Analista.App
{
    sealed class SpellsPage : Panel
    {
        static readonly EntryColumn[] SpellColumns =
        {
            new EntryColumn("name", "Nombre", EntryField.Text, 170),
            new EntryColumn("ids", "IDs (todos los rangos)", EntryField.Ids, 200),
            new EntryColumn("duration", "Dura (s)", EntryField.Seconds, 70),
            new EntryColumn("cooldown", "Reutilización (s)", EntryField.Seconds, 110),
            new EntryColumn("auto", "Se repite solo", EntryField.Flag, 90),
            new EntryColumn("simc", "Nombres en SimulationCraft", EntryField.Names, 190),
        };

        // Efectos y talentos tienen los mismos campos.
        static readonly EntryColumn[] NamedColumns =
        {
            new EntryColumn("name", "Nombre", EntryField.Text, 150),
            new EntryColumn("ids", "IDs", EntryField.Ids, 110),
            new EntryColumn("simc", "Nombres en SimulationCraft", EntryField.Names, 160),
        };

        const string FromLog = "Añadir desde mi último registro…";

        public event Action Changed;

        readonly EntryGrid spells = new EntryGrid("Hechizos (los que pueden pedir las reglas)", "hechizo", SpellColumns, FromLog);
        readonly EntryGrid auras = new EntryGrid("Efectos tuyos (para las condiciones)", "efecto", NamedColumns, FromLog);
        readonly EntryGrid talents = new EntryGrid("Talentos (para las condiciones)", "talento", NamedColumns, "Añadir de mis talentos…");
        RotationDocument doc;

        public SpellsPage()
        {
            // Arriba los hechizos; abajo, efectos y talentos uno al lado del otro.
            var split = new SplitContainer { Dock = DockStyle.Fill, Orientation = Orientation.Horizontal, SplitterDistance = 300 };
            var bottom = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1 };
            bottom.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
            bottom.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
            Place(split.Panel1, spells);
            bottom.Controls.Add(Padded(auras), 0, 0);
            bottom.Controls.Add(Padded(talents), 1, 0);
            split.Panel2.Controls.Add(bottom);
            Controls.Add(split);
            foreach (var grid in new[] { spells, auras, talents }) grid.Changed += Raise;
            spells.UsageCount = key => CountRules(r => Rule.Cast(r) == key);
            auras.UsageCount = key => CountRules(r => Rule.When(r).ContainsValue(key));
            talents.UsageCount = key => CountRules(r => Rule.When(r).ContainsValue(key));
            spells.AddFromLogClicked += () => AddFromLog(spells, "spells", "Añadir hechizos");
            auras.AddFromLogClicked += () => AddFromLog(auras, "auras", "Añadir efectos");
            talents.AddFromLogClicked += () => AddFromLog(talents, "talents", "Añadir talentos");
        }

        static readonly Padding GridPadding = new Padding(EditorStyle.Margin, 6, EditorStyle.Margin, 4);

        static void Place(SplitterPanel panel, EntryGrid grid)
        {
            grid.Dock = DockStyle.Fill;
            panel.Padding = GridPadding;
            panel.Controls.Add(grid);
        }

        static Panel Padded(EntryGrid grid)
        {
            var panel = new Panel { Dock = DockStyle.Fill, Padding = GridPadding, Margin = Padding.Empty };
            grid.Dock = DockStyle.Fill;
            panel.Controls.Add(grid);
            return panel;
        }

        public void Show(RotationDocument document)
        {
            doc = document;
            spells.Show(() => doc.Spells);
            auras.Show(() => doc.Auras);
            talents.Show(() => doc.Talents);
        }

        int CountRules(Predicate<Dictionary<string, object>> uses)
        {
            int n = 0;
            if (doc != null) foreach (object r in doc.Rules) if (uses(Json.Obj(r))) n++;
            return n;
        }

        // Pide al analizador los hechizos, efectos o talentos de tu último
        // personaje de la clase de la rotación y deja elegir cuáles añadir.
        void AddFromLog(EntryGrid grid, string field, string title)
        {
            if (doc == null) return;
            Cursor = Cursors.WaitCursor;
            RotationTool.Run("spells", null, new Dictionary<string, object> { { "class", doc.Class } }, result =>
            {
                Cursor = Cursors.Default;
                if (!result.Ok) { MessageBox.Show(this, result.Error, EditorStyle.Title, MessageBoxButtons.OK, MessageBoxIcon.Information); return; }
                var entries = LoggedEntry.ListFrom(Json.Get(result.Data, field));
                if (entries.Count == 0 && field == "talents")
                {
                    MessageBox.Show(this, "Aún no hay talentos apuntados. El addon los apunta al entrar en el juego; WoW los guarda al hacer /reload o salir.",
                        EditorStyle.Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                string source = string.Format("De {0}, en {1}.", Json.Str(result.Data, "character"), Json.Str(result.Data, "log"));
                using (var dialog = new PickEntriesDialog(title, source, entries))
                {
                    if (dialog.ShowDialog(this) != DialogResult.OK) return;
                    foreach (var e in dialog.Selected) grid.AddEntry(e.Name, e.Ids);
                }
            });
        }

        void Raise()
        {
            var h = Changed;
            if (h != null) h();
        }
    }
}
