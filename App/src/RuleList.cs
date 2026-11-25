// La lista de prioridades como tarjetas: número, hechizo en negrita y debajo
// sus condiciones en palabras, con etiquetas de grupo y de desactivada.
// Se reordena arrastrando una tarjeta a otro sitio (o con los botones del
// editor). Cómo se ve cada tarjeta lo decide el editor (CardFor): la lista
// solo dibuja y avisa de lo que hace el usuario.

using System;
using System.Drawing;
using System.Windows.Forms;

namespace Analista.App
{
    sealed class RuleCard
    {
        public string Title;
        public string Detail;
        public string Group;       // "" si no tiene
        public bool Off;
        public bool Problem;       // el hechizo no está en la rotación
    }

    sealed class RuleList : ListBox
    {
        public Func<int, RuleCard> CardFor;
        public event Action<int, int> Moved;      // de, a

        int dragFrom = -1;
        Point dragStart;
        int dropAt = -1;

        public RuleList()
        {
            DrawMode = DrawMode.OwnerDrawFixed;
            ItemHeight = EditorStyle.CardHeight + EditorStyle.CardGap;
            IntegralHeight = false;
            AllowDrop = true;
            BorderStyle = BorderStyle.None;
            BackColor = Color.FromArgb(236, 239, 245);
            SetStyle(ControlStyles.OptimizedDoubleBuffer, true);
        }

        // Vuelve a pintar n tarjetas conservando la elegida.
        public void ShowCards(int count, int select)
        {
            BeginUpdate();
            Items.Clear();
            for (int i = 0; i < count; i++) Items.Add(i);
            SelectedIndex = count == 0 ? -1 : Math.Max(0, Math.Min(select, count - 1));
            EndUpdate();
        }

        protected override void OnDrawItem(DrawItemEventArgs e)
        {
            if (e.Index < 0 || CardFor == null) return;
            var g = e.Graphics;
            g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            Fill(g, BackColor, e.Bounds);
            var card = CardFor(e.Index);
            bool selected = (e.State & DrawItemState.Selected) != 0;
            var box = new Rectangle(e.Bounds.X + 4, e.Bounds.Y + EditorStyle.CardGap / 2, e.Bounds.Width - 10, EditorStyle.CardHeight);
            DrawBox(g, box, card, selected);
            DrawNumber(g, box, e.Index + 1, card.Off);
            DrawTexts(g, box, card);
            if (dropAt == e.Index) Fill(g, EditorStyle.DropLine, new Rectangle(box.X, e.Bounds.Y, box.Width, 3));
            if (dropAt == Items.Count && e.Index == Items.Count - 1) Fill(g, EditorStyle.DropLine, new Rectangle(box.X, e.Bounds.Bottom - 3, box.Width, 3));
        }

        static void DrawBox(Graphics g, Rectangle box, RuleCard card, bool selected)
        {
            Color back = selected ? EditorStyle.CardSelected : card.Off ? EditorStyle.CardOff : EditorStyle.CardBack;
            Fill(g, back, box);
            Stroke(g, selected ? EditorStyle.DropLine : EditorStyle.CardBorder, box);
        }

        static void DrawNumber(Graphics g, Rectangle box, int n, bool off)
        {
            var circle = new Rectangle(box.X + 10, box.Y + (box.Height - 28) / 2, 28, 28);
            using (var b = new SolidBrush(off ? EditorStyle.Muted : EditorStyle.Number)) g.FillEllipse(b, circle);
            TextRenderer.DrawText(g, n.ToString(), EditorStyle.Bold, circle, Color.White,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
        }

        static void DrawTexts(Graphics g, Rectangle box, RuleCard card)
        {
            int x = box.X + 48;
            int tagsWidth = DrawTags(g, box, card);
            var titleBox = new Rectangle(x, box.Y + 7, box.Right - x - tagsWidth - 8, 20);
            Color titleColor = card.Problem ? EditorStyle.Bad : card.Off ? EditorStyle.Muted : SystemColors.ControlText;
            TextRenderer.DrawText(g, card.Title, EditorStyle.Big, titleBox, titleColor, TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
            // Las condiciones pueden ocupar dos líneas; si no caben, "...".
            var detailBox = new Rectangle(x, box.Y + 29, box.Right - x - 10, 34);
            TextRenderer.DrawText(g, card.Detail, card.Off ? EditorStyle.Italic : EditorStyle.Normal, detailBox, EditorStyle.Muted,
                TextFormatFlags.WordBreak | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
        }

        // Etiquetas a la derecha del título; devuelve el ancho que ocupan.
        static int DrawTags(Graphics g, Rectangle box, RuleCard card)
        {
            int right = box.Right - 10;
            if (card.Off) right = DrawTag(g, "desactivada", EditorStyle.OffTag, right, box.Y + 8);
            if (card.Group.Length > 0) right = DrawTag(g, "grupo " + card.Group, EditorStyle.GroupTag, right, box.Y + 8);
            return box.Right - 10 - right;
        }

        static int DrawTag(Graphics g, string text, Color color, int right, int y)
        {
            Size size = TextRenderer.MeasureText(text, EditorStyle.Small);
            var rect = new Rectangle(right - size.Width - 8, y, size.Width + 8, 18);
            Fill(g, Color.FromArgb(30, color), rect);
            Stroke(g, color, rect);
            TextRenderer.DrawText(g, text, EditorStyle.Small, rect, color, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
            return rect.X - 6;
        }

        // Pinceles de usar y tirar: se liberan al momento (son recursos de
        // Windows y la lista se repinta mucho).
        static void Fill(Graphics g, Color color, Rectangle rect)
        {
            using (var b = new SolidBrush(color)) g.FillRectangle(b, rect);
        }

        static void Stroke(Graphics g, Color color, Rectangle rect)
        {
            using (var p = new Pen(color)) g.DrawRectangle(p, rect);
        }

        // ------------------------------------------------------------------
        // Arrastrar para reordenar
        // ------------------------------------------------------------------

        protected override void OnMouseDown(MouseEventArgs e)
        {
            base.OnMouseDown(e);
            dragFrom = e.Button == MouseButtons.Left ? IndexFromPoint(e.Location) : -1;
            dragStart = e.Location;
        }

        protected override void OnMouseMove(MouseEventArgs e)
        {
            base.OnMouseMove(e);
            if (dragFrom < 0 || e.Button != MouseButtons.Left) return;
            Size min = SystemInformation.DragSize;
            if (Math.Abs(e.X - dragStart.X) < min.Width && Math.Abs(e.Y - dragStart.Y) < min.Height) return;
            int from = dragFrom;
            dragFrom = -1;
            DoDragDrop(from, DragDropEffects.Move);
        }

        // Dónde caería: delante de la tarjeta bajo el ratón (o al final).
        int DropIndex(int screenX, int screenY)
        {
            Point p = PointToClient(new Point(screenX, screenY));
            int i = IndexFromPoint(p);
            if (i < 0) return Items.Count;
            Rectangle r = GetItemRectangle(i);
            return p.Y > r.Y + r.Height / 2 ? i + 1 : i;
        }

        protected override void OnDragOver(DragEventArgs e)
        {
            base.OnDragOver(e);
            if (!e.Data.GetDataPresent(typeof(int))) { e.Effect = DragDropEffects.None; return; }
            e.Effect = DragDropEffects.Move;
            int at = DropIndex(e.X, e.Y);
            if (at != dropAt) { dropAt = at; Invalidate(); }
        }

        protected override void OnDragLeave(EventArgs e)
        {
            base.OnDragLeave(e);
            dropAt = -1;
            Invalidate();
        }

        protected override void OnDragDrop(DragEventArgs e)
        {
            base.OnDragDrop(e);
            int from = (int)e.Data.GetData(typeof(int));
            int at = DropIndex(e.X, e.Y);
            dropAt = -1;
            Invalidate();
            // Al quitarla de su sitio, las de detrás suben una posición.
            int to = at > from ? at - 1 : at;
            var h = Moved;
            if (to != from && h != null) h(from, to);
        }
    }
}
