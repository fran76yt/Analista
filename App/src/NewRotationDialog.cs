// Crear una rotación nueva: nombre y clase. El archivo se llama como el
// nombre, sin tildes ni espacios ("Guerrero protección" ->
// guerrero-proteccion.json), y sin pisar ninguno que ya exista.

using System.Drawing;
using System.IO;
using System.Text;
using System.Windows.Forms;

namespace Analista.App
{
    sealed class NewRotationDialog : Form
    {
        readonly TextBox nameBox = new TextBox();
        readonly ComboBox classCombo = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly Label fileLabel = new Label { AutoSize = true, ForeColor = EditorStyle.Muted };
        readonly string folder;

        public NewRotationDialog(string folder, string suggestedClass)
        {
            this.folder = folder;
            Text = "Rotación nueva";
            Font = EditorStyle.Normal;
            ClientSize = new Size(380, 190);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterParent;
            MinimizeBox = false;
            MaximizeBox = false;
            ShowInTaskbar = false;
            ShowIcon = false;
            Build();
            foreach (var c in EditorStyle.Classes) classCombo.Items.Add(new KeyedItem(c[0], c[1]));
            KeyedItem.Select(classCombo, suggestedClass);
            if (classCombo.SelectedIndex < 0) classCombo.SelectedIndex = 0;
            nameBox.TextChanged += (s, e) => fileLabel.Text = "Archivo: " + FileName;
            nameBox.Text = "Rotación nueva";
        }

        void Build()
        {
            int x = EditorStyle.Margin;
            Controls.Add(new Label { Text = "Nombre", Location = new Point(x, 16), AutoSize = true });
            nameBox.SetBounds(x + 70, 12, 280, 24);
            Controls.Add(new Label { Text = "Clase", Location = new Point(x, 52), AutoSize = true });
            classCombo.SetBounds(x + 70, 48, 180, 24);
            fileLabel.Location = new Point(x + 70, 82);
            Controls.Add(new Label
            {
                Text = "Empieza vacía: añade sus hechizos desde tu registro en \"Hechizos y efectos\", o importa una lista de SimulationCraft.",
                Location = new Point(x, 104), Size = new Size(350, 34), ForeColor = EditorStyle.Muted,
            });
            var ok = new Button { Text = "Crear", DialogResult = DialogResult.OK, Bounds = new Rectangle(176, 148, 90, EditorStyle.ButtonHeight) };
            var cancel = new Button { Text = "Cancelar", DialogResult = DialogResult.Cancel, Bounds = new Rectangle(272, 148, 90, EditorStyle.ButtonHeight) };
            Controls.AddRange(new Control[] { nameBox, classCombo, fileLabel, ok, cancel });
            AcceptButton = ok;
            CancelButton = cancel;
        }

        public string RotationName
        {
            get { return nameBox.Text.Trim().Length > 0 ? nameBox.Text.Trim() : "Rotación nueva"; }
        }

        public string ClassKey
        {
            get { return KeyedItem.KeyOf(classCombo); }
        }

        // Un nombre de archivo libre a partir del nombre de la rotación.
        public string FileName
        {
            get
            {
                string slug = Slug(RotationName);
                string file = slug + ".json";
                for (int n = 2; File.Exists(Path.Combine(folder, file)); n++) file = slug + "-" + n + ".json";
                return file;
            }
        }

        static string Slug(string name)
        {
            var sb = new StringBuilder();
            foreach (char ch in name.Normalize(NormalizationForm.FormD))
            {
                if (ch < 128 && char.IsLetterOrDigit(ch)) sb.Append(char.ToLowerInvariant(ch));
                else if ((ch == ' ' || ch == '-' || ch == '_') && sb.Length > 0 && sb[sb.Length - 1] != '-') sb.Append('-');
            }
            string slug = sb.ToString().Trim('-');
            return slug.Length > 0 ? slug : "rotacion";
        }
    }
}
