// Medidas, colores y textos fijos del editor de rotaciones, en un sitio,
// para que todas sus piezas se vean iguales y cambiarlas sea tocar aquí.

using System.Drawing;

namespace Analista.App
{
    static class EditorStyle
    {
        public const string Title = "Rotaciones de Analista";

        public static readonly Font Normal = new Font("Segoe UI", 9f);
        public static readonly Font Bold = new Font("Segoe UI", 9f, FontStyle.Bold);
        public static readonly Font Big = new Font("Segoe UI", 10.5f, FontStyle.Bold);
        public static readonly Font Small = new Font("Segoe UI", 8.25f);
        public static readonly Font Italic = new Font("Segoe UI", 8.25f, FontStyle.Italic);

        public static readonly Color HeaderBack = Color.FromArgb(20, 28, 52);
        public static readonly Color HeaderText = Color.FromArgb(255, 232, 160);
        public static readonly Color CardBack = Color.White;
        public static readonly Color CardSelected = Color.FromArgb(225, 236, 255);
        public static readonly Color CardBorder = Color.FromArgb(205, 212, 225);
        public static readonly Color CardOff = Color.FromArgb(242, 242, 242);
        public static readonly Color Number = Color.FromArgb(40, 60, 110);
        public static readonly Color Muted = Color.FromArgb(110, 110, 110);
        public static readonly Color GroupTag = Color.FromArgb(70, 130, 90);
        public static readonly Color OffTag = Color.FromArgb(170, 90, 40);
        public static readonly Color Ok = Color.FromArgb(40, 140, 60);
        public static readonly Color Bad = Color.FromArgb(190, 50, 50);
        public static readonly Color DropLine = Color.FromArgb(60, 110, 220);

        public const int Margin = 12;
        public const int CardHeight = 68;
        public const int CardGap = 6;
        public const int ButtonHeight = 28;
        public const int ValidateDelayMs = 500;

        // Clases del juego: clave del archivo (la del registro) y su nombre.
        public static readonly string[][] Classes =
        {
            new[] { "WARRIOR", "Guerrero" }, new[] { "PALADIN", "Paladín" }, new[] { "HUNTER", "Cazador" },
            new[] { "ROGUE", "Pícaro" }, new[] { "PRIEST", "Sacerdote" }, new[] { "SHAMAN", "Chamán" },
            new[] { "MAGE", "Mago" }, new[] { "WARLOCK", "Brujo" }, new[] { "DRUID", "Druida" },
        };

        public static string ClassName(string key)
        {
            foreach (var c in Classes) if (c[0] == key) return c[1];
            return key;
        }

        // De dónde sacar una lista de SimulationCraft (lo dice el importador).
        public const string SimcHelp =
            "Pega aquí una lista de acciones de SimulationCraft: las líneas \"actions=...\" y \"actions+=/...\".\r\n" +
            "Salen del informe completo de una simulación de Raidbots, de la carpeta ActionPriorityLists del " +
            "proyecto SimulationCraft en GitHub o de lo que comparta alguien. Las de serie son de retail: " +
            "lo que no tenga equivalente en Forever queda desactivado y con el motivo.";
    }
}
