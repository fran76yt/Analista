// La rotación que se está editando.
//
// Envuelve el árbol JSON del archivo (ver Json.cs) con lo que el editor
// necesita: los hechizos, los efectos, los talentos y la lista de reglas, mover, añadir y
// quitar reglas, y saber si hay cambios sin guardar (se compara con una
// copia de lo que se abrió o se guardó por última vez).
//
// Las reglas son diccionarios { cast, group, when, why, off, note }; Rule
// tiene las ayudas para leerlos y cambiarlos.

using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Analista.App
{
    static class Rule
    {
        public static string Cast(Dictionary<string, object> r) { return Json.Str(r, "cast") ?? ""; }
        public static string Group(Dictionary<string, object> r) { return Json.Str(r, "group") ?? ""; }
        public static string Why(Dictionary<string, object> r) { return Json.Str(r, "why") ?? ""; }
        public static string Note(Dictionary<string, object> r) { return Json.Str(r, "note") ?? ""; }
        public static bool IsOff(Dictionary<string, object> r) { return Json.Bool(r, "off"); }

        public static Dictionary<string, object> When(Dictionary<string, object> r)
        {
            return Json.Obj(Json.Get(r, "when")) ?? new Dictionary<string, object>();
        }

        // Pone las condiciones; sin ninguna, la clave desaparece del archivo.
        public static void SetWhen(Dictionary<string, object> r, Dictionary<string, object> when)
        {
            if (when.Count == 0) r.Remove("when");
            else r["when"] = when;
        }
    }

    sealed class RotationDocument
    {
        public readonly string File;
        public readonly Dictionary<string, object> Raw;
        string savedCopy;

        public event Action Changed;

        public RotationDocument(string file, Dictionary<string, object> raw)
        {
            File = file;
            Raw = raw;
            // Las secciones opcionales se crean ya (vacías) para que mirarlas
            // no cuente como un cambio sin guardar; al escribir el archivo, el
            // analizador omite "talents" si está vacía.
            Json.ObjAt(Raw, "auras");
            Json.ObjAt(Raw, "talents");
            MarkSaved();
        }

        // Una rotación nueva, vacía, de esa clase.
        public static RotationDocument CreateNew(string file, string name, string classKey)
        {
            var raw = new Dictionary<string, object>
            {
                { "name", name }, { "class", classKey }, { "patch", "WoW Forever" },
                { "spells", new Dictionary<string, object>() },
                { "auras", new Dictionary<string, object>() },
                { "talents", new Dictionary<string, object>() },
                { "priority", new List<object>() },
            };
            var doc = new RotationDocument(file, raw);
            doc.savedCopy = "";   // nueva: hay que guardarla
            return doc;
        }

        public string Name
        {
            get { return Json.Str(Raw, "name") ?? File; }
            set { Raw["name"] = value; NotifyChanged(); }
        }

        public string Class
        {
            get { return Json.Str(Raw, "class") ?? ""; }
        }

        public string Patch
        {
            get { return Json.Str(Raw, "patch") ?? ""; }
            set { Json.Set(Raw, "patch", value); NotifyChanged(); }
        }

        public Dictionary<string, object> Spells { get { return Json.ObjAt(Raw, "spells"); } }
        public Dictionary<string, object> Auras { get { return Json.ObjAt(Raw, "auras"); } }
        public Dictionary<string, object> Talents { get { return Json.ObjAt(Raw, "talents"); } }

        public List<object> Rules
        {
            get
            {
                var list = Json.Get(Raw, "priority") as List<object>;
                if (list == null) { list = new List<object>(); Raw["priority"] = list; }
                return list;
            }
        }

        public Dictionary<string, object> RuleAt(int i)
        {
            return i >= 0 && i < Rules.Count ? Json.Obj(Rules[i]) : null;
        }

        public string SpellName(string key)
        {
            return EntryName(Spells, key);
        }

        public string AuraName(string key)
        {
            return EntryName(Auras, key);
        }

        public string TalentName(string key)
        {
            return EntryName(Talents, key);
        }

        static string EntryName(Dictionary<string, object> map, string key)
        {
            if (key == null) return "";
            return Json.Str(Json.Obj(Json.Get(map, key)), "name") ?? key;
        }

        public bool HasSpell(string key)
        {
            return key != null && Spells.ContainsKey(key);
        }

        public bool SpellHasDuration(string key)
        {
            var d = Json.Num(Json.Obj(Json.Get(Spells, key)), "duration");
            return d.HasValue && d.Value > 0;
        }

        // Los grupos que ya se usan, para ofrecerlos en el desplegable.
        public List<string> Groups()
        {
            var groups = new List<string>();
            foreach (object r in Rules)
            {
                string g = Rule.Group(Json.Obj(r));
                if (g.Length > 0 && !groups.Contains(g)) groups.Add(g);
            }
            return groups;
        }

        // ------------------------------------------------------------------
        // Cambios en la lista de reglas
        // ------------------------------------------------------------------

        public void Move(int from, int to)
        {
            if (from < 0 || from >= Rules.Count || to < 0 || to >= Rules.Count || from == to) return;
            object rule = Rules[from];
            Rules.RemoveAt(from);
            Rules.Insert(to, rule);
            NotifyChanged();
        }

        public int Insert(int at, Dictionary<string, object> rule)
        {
            int index = Math.Max(0, Math.Min(at, Rules.Count));
            Rules.Insert(index, rule);
            NotifyChanged();
            return index;
        }

        public void RemoveAt(int i)
        {
            if (i < 0 || i >= Rules.Count) return;
            Rules.RemoveAt(i);
            NotifyChanged();
        }

        public void ReplaceRules(List<object> rules)
        {
            Raw["priority"] = rules;
            NotifyChanged();
        }

        // Una clave nueva para un hechizo o efecto a partir de su nombre:
        // "Drenar vida" -> "drenarVida" (sin tildes; la clave es interna).
        public static string KeyFor(string name, ICollection<string> taken)
        {
            var sb = new StringBuilder();
            bool upper = false;
            foreach (char ch in RemoveAccents(name))
            {
                if (char.IsLetterOrDigit(ch) && ch < 128)
                {
                    sb.Append(sb.Length == 0 ? char.ToLowerInvariant(ch) : upper ? char.ToUpperInvariant(ch) : ch);
                    upper = false;
                }
                else upper = sb.Length > 0;
            }
            string key = sb.Length > 0 && char.IsLetter(sb[0]) ? sb.ToString() : "hechizo" + sb;
            string candidate = key;
            for (int n = 2; taken.Contains(candidate); n++) candidate = key + n;
            return candidate;
        }

        static string RemoveAccents(string s)
        {
            var sb = new StringBuilder();
            foreach (char ch in (s ?? "").Normalize(NormalizationForm.FormD))
            {
                if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark) sb.Append(ch);
            }
            return sb.ToString();
        }

        // ------------------------------------------------------------------
        // Cambios sin guardar
        // ------------------------------------------------------------------

        public bool IsDirty
        {
            get { return Json.Write(Raw) != savedCopy; }
        }

        public void MarkSaved()
        {
            savedCopy = Json.Write(Raw);
        }

        public void NotifyChanged()
        {
            var h = Changed;
            if (h != null) h();
        }
    }
}
