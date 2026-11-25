// Editor visual de rotaciones: lo que hace cada botón.
//
// Al abrirse pide al analizador las condiciones que existen (schema) y la
// lista de rotaciones, y abre la primera. Cada cambio marca la rotación como
// "sin guardar" y, medio segundo después de dejar de tocar, se comprueba con
// el analizador: los errores salen abajo, en palabras, y la tarjeta de la
// regla con el error se marca en rojo. Nada se escribe en el archivo hasta
// pulsar Guardar (y al guardar, el analizador vuelve a analizar solo).

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using System.Windows.Forms;

namespace Analista.App
{
    sealed partial class RotationEditor
    {
        static readonly Regex RuleNumber = new Regex(@"regla (\d+)");

        ConditionSchema schema;
        RuleEditor ruleEditor;
        RotationDocument doc;
        bool loading;          // rellenando controles: sus eventos no son cambios
        bool closeAnyway;      // se ha dicho que no se guarden los cambios al cerrar
        int errorRule = -1;    // regla (desde 0) a la que apunta el último error
        int checkCount;        // para quedarse solo con la última comprobación

        void WireActions()
        {
            Load += (s, e) => LoadSchema();
            KeyPreview = true;
            KeyDown += (s, e) => { if (e.Control && e.KeyCode == Keys.S) { e.SuppressKeyPress = true; Save(null); } };
            fileCombo.SelectedIndexChanged += (s, e) => { if (!loading) SwitchTo(KeyedItem.KeyOf(fileCombo)); };
            newButton.Click += (s, e) => ConfirmDiscard(CreateNew);
            folderLink.LinkClicked += (s, e) => OpenFolder();
            nameBox.TextChanged += (s, e) => { if (!loading && doc != null) doc.Name = nameBox.Text.Trim(); };
            patchBox.TextChanged += (s, e) => { if (!loading && doc != null) doc.Patch = patchBox.Text.Trim(); };
            ruleList.CardFor = CardFor;
            ruleList.SelectedIndexChanged += (s, e) => ShowSelectedRule();
            ruleList.Moved += (from, to) => MoveRule(from, to);
            upButton.Click += (s, e) => MoveRule(ruleList.SelectedIndex, ruleList.SelectedIndex - 1);
            downButton.Click += (s, e) => MoveRule(ruleList.SelectedIndex, ruleList.SelectedIndex + 1);
            addButton.Click += (s, e) => AddRule();
            duplicateButton.Click += (s, e) => DuplicateRule();
            removeButton.Click += (s, e) => RemoveRule();
            spellsPage.Changed += OnDocChanged;
            tabs.SelectedIndexChanged += (s, e) => { if (tabs.SelectedTab == rulesTab) RefreshRules(ruleList.SelectedIndex); };
            importButton.Click += (s, e) => Import();
            tryButton.Click += (s, e) => RunTry();
            revertButton.Click += (s, e) => Revert();
            saveButton.Click += (s, e) => Save(null);
            validateTimer.Tick += (s, e) => CheckRotation();
            FormClosing += OnClosing;
        }

        // ------------------------------------------------------------------
        // Abrir
        // ------------------------------------------------------------------

        void LoadSchema()
        {
            RotationTool.Run("schema", null, null, result =>
            {
                if (!result.Ok) { SetStatus(result.Error, true); return; }
                schema = ConditionSchema.From(result.Data);
                ruleEditor = new RuleEditor(schema) { Dock = DockStyle.Fill };
                ruleEditor.Changed += OnDocChanged;
                editorHost.Controls.Add(ruleEditor);
                LoadList(null);
            });
        }

        // Rellena el desplegable de rotaciones y abre la pedida (o la primera).
        void LoadList(string select)
        {
            RotationTool.Run("list", null, null, result =>
            {
                if (!result.Ok) { SetStatus(result.Error, true); return; }
                var files = Json.List(Json.Get(result.Data, "files"));
                loading = true;
                fileCombo.Items.Clear();
                foreach (object item in files)
                {
                    var f = Json.Obj(item);
                    string label = Json.Str(f, "name") + (Json.Str(f, "error") != null ? "  (con errores)" : "");
                    fileCombo.Items.Add(new KeyedItem(Json.Str(f, "file"), label));
                }
                KeyedItem.Select(fileCombo, select);
                if (fileCombo.SelectedIndex < 0 && fileCombo.Items.Count > 0) fileCombo.SelectedIndex = 0;
                loading = false;
                if (fileCombo.SelectedIndex < 0) { SetStatus("No hay ninguna rotación: crea una con Nueva…", true); return; }
                Open(KeyedItem.KeyOf(fileCombo));
            });
        }

        void Open(string file)
        {
            SetEditable(false);
            SetStatus("Abriendo " + file + "…", false);
            RotationTool.Run("read", file, null, result =>
            {
                if (!result.Ok)
                {
                    SetStatus(result.Error + " Ábrela con \"Abrir la carpeta\" y corrígela a mano.", true);
                    return;
                }
                doc = new RotationDocument(file, Json.Obj(Json.Get(result.Data, "rotation")));
                doc.Changed += OnDocChanged;   // mover, añadir, quitar, importar, nombre...
                ShowDocument();
            });
        }

        void ShowDocument()
        {
            loading = true;
            nameBox.Text = doc.Name;
            patchBox.Text = doc.Patch;
            classLabel.Text = EditorStyle.ClassName(doc.Class);
            spellsPage.Show(doc);
            loading = false;
            RefreshRules(0);
            SetEditable(true);
            UpdateTitle();
            CheckRotation();
        }

        // Cambiar de rotación en el desplegable (si se puede dejar la actual).
        void SwitchTo(string file)
        {
            if (doc != null && file == doc.File) return;
            ConfirmDiscard(() => Open(file), () =>
            {
                loading = true;
                KeyedItem.Select(fileCombo, doc.File);
                loading = false;
            });
        }

        void CreateNew()
        {
            using (var dialog = new NewRotationDialog(AppInfo.RotationsDir, doc != null ? doc.Class : "WARLOCK"))
            {
                if (dialog.ShowDialog(this) != DialogResult.OK) return;
                var created = RotationDocument.CreateNew(dialog.FileName, dialog.RotationName, dialog.ClassKey);
                RotationTool.Run("save", created.File, created.Raw, result =>
                {
                    if (!result.Ok) { SetStatus(result.Error, true); return; }
                    LoadList(created.File);
                    tabs.SelectedTab = spellsTab;
                });
            }
        }

        void OpenFolder()
        {
            if (Directory.Exists(AppInfo.RotationsDir)) Process.Start("explorer.exe", "\"" + AppInfo.RotationsDir + "\"");
        }

        // ------------------------------------------------------------------
        // Reglas
        // ------------------------------------------------------------------

        RuleCard CardFor(int i)
        {
            var rule = doc == null ? null : doc.RuleAt(i);
            if (rule == null || schema == null) return new RuleCard { Title = "", Detail = "", Group = "" };
            string cast = Rule.Cast(rule);
            bool known = doc.HasSpell(cast);
            return new RuleCard
            {
                Title = known ? doc.SpellName(cast) : "¿" + cast + "?",
                Detail = known ? RotationTool.Capitalize(schema.DescribeWhen(doc, rule)) : "Este hechizo no está en \"Hechizos y efectos\": elige otro o añádelo.",
                Group = Rule.Group(rule),
                Off = Rule.IsOff(rule),
                Problem = !known || i == errorRule,
            };
        }

        void RefreshRules(int select)
        {
            if (doc == null) return;
            ruleList.ShowCards(doc.Rules.Count, select);
            ShowSelectedRule();
        }

        void ShowSelectedRule()
        {
            if (ruleEditor == null || doc == null) return;
            int i = ruleList.SelectedIndex;
            ruleEditor.Show(doc, doc.RuleAt(i));
            upButton.Enabled = i > 0;
            downButton.Enabled = i >= 0 && i < doc.Rules.Count - 1;
            duplicateButton.Enabled = removeButton.Enabled = i >= 0;
        }

        void MoveRule(int from, int to)
        {
            if (doc == null || to < 0 || to >= doc.Rules.Count) return;
            doc.Move(from, to);
            RefreshRules(to);
        }

        void AddRule()
        {
            string firstSpell = null;
            foreach (string key in doc.Spells.Keys) { firstSpell = key; break; }
            var rule = new Dictionary<string, object> { { "cast", firstSpell ?? "" } };
            RefreshRules(doc.Insert(ruleList.SelectedIndex + 1, rule));
        }

        void DuplicateRule()
        {
            var rule = doc.RuleAt(ruleList.SelectedIndex);
            if (rule != null) RefreshRules(doc.Insert(ruleList.SelectedIndex + 1, Json.Clone(rule)));
        }

        void RemoveRule()
        {
            int i = ruleList.SelectedIndex;
            doc.RemoveAt(i);
            RefreshRules(Math.Min(i, doc.Rules.Count - 1));
        }

        // ------------------------------------------------------------------
        // Cambios y comprobación
        // ------------------------------------------------------------------

        void OnDocChanged()
        {
            if (loading || doc == null) return;
            ruleList.Invalidate();
            UpdateTitle();
            validateTimer.Stop();
            validateTimer.Start();
        }

        void UpdateTitle()
        {
            Text = EditorStyle.Title + " — " + (doc == null ? "" : doc.Name + (doc.IsDirty ? " (sin guardar)" : ""));
        }

        void CheckRotation()
        {
            validateTimer.Stop();
            if (doc == null) return;
            int mine = ++checkCount;
            RotationTool.Run("check", doc.File, doc.Raw, result =>
            {
                if (mine != checkCount || doc == null) return;
                if (!result.Ok) { SetStatus(result.Error, true); return; }
                ShowCheck(Json.Str(result.Data, "error"));
            });
        }

        void ShowCheck(string error)
        {
            errorRule = -1;
            if (error != null)
            {
                Match m = RuleNumber.Match(error);
                if (m.Success) errorRule = int.Parse(m.Groups[1].Value) - 1;
                SetStatus("✗ No se usará hasta corregirlo: " + error, true);
            }
            else SetStatus(doc.IsDirty ? "✓ Sin errores · hay cambios sin guardar" : "✓ Sin errores · guardada", false);
            ruleList.Invalidate();
        }

        // ------------------------------------------------------------------
        // Guardar, deshacer, importar y probar
        // ------------------------------------------------------------------

        void Save(Action then)
        {
            if (doc == null) return;
            saveButton.Enabled = false;
            var saving = doc;
            RotationTool.Run("save", saving.File, saving.Raw, result =>
            {
                saveButton.Enabled = true;
                if (!result.Ok) { SetStatus("No se ha guardado: " + result.Error, true); return; }
                saving.MarkSaved();
                UpdateTitle();
                string error = Json.Str(result.Data, "error");
                if (error != null) ShowCheck(error);
                else SetStatus("✓ Guardada. El analizador vuelve a analizar solo con la nueva.", false);
                if (then != null) then();
            });
        }

        void Revert()
        {
            if (doc == null || !doc.IsDirty) return;
            string question = "¿Deshacer todos los cambios desde la última vez que se guardó?";
            if (MessageBox.Show(this, question, EditorStyle.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes) Open(doc.File);
        }

        void Import()
        {
            using (var dialog = new ImportDialog(Json.Clone(doc.Raw)))
            {
                if (dialog.ShowDialog(this) != DialogResult.OK || dialog.Priority == null) return;
                doc.ReplaceRules(dialog.Priority);
                tabs.SelectedTab = rulesTab;
                RefreshRules(0);
            }
        }

        void RunTry()
        {
            tabs.SelectedTab = tryTab;
            tryPage.ShowRunning();
            tryButton.Enabled = false;
            var request = new Dictionary<string, object> { { "rotation", doc.Raw }, { "file", doc.File } };
            RotationTool.Run("try", null, request, result =>
            {
                tryButton.Enabled = true;
                tryPage.ShowResult(result);
            });
        }

        // ------------------------------------------------------------------
        // Cambios sin guardar
        // ------------------------------------------------------------------

        // Si hay cambios sin guardar, pregunta: guardar y seguir, seguir sin
        // guardar o quedarse (cancel).
        void ConfirmDiscard(Action proceed, Action cancel = null)
        {
            if (doc == null || !doc.IsDirty) { proceed(); return; }
            string question = string.Format("\"{0}\" tiene cambios sin guardar. ¿Guardarlos?", doc.Name);
            var answer = MessageBox.Show(this, question, EditorStyle.Title, MessageBoxButtons.YesNoCancel, MessageBoxIcon.Question);
            if (answer == DialogResult.Yes) Save(proceed);
            else if (answer == DialogResult.No) proceed();
            else if (cancel != null) cancel();
        }

        void OnClosing(object sender, FormClosingEventArgs e)
        {
            if (closeAnyway || doc == null || !doc.IsDirty) return;
            e.Cancel = true;
            ConfirmDiscard(() => { closeAnyway = true; Close(); });
        }
    }
}
