using System.Globalization;
using System.Text.Json.Nodes;

namespace Gde.Baker;

/// <summary>
/// The routed signposts of wegwijzers.json.gz drawn as flat triangles and texts in metres: game/js/roadsigns/wayfinding.js
/// (the file), draw.js (the layout of a board) and sign_faces.mjs (paths to triangles). The boards of the catalogue do not
/// depend on the world and are frozen in data-src/scenery/signs.json.
/// </summary>
internal static class SignBoards
{
    private const string Red = "#c8161d", Blue = "#0b4f9c", White = "#f6f6f1";
    private static readonly string[] Kinds = ["K7", "K6", "K-plattegrond", "K7-bevestiging", "K-fiets"];
    // signfont.js: advance widths of Barlow Condensed SemiBold from character 32, in thousandths of the em
    private static readonly int[] Advance = [200,269,306,606,434,772,581,152,279,279,361,439,199,325,211,386,450,274,425,426,459,428,429,392,434,423,252,218,439,439,439,413,759,456,462,457,472,435,415,462,477,224,443,477,415,538,507,467,457,455,461,434,452,478,471,665,460,456,406,330,386,330,413,405,206,434,437,422,437,426,291,431,439,215,211,433,199,665,439,432,441,441,313,398,282,438,415,592,417,403,368,319,171,319,480,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,200,269,422,512,547,528,171,419,346,807,286,463,439,325,435,391,359,439,258,275,206,443,498,215,140,153,290,463,697,682,771,413,456,456,456,456,456,456,735,457,435,435,435,435,224,224,224,224,507,507,467,467,467,467,467,389,597,478,478,478,478,456,457,450,433,433,433,433,433,433,674,422,426,426,426,426,182,182,182,182,443,439,432,432,432,432,432,439,462,439,439,439,439,403,433,403];

    private abstract record Command(string Colour);
    private sealed record Fill(string Colour, string Path) : Command(Colour);
    private sealed record Stroke(string Colour, double Width, string Path) : Command(Colour);
    private sealed record Text(string Colour, string Value, double X, double Y, double Size, char Anchor, double MaxWidth) : Command(Colour);

    public sealed record Line(string Name, double Km);
    public sealed record Panel(double Degrees, List<Line> Lines);

    /// <summary>The boards of the file as the JSON objects Scenery.Load reads: x, y, a, w, h, layers, texts.</summary>
    public static JsonArray Read(JsonNode file)
    {
        var boards = new JsonArray();
        if ((int?)file["v"] != 1) return boards;
        var names = file["names"]!.AsArray().Select(n => (string)n!).ToArray();
        foreach (var b in file["boards"]!.AsArray())
        {
            var panels = b![4]!.AsArray().Select(p =>
            {
                var values = p!.AsArray();
                var lines = new List<Line>();
                for (var i = 1; i < values.Count; i += 2) lines.Add(new Line(names[(int)values[i]!], (double)values[i + 1]! / 10));
                return new Panel((double)values[0]!, lines);
            }).ToList();
            var (width, vh, commands) = Layout(Kinds[(int)b[0]!], panels);
            var w = width / 1000;
            var board = new JsonObject
            {
                ["x"] = (double)b[1]! / 10,
                ["y"] = (double)b[2]! / 10,
                ["a"] = (double)b[3]! / 1000,
                ["w"] = w,
                ["h"] = w * vh / 100,
            };
            Flatten(board, commands, w, vh);
            boards.Add((JsonNode)board);
        }
        return boards;
    }

    private static (double Width, double Vh, List<object> Commands) Layout(string kind, List<Panel> panels)
    {
        string background = kind == "K-fiets" ? White : Blue, ink = kind == "K-fiets" ? Red : White;
        var g = new List<object>();
        if (kind is "K7" or "K-fiets" or "K7-bevestiging")
        {
            var rows = panels.SelectMany(p => p.Lines.Select(l => (l.Name, l.Km, p.Degrees))).ToList();
            const double row = 18;
            var height = rows.Count * row + 6;
            g.Add(new Fill(background, Rect(0, 0, 100, height)));
            g.Add(new Stroke(ink, 1.2, Rect(1.5, 1.5, 97, height - 3)));
            for (var i = 0; i < rows.Count; i++)
            {
                var (name, km, deg) = rows[i];
                var cy = 3 + row * (i + 0.5);
                if (kind == "K7-bevestiging")
                {
                    g.Add(new Text(ink, name, 6, cy, 11, 's', 66));
                    g.Add(new Text(ink, Kilometres(km), 94, cy, 11, 'e', 0));
                    continue;
                }
                var right = deg > 20;
                double ax = right ? 88 : 12, a = deg * Math.PI / 180;
                // the arrow with its middle on (ax, cy), at the real angle of the branch
                g.Add(new Fill(ink, Arrow(ax - Math.Sin(a) * 6.5, cy + Math.Cos(a) * 6.5, 13, 3, deg, 2.2)));
                g.Add(new Text(ink, name, right ? 6 : 24, cy, 11, 's', kind == "K-fiets" ? 50 : 62));
                if (kind == "K-fiets") g.Add(new Text(ink, Kilometres(km), right ? 78 : 94, cy, 9, 'e', 0));
            }
            return (1800, height, g);
        }
        // advance signpost and roundabout map: square, the branches at their real angles
        const double vh = 100, cx = 50, centre = 56;
        g.Add(new Fill(background, Rect(0, 0, 100, vh)));
        g.Add(new Stroke(ink, 1.5, Rect(2, 2, 96, vh - 4)));
        var roundabout = kind == "K-plattegrond";
        if (roundabout)
        {
            g.Add(new Stroke(ink, 5, Circle(cx, centre, 9)));
            g.Add(new Fill(ink, Rect(47.5, centre + 9, 5, 26)));
        }
        else g.Add(new Fill(ink, Rect(47, centre, 6, 34)));
        foreach (var p in panels)
        {
            double a = p.Degrees * Math.PI / 180, r0 = roundabout ? 9 : 0;
            const double length = 24;
            double sx = cx + Math.Sin(a) * r0, sy = centre - Math.Cos(a) * r0;
            g.Add(new Fill(ink, Arrow(sx, sy, length, 5, p.Degrees, 2)));
            double tx = sx + Math.Sin(a) * (length + 2), ty = sy - Math.Cos(a) * (length + 2);
            var side = Math.Sin(a) > 0.35 ? 1 : Math.Sin(a) < -0.35 ? -1 : 0;
            var up = Math.Cos(a) > 0.3;
            var lines = p.Lines.Take(2).ToList();
            for (var i = 0; i < lines.Count; i++)
            {
                var above = Math.Max(7, ty - 5 - (lines.Count - 1 - i) * 9);
                if (side == 0) g.Add(new Text(ink, lines[i].Name, 50, above, 7.5, 'm', 40));
                else g.Add(new Text(ink, lines[i].Name, side > 0 ? 95 : 5, up ? above : Math.Min(93, ty + 7 + i * 9), 7.5, side > 0 ? 'e' : 's', 30));
            }
        }
        return (2400, vh, g);
    }

    private static string Kilometres(double km) =>
        km >= 10 ? Number(JsMath.Round(km)) : Number(JsMath.Round(km * 10) / 10).Replace('.', ',');

    private static string Number(double v) => v == 0 ? "0" : v.ToString(CultureInfo.InvariantCulture);
    private static string N1(double v) => Number(JsMath.Round(v * 10) / 10);

    private static string Polygon(params (double X, double Y)[] points) =>
        "M" + string.Join("L", points.Select(p => N1(p.X) + " " + N1(p.Y))) + "Z";

    private static string Rect(double x, double y, double w, double h) => Polygon((x, y), (x + w, y), (x + w, y + h), (x, y + h));

    private static string Circle(double cx, double cy, double r) =>
        $"M{N1(cx - r)} {N1(cy)}a{N1(r)} {N1(r)} 0 1 0 {N1(2 * r)} 0a{N1(r)} {N1(r)} 0 1 0 {N1(-2 * r)} 0Z";

    // catalog.js arrowPath: the point towards deg (0 up, clockwise), from (cx, cy) with length len
    private static string Arrow(double cx, double cy, double len, double w, double deg, double head)
    {
        double a = deg * Math.PI / 180, hw = w * head / 2, hl = w * head * 0.9, c = Math.Cos(a), s = Math.Sin(a);
        (double, double)[] points = [(-w / 2, 0), (-w / 2, -len + hl), (-hw, -len + hl), (0, -len), (hw, -len + hl), (w / 2, -len + hl), (w / 2, 0)];
        return Polygon(points.Select(p =>
        {
            double x = cx + p.Item1, y = cy + p.Item2;
            return (cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c);
        }).ToArray());
    }

    private static double TextWidth(string text, double size)
    {
        double w = 0;
        foreach (var ch in text.EnumerateRunes())
        {
            // signfont.js takes the first UTF-16 unit of the character
            var c = (ch.Value > 0xffff ? 0xd800 + ((ch.Value - 0x10000) >> 10) : ch.Value) - 32;
            w += c >= 0 && c < Advance.Length && Advance[c] != 0 ? Advance[c] : Advance[48 - 32];
        }
        return w * size / 1000;
    }

    private sealed class Path
    {
        public readonly List<(double X, double Y)> Points = [];
        public bool Closed;
    }

    // the path commands the boards use: M, L, Z and the relative arc of a circle
    private static List<Path> Subpaths(string d)
    {
        var paths = new List<Path>();
        (double X, double Y) at = (0, 0), start = (0, 0);
        Path? path = null;
        var command = ' ';
        var i = 0;
        double Next()
        {
            while (d[i] == ' ') i++;
            var from = i;
            if (d[i] == '-') i++;
            while (i < d.Length && (char.IsAsciiDigit(d[i]) || d[i] == '.')) i++;
            return double.Parse(d.AsSpan(from, i - from), CultureInfo.InvariantCulture);
        }
        while (i < d.Length)
        {
            if (d[i] == ' ') { i++; continue; }
            if (char.IsAsciiLetter(d[i])) command = d[i++];
            switch (command)
            {
                case 'Z':
                    if (path is not null) path.Closed = true;
                    at = start;
                    path = null;
                    command = ' ';
                    break;
                case 'M':
                    at = start = (Next(), Next());
                    paths.Add(path = new Path());
                    path.Points.Add(at);
                    command = 'L';
                    break;
                case 'L':
                    Add((Next(), Next()));
                    break;
                case 'a':
                    double rx = Next(), ry = Next(), turn = Next() * Math.PI / 180, large = Next(), sweep = Next();
                    var to = (at.X + Next(), at.Y + Next());
                    foreach (var p in Arc(at, to, rx, ry, turn, large, sweep)) Add(p);
                    break;
                default:
                    throw new InvalidOperationException($"unknown path command {command} in {d}");
            }
        }
        return paths.Where(p => p.Points.Count > 1).ToList();

        void Add((double X, double Y) p)
        {
            if (path is null)
            {
                paths.Add(path = new Path());
                path.Points.Add(at);
            }
            path.Points.Add(p);
            at = p;
        }
    }

    // SVG implementation notes, F.6: from the end points to the centre
    private static IEnumerable<(double X, double Y)> Arc((double X, double Y) from, (double X, double Y) to, double rx, double ry, double turn, double large, double sweep)
    {
        rx = Math.Abs(rx);
        ry = Math.Abs(ry);
        if (rx == 0 || ry == 0 || from == to) return [to];
        double cos = Math.Cos(turn), sin = Math.Sin(turn);
        double dx = (from.X - to.X) / 2, dy = (from.Y - to.Y) / 2;
        double x1 = cos * dx + sin * dy, y1 = -sin * dx + cos * dy;
        var grow = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry);
        if (grow > 1)
        {
            rx *= Math.Sqrt(grow);
            ry *= Math.Sqrt(grow);
        }
        var top = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
        var k = (large == sweep ? -1 : 1) * Math.Sqrt(Math.Max(0, top) / (rx * rx * y1 * y1 + ry * ry * x1 * x1));
        double cx1 = k * rx * y1 / ry, cy1 = -k * ry * x1 / rx;
        double cx = cos * cx1 - sin * cy1 + (from.X + to.X) / 2, cy = sin * cx1 + cos * cy1 + (from.Y + to.Y) / 2;
        var a0 = Math.Atan2((y1 - cy1) / ry, (x1 - cx1) / rx);
        var by = Math.Atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - a0;
        if (sweep != 0 && by < 0) by += 2 * Math.PI;
        if (sweep == 0 && by > 0) by -= 2 * Math.PI;
        var n = (int)Math.Max(1, Math.Ceiling(Math.Abs(by) / (Math.PI / 8)));
        return Enumerable.Range(0, n).Select(i =>
        {
            if (i == n - 1) return to;
            var a = a0 + by * (i + 1) / n;
            double x = rx * Math.Cos(a), y = ry * Math.Sin(a);
            return (cx + cos * x - sin * y, cy + sin * x + cos * y);
        });
    }

    // a filled path of a board is one ring
    private static List<(double X, double Y)> Triangles(List<Path> paths)
    {
        if (paths.Count != 1) throw new InvalidOperationException("sign board: a filled path with holes");
        var ring = paths[0].Points.ToList();
        if (ring.Count > 0 && JsMath.Hypot(ring[0].X - ring[^1].X, ring[0].Y - ring[^1].Y) < 1e-6) ring.RemoveAt(ring.Count - 1);
        return ring.Count > 2 ? Earcut.Triangulate(ring).Select(i => ring[i]).ToList() : [];
    }

    // a quad per segment and a small fan at every corner
    private static List<(double X, double Y)> Stroked(List<Path> paths, double width)
    {
        var result = new List<(double X, double Y)>();
        var h = width / 2;
        foreach (var r in paths)
        {
            var p = r.Closed ? [.. r.Points, r.Points[0]] : r.Points;
            for (var i = 1; i < p.Count; i++)
            {
                var ((ax, ay), (bx, by)) = (p[i - 1], p[i]);
                var l = JsMath.Hypot(bx - ax, by - ay);
                if (l < 1e-6) continue;
                double nx = -(by - ay) / l * h, ny = (bx - ax) / l * h;
                (double, double) q0 = (ax + nx, ay + ny), q1 = (bx + nx, by + ny), q2 = (bx - nx, by - ny), q3 = (ax - nx, ay - ny);
                result.AddRange([q0, q1, q2, q0, q2, q3]);
                if (i >= p.Count - 1 && !r.Closed) continue;
                for (var k = 0; k < 8; k++)
                {
                    double a = k * Math.PI / 4, b = a + Math.PI / 4;
                    result.AddRange([(bx, by), (bx + h * Math.Cos(a), by + h * Math.Sin(a)), (bx + h * Math.Cos(b), by + h * Math.Sin(b))]);
                }
            }
        }
        return result;
    }

    private static void Flatten(JsonObject board, List<object> commands, double width, double vh)
    {
        var unit = width / 100;
        static double Round(double v) => JsMath.Round(v * 10000) / 10000;
        (double X, double Y) Place(double x, double y) => (Round((x - 50) * unit), Round((vh / 2 - y) * unit));
        var layers = new List<(string Colour, List<double> Values)>();
        var texts = new JsonArray();
        foreach (var command in commands)
        {
            if (command is Text t)
            {
                if (t.Value.Length == 0) continue;
                // the game places text by its middle; a line set from one side gets exactly the width it was placed with
                var max = t.MaxWidth != 0 ? t.MaxWidth : 90;
                var w = Math.Min(TextWidth(t.Value, t.Size), max);
                var (mx, my) = Place(t.Anchor == 's' ? t.X + w / 2 : t.Anchor == 'e' ? t.X - w / 2 : t.X, t.Y);
                texts.Add((JsonNode)new JsonArray(t.Colour, t.Value, mx, my, Round(t.Size * unit), Round((t.Anchor == 'm' ? max : w) * unit)));
                continue;
            }
            var points = command is Fill f ? Triangles(Subpaths(f.Path)) : Stroked(Subpaths(((Stroke)command).Path), ((Stroke)command).Width);
            if (points.Count == 0) continue;
            var colour = ((Command)command).Colour;
            if (layers.Count == 0 || layers[^1].Colour != colour) layers.Add((colour, []));
            foreach (var p in points)
            {
                var (x, y) = Place(p.X, p.Y);
                layers[^1].Values.Add(x);
                layers[^1].Values.Add(y);
            }
        }
        board["layers"] = new JsonArray(layers.Select(l => (JsonNode)new JsonArray(l.Colour, new JsonArray(l.Values.Select(v => (JsonNode)v).ToArray()))).ToArray());
        board["texts"] = texts;
    }
}
