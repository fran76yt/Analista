// Lo que cuenta el analizador (node src/cli.js --status-json): una línea de
// JSON por momento. Ver Analyzer/src/report/status.js.
//
//   {"type":"ready","logs":"...","report":"..."}
//   {"type":"analyzing"}
//   {"type":"analyzed","time":"2026-11-25 12:30","files":2,"recent":[...],
//    "warnings":["warlock-affliction.json: regla 3: ..."]}
//   {"type":"watching","logs":"..."}
//   {"type":"error","message":"..."}

using System;
using System.Collections;
using System.Collections.Generic;
using System.Web.Script.Serialization;

namespace Analista.App
{
    sealed class RecentRun
    {
        public string Character;
        public string Zone;
        public string Stamp;
        public int Bosses;
        public int Bad;
    }

    sealed class AnalyzerStatus
    {
        public string Type;
        public string Logs;
        public string Report;
        public string Time;
        public int Files;
        public string Message;
        public List<RecentRun> Recent = new List<RecentRun>();
        public List<string> Warnings = new List<string>();   // rotaciones con errores

        static readonly JavaScriptSerializer Json = new JavaScriptSerializer();

        // null si la línea no es un estado (una línea suelta de otra cosa).
        public static AnalyzerStatus Parse(string line)
        {
            if (string.IsNullOrWhiteSpace(line) || !line.TrimStart().StartsWith("{")) return null;
            Dictionary<string, object> d;
            try { d = Json.Deserialize<Dictionary<string, object>>(line); }
            catch (ArgumentException) { return null; }
            catch (InvalidOperationException) { return null; }
            var s = new AnalyzerStatus
            {
                Type = Text(d, "type"),
                Logs = Text(d, "logs"),
                Report = Text(d, "report"),
                Time = Text(d, "time"),
                Files = Number(d, "files"),
                Message = Text(d, "message"),
            };
            object recent;
            if (d.TryGetValue("recent", out recent) && recent is IEnumerable)
            {
                foreach (object item in (IEnumerable)recent)
                {
                    var r = item as Dictionary<string, object>;
                    if (r == null) continue;
                    s.Recent.Add(new RecentRun
                    {
                        Character = Text(r, "character"),
                        Zone = Text(r, "zone"),
                        Stamp = Text(r, "stamp"),
                        Bosses = Number(r, "bosses"),
                        Bad = Number(r, "bad"),
                    });
                }
            }
            object warnings;
            if (d.TryGetValue("warnings", out warnings) && warnings is IEnumerable && !(warnings is string))
            {
                foreach (object w in (IEnumerable)warnings) if (w != null) s.Warnings.Add(w.ToString());
            }
            return s.Type == null ? null : s;
        }

        static string Text(Dictionary<string, object> d, string key)
        {
            object v;
            return d.TryGetValue(key, out v) && v != null ? v.ToString() : null;
        }

        static int Number(Dictionary<string, object> d, string key)
        {
            object v;
            if (!d.TryGetValue(key, out v) || v == null) return 0;
            try { return Convert.ToInt32(v); }
            catch (FormatException) { return 0; }
            catch (InvalidCastException) { return 0; }
        }
    }
}
