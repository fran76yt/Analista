// La regla elegida, para editarla: qué hechizo, si está activa, su grupo,
// sus condiciones (una fila cada una) y el consejo que sale cuando se falla.
// Cada cambio se escribe en la regla al momento y se avisa con Changed (el
// editor repinta su tarjeta y vuelve a comprobar la rotación).

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;

namespace Analista.App
{
    sealed class RuleEditor : Panel
    {
        const int FieldWidth = 450;

        public event Action Changed;

        readonly ConditionSchema schema;
        readonly ComboBox spellCombo = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly CheckBox activeCheck = new CheckBox { Text = "Regla activa", AutoSize = true };
        readonly ComboBox groupCombo = new ComboBox { DropDownStyle = ComboBoxStyle.DropDown };
        readonly FlowLayoutPanel conditions = new FlowLayoutPanel
        {
            FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true, BorderStyle = BorderStyle.FixedSingle,
        };
        readonly Button addCondition = new Button { Text = "+ Añadir condición" };
        readonly Label noConditions = new Label { Text = "Sin condiciones: toca siempre que llegue a esta regla.", AutoSize = true, ForeColor = EditorStyle.Muted };
        readonly TextBox whyBox = new TextBox { Multiline = true, ScrollBars = ScrollBars.Vertical };
        readonly TextBox noteBox = new TextBox { Multiline = true, ScrollBars = ScrollBars.Vertical, ForeColor = EditorStyle.Muted };
        RotationDocument doc;
        Dictionary<string, object> rule;
        bool loading;

        public RuleEditor(ConditionSchema schema)
        {
            this.schema = schema;
            Width = FieldWidth + 2 * EditorStyle.Margin;
            Build();
            Wire();
            Enabled = false;
        }

        // ------------------------------------------------------------------
        // Construcción
        // ------------------------------------------------------------------

        int Caption(string text, int y)
        {
            Controls.Add(new Label { Text = text, Font = EditorStyle.Bold, AutoSize = true, Location = new Point(EditorStyle.Margin, y) });
            return y + 20;
        }

        void Hint(string text, int y)
        {
            Controls.Add(new Label
            {
                Text = text, ForeColor = EditorStyle.Muted, Font = EditorStyle.Small,
                Location = new Point(EditorStyle.Margin, y), Size = new Size(FieldWidth, 30),
            });
        }

        void Build()
        {
            int x = EditorStyle.Margin;
            int y = Caption("Hechizo", 8);
            spellCombo.SetBounds(x, y, FieldWidth - 120, 24);
            activeCheck.Location = new Point(x + FieldWidth - 110, y + 3);
            y = Caption("Grupo", y + 36);
            groupCombo.SetBounds(x, y, 160, 24);
            Hint("Las reglas del mismo grupo valen lo mismo entre sí: si tocan varias a la vez, da igual cuál vaya primero.", y + 28);
            y = Caption("Cuándo toca (todas las condiciones a la vez)", y + 66);
            conditions.SetBounds(x, y, FieldWidth, 4 * ConditionRow.RowHeight + 8);
            noConditions.Location = new Point(x + 8, y + 10);
            addCondition.SetBounds(x, conditions.Bottom + 6, 150, EditorStyle.ButtonHeight);
            y = Caption("Consejo cuando se falla", addCondition.Bottom + 12);
            whyBox.SetBounds(x, y, FieldWidth, 54);
            y = Caption("Nota (solo para quien edita)", whyBox.Bottom + 10);
            noteBox.SetBounds(x, y, FieldWidth, 54);
            Controls.AddRange(new Control[] { spellCombo, activeCheck, groupCombo, noConditions, conditions, addCondition, whyBox, noteBox });
            noConditions.BringToFront();
        }

        void Wire()
        {
            spellCombo.SelectedIndexChanged += (s, e) => Write(() => { if (KeyedItem.KeyOf(spellCombo) != null) rule["cast"] = KeyedItem.KeyOf(spellCombo); });
            activeCheck.CheckedChanged += (s, e) => Write(() => Json.Set(rule, "off", !activeCheck.Checked));
            groupCombo.TextChanged += (s, e) => Write(() => Json.Set(rule, "group", groupCombo.Text.Trim()));
            whyBox.TextChanged += (s, e) => Write(() => Json.Set(rule, "why", whyBox.Text.Trim()));
            noteBox.TextChanged += (s, e) => Write(() => Json.Set(rule, "note", noteBox.Text.Trim()));
            addCondition.Click += (s, e) => AddCondition();
        }

        // ------------------------------------------------------------------
        // Enseñar una regla
        // ------------------------------------------------------------------

        public void Show(RotationDocument document, Dictionary<string, object> target)
        {
            doc = document;
            rule = target;
            Enabled = rule != null;
            loading = true;
            try
            {
                FillSpells();
                FillGroups();
                activeCheck.Checked = rule == null || !Rule.IsOff(rule);
                groupCombo.Text = rule == null ? "" : Rule.Group(rule);
                whyBox.Text = rule == null ? "" : Rule.Why(rule);
                noteBox.Text = rule == null ? "" : Rule.Note(rule);
                FillConditions();
            }
            finally
            {
                loading = false;
            }
        }

        void FillSpells()
        {
            spellCombo.Items.Clear();
            if (doc == null) return;
            foreach (var kv in doc.Spells) spellCombo.Items.Add(new KeyedItem(kv.Key, doc.SpellName(kv.Key)));
            string cast = rule == null ? null : Rule.Cast(rule);
            if (cast != null && !doc.HasSpell(cast)) spellCombo.Items.Add(new KeyedItem(cast, "¿" + cast + "? (no está en Hechizos)"));
            KeyedItem.Select(spellCombo, cast);
        }

        void FillGroups()
        {
            groupCombo.Items.Clear();
            if (doc == null) return;
            foreach (string g in doc.Groups()) groupCombo.Items.Add(g);
        }

        int RowWidth
        {
            get { return conditions.ClientSize.Width - 4; }
        }

        void FillConditions()
        {
            conditions.SuspendLayout();
            foreach (Control c in conditions.Controls) c.Dispose();
            conditions.Controls.Clear();
            if (rule != null) foreach (var kv in Rule.When(rule)) AddRow(kv.Key, kv.Value);
            conditions.ResumeLayout();
            noConditions.Visible = rule != null && conditions.Controls.Count == 0;
        }

        ConditionRow AddRow(string key, object value)
        {
            var row = new ConditionRow(schema, doc, key, value, RowWidth) { Margin = new Padding(2, 0, 0, 0) };
            row.Changed += () => Write(WriteConditions);
            row.RemoveClicked += r => { conditions.Controls.Remove(r); r.Dispose(); Write(WriteConditions); };
            conditions.Controls.Add(row);
            return row;
        }

        // La primera condición que la regla aún no tiene.
        void AddCondition()
        {
            if (rule == null) return;
            var when = Rule.When(rule);
            ConditionInfo next = schema.All.Find(c => !when.ContainsKey(c.Key)) ?? schema.All[0];
            AddRow(next.Key, null);
            Write(WriteConditions);
        }

        void WriteConditions()
        {
            var when = new Dictionary<string, object>();
            foreach (Control c in conditions.Controls)
            {
                var row = c as ConditionRow;
                if (row != null && row.Key != null && row.Value != null) when[row.Key] = row.Value;
            }
            Rule.SetWhen(rule, when);
            noConditions.Visible = conditions.Controls.Count == 0;
        }

        // Aplica un cambio a la regla y avisa (salvo mientras se rellena).
        void Write(Action change)
        {
            if (loading || rule == null) return;
            change();
            var h = Changed;
            if (h != null) h();
        }
    }
}
