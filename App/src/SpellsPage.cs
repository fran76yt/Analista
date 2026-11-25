// Pestaña "Hechizos y efectos": las dos tablas de la rotación (hechizos que
// se pueden pedir en las reglas y efectos tuyos que pueden mirar las
// condiciones) y el añadirlos desde el último registro de tu clase.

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

        static readonly EntryColumn[] AuraColumns =
        {
            new EntryColumn("name", "Nombre", EntryField.Text, 170),
            new EntryColumn("ids", "IDs", EntryField.Ids, 200),
            new EntryColumn("simc", "Nombres en SimulationCraft", EntryField.Names, 190),
        };

        public event Action Changed;

        readonly EntryGrid spells = new EntryGrid("Hechizos (los que pueden pedir las reglas)", "hechizo", SpellColumns);
        readonly EntryGrid auras = new EntryGrid("Efectos tuyos (los que pueden mirar las condiciones)", "efecto", AuraColumns);
        RotationDocument doc;

        public SpellsPage()
        {
            var split = new SplitContainer { Dock = DockStyle.Fill, Orientation = Orientation.Horizontal, SplitterDistance = 300 };
            spells.Dock = DockStyle.Fill;
            auras.Dock = DockStyle.Fill;
            split.Panel1.Controls.Add(spells);
            split.Panel2.Controls.Add(auras);
            split.Panel1.Padding = new Padding(EditorStyle.Margin, 6, EditorStyle.Margin, 4);
            split.Panel2.Padding = new Padding(EditorStyle.Margin, 6, EditorStyle.Margin, 4);
            Controls.Add(split);
            spells.Changed += Raise;
            auras.Changed += Raise;
            spells.UsageCount = key => CountRules(r => Rule.Cast(r) == key);
            auras.UsageCount = key => CountRules(r => Rule.When(r).ContainsValue(key));
            spells.AddFromLogClicked += () => AddFromLog(spells, "spells", "Añadir hechizos");
            auras.AddFromLogClicked += () => AddFromLog(auras, "auras", "Añadir efectos");
        }

        public void Show(RotationDocument document)
        {
            doc = document;
            spells.Show(() => doc.Spells);
            auras.Show(() => doc.Auras);
        }

        int CountRules(Predicate<Dictionary<string, object>> uses)
        {
            int n = 0;
            if (doc != null) foreach (object r in doc.Rules) if (uses(Json.Obj(r))) n++;
            return n;
        }

        // Pide al analizador los hechizos o efectos del último registro de la
        // clase de la rotación y deja elegir cuáles añadir.
        void AddFromLog(EntryGrid grid, string field, string title)
        {
            if (doc == null) return;
            Cursor = Cursors.WaitCursor;
            RotationTool.Run("spells", null, new Dictionary<string, object> { { "class", doc.Class } }, result =>
            {
                Cursor = Cursors.Default;
                if (!result.Ok) { MessageBox.Show(this, result.Error, EditorStyle.Title, MessageBoxButtons.OK, MessageBoxIcon.Information); return; }
                var entries = LoggedEntry.ListFrom(Json.Get(result.Data, field));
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
