// Ayudas para trabajar con JSON sin clases para cada cosa.
//
// Las rotaciones se manejan como el árbol que da JavaScriptSerializer
// (diccionarios, listas, textos y números), no como clases propias: así lo
// que el editor no conoce (un campo nuevo del archivo) se conserva tal cual
// al guardar. Normalize deja ese árbol listo para editarlo: listas que se
// pueden cambiar y números enteros como enteros (10, no 10.0).

using System;
using System.Collections.Generic;
using System.Globalization;
using System.Web.Script.Serialization;

namespace Analista.App
{
    static class Json
    {
        static readonly JavaScriptSerializer serializer = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };

        public static object Parse(string text)
        {
            return Normalize(serializer.DeserializeObject(text));
        }

        public static string Write(object value)
        {
            return serializer.Serialize(value);
        }

        // Copia independiente (para comparar con lo guardado o deshacer).
        public static T Clone<T>(T value) where T : class
        {
            return (T)Parse(Write(value));
        }

        public static object Normalize(object value)
        {
            var dict = value as Dictionary<string, object>;
            if (dict != null)
            {
                var copy = new Dictionary<string, object>();
                foreach (var kv in dict) copy[kv.Key] = Normalize(kv.Value);
                return copy;
            }
            var array = value as object[];
            if (array != null)
            {
                var list = new List<object>();
                foreach (var item in array) list.Add(Normalize(item));
                return list;
            }
            var items = value as List<object>;
            if (items != null) return items.ConvertAll(Normalize);
            if (value is decimal || value is double || value is float) return Number(Convert.ToDouble(value));
            return value;
        }

        // 10.0 se guarda como 10; 1.5 como 1.5.
        public static object Number(double n)
        {
            if (Math.Abs(n - Math.Round(n)) < 1e-9 && Math.Abs(n) < int.MaxValue) return (int)Math.Round(n);
            return n;
        }

        public static Dictionary<string, object> Obj(object value)
        {
            return value as Dictionary<string, object>;
        }

        public static List<object> List(object value)
        {
            return value as List<object> ?? new List<object>();
        }

        public static object Get(Dictionary<string, object> d, string key)
        {
            object v;
            return d != null && d.TryGetValue(key, out v) ? v : null;
        }

        public static string Str(Dictionary<string, object> d, string key)
        {
            object v = Get(d, key);
            return v == null ? null : Convert.ToString(v, CultureInfo.InvariantCulture);
        }

        public static double? Num(Dictionary<string, object> d, string key)
        {
            object v = Get(d, key);
            if (v == null || v is string || v is bool) return null;
            return Convert.ToDouble(v, CultureInfo.InvariantCulture);
        }

        public static bool Bool(Dictionary<string, object> d, string key)
        {
            object v = Get(d, key);
            return v is bool && (bool)v;
        }

        // El diccionario de esa clave, creándolo si no está.
        public static Dictionary<string, object> ObjAt(Dictionary<string, object> d, string key)
        {
            var existing = Obj(Get(d, key));
            if (existing != null) return existing;
            var created = new Dictionary<string, object>();
            d[key] = created;
            return created;
        }

        // Pone un valor, o quita la clave si el valor es "vacío".
        public static void Set(Dictionary<string, object> d, string key, object value)
        {
            bool empty = value == null || (value is string && ((string)value).Length == 0) || (value is bool && !(bool)value);
            if (empty) d.Remove(key);
            else d[key] = value;
        }
    }
}
