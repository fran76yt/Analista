// Una condición de una regla, en una fila: qué se mira (desplegable con las
// condiciones del analizador), el valor (un número, un efecto tuyo o sí/no,
// según la condición), su unidad y un botón para quitarla.

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;

namespace Analista.App
{
    // Elemento de un desplegable con su clave interna y el texto que se ve.
    sealed class KeyedItem
    {
        public readonly string Key;
        public readonly string Text;

        public KeyedItem(string key, string text)
        {
            Key = key;
            Text = text;
        }

        public override string ToString()
        {
            return Text;
        }

        // Elige en el desplegable el elemento con esa clave.
        public static void Select(ComboBox combo, string key)
        {
            for (int i = 0; i < combo.Items.Count; i++)
            {
                var item = combo.Items[i] as KeyedItem;
                if (item != null && item.Key == key) { combo.SelectedIndex = i; return; }
            }
            combo.SelectedIndex = -1;
        }

        public static string KeyOf(ComboBox combo)
        {
            var item = combo.SelectedItem as KeyedItem;
            return item == null ? null : item.Key;
        }
    }

    sealed class ConditionRow : Panel
    {
        public const int RowHeight = 32;

        public event Action Changed;
        public event Action<ConditionRow> RemoveClicked;

        readonly ConditionSchema schema;
        readonly RotationDocument doc;
        readonly ComboBox typeCombo = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly NumericUpDown number = new NumericUpDown { DecimalPlaces = 1, Minimum = 0, Maximum = 100000, Increment = 0.5m };
        readonly ComboBox choice = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly Label unit = new Label { AutoSize = true, ForeColor = EditorStyle.Muted };
        readonly Button remove = new Button { Text = "✕", FlatStyle = FlatStyle.Flat };
        bool loading;

        public ConditionRow(ConditionSchema schema, RotationDocument doc, string key, object value, int width)
        {
            this.schema = schema;
            this.doc = doc;
            Size = new Size(width, RowHeight);
            PlaceControls(width);
            foreach (var c in schema.All) typeCombo.Items.Add(c);
            loading = true;
            typeCombo.SelectedItem = schema.Find(key);
            ShowValueFor(schema.Find(key), value);
            loading = false;
            typeCombo.SelectedIndexChanged += (s, e) => { if (!loading) { ShowValueFor(Info, null); Raise(); } };
            number.ValueChanged += (s, e) => Raise();
            choice.SelectedIndexChanged += (s, e) => Raise();
            remove.Click += (s, e) => { var h = RemoveClicked; if (h != null) h(this); };
        }

        void PlaceControls(int width)
        {
            int removeWidth = 26;
            int valueWidth = 160;
            int typeWidth = width - valueWidth - removeWidth - 16;
            typeCombo.SetBounds(0, 4, typeWidth, 24);
            number.SetBounds(typeWidth + 6, 4, 70, 24);
            choice.SetBounds(typeWidth + 6, 4, valueWidth, 24);
            unit.Location = new Point(typeWidth + 82, 8);
            remove.SetBounds(width - removeWidth - 2, 3, removeWidth, 26);
            remove.FlatAppearance.BorderSize = 0;
            Controls.AddRange(new Control[] { typeCombo, number, choice, unit, remove });
        }

        ConditionInfo Info
        {
            get { return typeCombo.SelectedItem as ConditionInfo; }
        }

        public string Key
        {
            get { return Info == null ? null : Info.Key; }
        }

        // El valor tal y como va en el archivo (número, clave de efecto o true/false).
        public object Value
        {
            get
            {
                var info = Info;
                if (info == null) return null;
                if (info.Type == "number") return Json.Number((double)number.Value);
                if (info.Type == "boolean") return KeyedItem.KeyOf(choice) != "no";
                return KeyedItem.KeyOf(choice);
            }
        }

        void ShowValueFor(ConditionInfo info, object value)
        {
            bool isNumber = info != null && info.Type == "number";
            number.Visible = isNumber;
            unit.Visible = isNumber;
            choice.Visible = info != null && !isNumber;
            if (info == null) return;
            loading = true;
            if (isNumber) ShowNumber(info, value);
            else if (info.Type == "boolean") ShowYesNo(value);
            else if (info.Type == "talent") ShowEntries(doc.Talents, doc.TalentName, value as string);
            else ShowEntries(doc.Auras, doc.AuraName, value as string);
            loading = false;
        }

        void ShowNumber(ConditionInfo info, object value)
        {
            double n = value != null && !(value is string) && !(value is bool)
                ? Convert.ToDouble(value) : info.Initial;
            number.Value = (decimal)Math.Max(0, Math.Min(n, (double)number.Maximum));
            unit.Text = info.Unit;
        }

        void ShowYesNo(object value)
        {
            choice.Items.Clear();
            choice.Items.Add(new KeyedItem("si", "Sí"));
            choice.Items.Add(new KeyedItem("no", "No"));
            KeyedItem.Select(choice, value is bool && !(bool)value ? "no" : "si");
        }

        // Las entradas de una sección (efectos o talentos), por su nombre.
        void ShowEntries(Dictionary<string, object> entries, Func<string, string> nameOf, string selected)
        {
            choice.Items.Clear();
            foreach (var kv in entries) choice.Items.Add(new KeyedItem(kv.Key, nameOf(kv.Key)));
            KeyedItem.Select(choice, selected);
            if (choice.SelectedIndex < 0 && choice.Items.Count > 0) choice.SelectedIndex = 0;
        }

        void Raise()
        {
            if (loading) return;
            var h = Changed;
            if (h != null) h();
        }
    }
}
