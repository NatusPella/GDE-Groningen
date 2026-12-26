namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private const double SeparationDistance = 0.62, HashCell = 2;
    private const int Buckets = 1024;

    private readonly int[] _bucket = new int[Buckets];
    private int[]? _chain;

    private static int Hash(long cx, long cy) => (int)((cx * 73856093 ^ cy * 19349663) & (Buckets - 1));

    private void BuildHash(long tick)
    {
        _chain ??= new int[_capacity];
        if (tick % 2 != 0) return;
        Array.Fill(_bucket, -1);
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i]) continue;
            var h = Hash((long)Math.Floor(_x[i] / HashCell), (long)Math.Floor(_y[i] / HashCell));
            _chain[i] = _bucket[h];
            _bucket[h] = i;
        }
    }

    private bool Fixed(int i) => _role[i] == Role.Vignette || _mood[i] == Mood.Down;

    /// <summary>People do not stand in each other.</summary>
    private void Separate(long tick)
    {
        if (tick % 2 != 0) return;
        for (var a = 0; a < _high; a++)
        {
            if (!_alive[a]) continue;
            long cx = (long)Math.Floor(_x[a] / HashCell), cy = (long)Math.Floor(_y[a] / HashCell);
            for (var ox = -1; ox <= 1; ox++)
            for (var oy = -1; oy <= 1; oy++)
            for (var b = _bucket[Hash(cx + ox, cy + oy)]; b >= 0; b = _chain![b])
            {
                if (b <= a || !_alive[b]) continue;
                double dx = _x[b] - _x[a], dy = _y[b] - _y[a];
                var d2 = dx * dx + dy * dy;
                if (d2 >= SeparationDistance * SeparationDistance) continue;
                bool fa = Fixed(a), fb = Fixed(b);
                if (fa && fb) continue;
                var d = Math.Sqrt(d2);
                if (d < 1e-3) (dx, dy, d) = (Math.Cos(a * 2.39996), Math.Sin(a * 2.39996), 1);
                var push = (SeparationDistance - Math.Min(d, SeparationDistance)) * 0.8;
                double ux = dx / d * push, uy = dy / d * push;
                if (!fa) Shove(a, fb ? -ux : -ux / 2, fb ? -uy : -uy / 2);
                if (!fb) Shove(b, fa ? ux : ux / 2, fa ? uy : uy / 2);
            }
        }
    }

    private void Shove(int i, double dx, double dy)
    {
        _x[i] += dx;
        _y[i] += dy;
        _pushX[i] = Math.Clamp(_pushX[i] + dx, -1, 1);
        _pushY[i] = Math.Clamp(_pushY[i] + dy, -1, 1);
    }
}
