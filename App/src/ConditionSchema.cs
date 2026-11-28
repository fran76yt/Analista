// Las condiciones que puede llevar una regla, tal y como las define el
// analizador (orden "schema" de tool.js, que sale de
// Analyzer\src\rotation\conditions.js). El editor no tiene su propia lista:
// una condición nueva en el analizador aparece sola en los desplegables.
//
// También convierte una regla en una frase ("Corrupción, cuando a
// Corrupción le quedan menos de 1 s en el jefe"), con las plantillas de
// cada condición.

using System.Collections.Generic;
using System.Globalization;
using System.Text.RegularExpressions;

namespace Analista.App
{
    sealed class ConditionInfo
    {
        public string Key;
        public string Type;          // "number", "boolean", "aura" o "talent"
        public string Unit;          // "s", "%" o ""
        public double Initial;       // con qué número empieza al elegirla
        public string Label;
        public string Phrase;
        public string PhraseFalse;
        public bool NeedsDuration;

        public override string ToString()
        {
            return Label;
        }
    }

    sealed class ConditionSchema
    {
        static readonly CultureInfo Spanish = new CultureInfo("es-ES");
        static readonly Regex Placeholder = new Regex(@"\{(\w+)\}");

        public readonly List<ConditionInfo> All = new List<ConditionInfo>();

        public static ConditionSchema From(Dictionary<string, object> data)
        {
            var schema = new ConditionSchema();
            foreach (object item in Json.List(Json.Get(data, "conditions")))
            {
                var c = Json.Obj(item);
                schema.All.Add(new ConditionInfo
                {
                    Key = Json.Str(c, "key"),
                    Type = Json.Str(c, "type"),
                    Unit = Json.Str(c, "unit") ?? "",
                    Initial = Json.Num(c, "initial") ?? 0,
                    Label = Json.Str(c, "label"),
                    Phrase = Json.Str(c, "phrase"),
                    PhraseFalse = Json.Str(c, "phraseFalse") ?? "",
                    NeedsDuration = Json.Bool(c, "needsDuration"),
                });
            }
            return schema;
        }

        public ConditionInfo Find(string key)
        {
            return All.Find(c => c.Key == key);
        }

        public static string FormatNumber(double n)
        {
            return n.ToString("0.#", Spanish);
        }

        public string DescribeCondition(RotationDocument doc, Dictionary<string, object> rule, string key, object value)
        {
            var c = Find(key);
            if (c == null) return key + " = " + value;
            string template = c.Type == "boolean" && value is bool && !(bool)value ? c.PhraseFalse : c.Phrase;
            var vars = new Dictionary<string, string>
            {
                { "spell", doc.SpellName(Rule.Cast(rule)) },
                { "aura", doc.AuraName(value as string) },
                { "talent", doc.TalentName(value as string) },
                { "value", value is string || value is bool ? value.ToString() : FormatNumber(System.Convert.ToDouble(value)) },
            };
            return Placeholder.Replace(template, m => vars.ContainsKey(m.Groups[1].Value) ? vars[m.Groups[1].Value] : "");
        }

        // "cuando ... y ...", o "siempre" si no tiene condiciones.
        public string DescribeWhen(RotationDocument doc, Dictionary<string, object> rule)
        {
            var parts = new List<string>();
            foreach (var kv in Rule.When(rule)) parts.Add(DescribeCondition(doc, rule, kv.Key, kv.Value));
            if (parts.Count == 0) return "siempre";
            if (parts.Count == 1) return "cuando " + parts[0];
            string last = parts[parts.Count - 1];
            parts.RemoveAt(parts.Count - 1);
            return "cuando " + string.Join(", ", parts) + " y " + last;
        }
    }
}
