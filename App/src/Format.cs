// Textos con fechas, igual que en el addon: "2026-11-24 22:02" -> "24/11 22:02".

using System.Text.RegularExpressions;

namespace Analista.App
{
    static class Format
    {
        static readonly Regex StampPattern = new Regex(@"^(\d+)-(\d+)-(\d+) (\d+:\d+)$");

        public static string Stamp(string stamp)
        {
            if (stamp == null) return "";
            var m = StampPattern.Match(stamp);
            return m.Success ? m.Groups[3].Value + "/" + m.Groups[2].Value + " " + m.Groups[4].Value : stamp;
        }

        // El texto del icono de la bandeja tiene un límite de caracteres.
        public static string TrayText(string text)
        {
            return text.Length <= AppInfo.TrayTextMax ? text : text.Substring(0, AppInfo.TrayTextMax - 1) + "…";
        }
    }
}
