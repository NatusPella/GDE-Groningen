namespace Gde.Baker.Models;

/// <summary>A point or direction in a model's frame (metres, y up), in the doubles JavaScript computes with.</summary>
internal readonly record struct V3(double X, double Y, double Z)
{
    public static V3 operator +(V3 a, V3 b) => new(a.X + b.X, a.Y + b.Y, a.Z + b.Z);

    public static V3 operator -(V3 a, V3 b) => new(a.X - b.X, a.Y - b.Y, a.Z - b.Z);

    public static V3 operator *(V3 a, double f) => new(a.X * f, a.Y * f, a.Z * f);

    public static V3 Cross(V3 a, V3 b) => new(a.Y * b.Z - a.Z * b.Y, a.Z * b.X - a.X * b.Z, a.X * b.Y - a.Y * b.X);

    public static double Dot(V3 a, V3 b) => a.X * b.X + a.Y * b.Y + a.Z * b.Z;

    /// <summary>a.lerp(b, t) of three.js.</summary>
    public static V3 Lerp(V3 a, V3 b, double t) => new(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t, a.Z + (b.Z - a.Z) * t);

    public double Length => Math.Sqrt(X * X + Y * Y + Z * Z);

    public V3 Normalised
    {
        get
        {
            var l = Length;
            return this * (1 / (l == 0 ? 1 : l));
        }
    }
}

/// <summary>A point in a wall frame or on a ground plan: the [u, v] or [x, z] pairs of the builders.</summary>
internal readonly record struct V2(double X, double Y);

/// <summary>THREE.Matrix4 as far as the builders use it: translate, rotate (Euler order XYZ), scale; applied to points.</summary>
internal sealed class Matrix4
{
    // column major, as three.js keeps it
    private readonly double[] _e = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

    public static Matrix4 Identity() => new();

    /// <summary>composeMatrix of pixelart3d.js: position, rotation (radians, Euler order XYZ) and scale.</summary>
    public static Matrix4 Compose(double x, double y, double z, double rx = 0, double ry = 0, double rz = 0, double sx = 1, double sy = 1, double sz = 1)
    {
        double c1 = Jm.Cos(rx / 2), c2 = Jm.Cos(ry / 2), c3 = Jm.Cos(rz / 2);
        double s1 = Jm.Sin(rx / 2), s2 = Jm.Sin(ry / 2), s3 = Jm.Sin(rz / 2);
        var qx = s1 * c2 * c3 + c1 * s2 * s3;
        var qy = c1 * s2 * c3 - s1 * c2 * s3;
        var qz = c1 * c2 * s3 + s1 * s2 * c3;
        var qw = c1 * c2 * c3 - s1 * s2 * s3;
        return FromQuaternion(new V3(x, y, z), qx, qy, qz, qw, new V3(sx, sy, sz));
    }

    public static Matrix4 FromQuaternion(V3 position, double x, double y, double z, double w, V3 scale)
    {
        var m = new Matrix4();
        var te = m._e;
        double x2 = x + x, y2 = y + y, z2 = z + z;
        double xx = x * x2, xy = x * y2, xz = x * z2;
        double yy = y * y2, yz = y * z2, zz = z * z2;
        double wx = w * x2, wy = w * y2, wz = w * z2;
        double sx = scale.X, sy = scale.Y, sz = scale.Z;
        te[0] = (1 - (yy + zz)) * sx;
        te[1] = (xy + wz) * sx;
        te[2] = (xz - wy) * sx;
        te[4] = (xy - wz) * sy;
        te[5] = (1 - (xx + zz)) * sy;
        te[6] = (yz + wx) * sy;
        te[8] = (xz + wy) * sz;
        te[9] = (yz - wx) * sz;
        te[10] = (1 - (xx + yy)) * sz;
        te[12] = position.X;
        te[13] = position.Y;
        te[14] = position.Z;
        return m;
    }

    /// <summary>this * b, as a.multiply(b) of three.js; this stays as it was.</summary>
    public Matrix4 Times(Matrix4 b)
    {
        var m = new Matrix4();
        for (var column = 0; column < 4; column++)
            for (var row = 0; row < 4; row++)
                m._e[4 * column + row] = _e[row] * b._e[4 * column] + _e[4 + row] * b._e[4 * column + 1]
                    + _e[8 + row] * b._e[4 * column + 2] + _e[12 + row] * b._e[4 * column + 3];
        return m;
    }

    public V3 Apply(V3 v)
    {
        var e = _e;
        var w = 1 / (e[3] * v.X + e[7] * v.Y + e[11] * v.Z + e[15]);
        return new(
            (e[0] * v.X + e[4] * v.Y + e[8] * v.Z + e[12]) * w,
            (e[1] * v.X + e[5] * v.Y + e[9] * v.Z + e[13]) * w,
            (e[2] * v.X + e[6] * v.Y + e[10] * v.Z + e[14]) * w);
    }

    /// <summary>The sign of the determinant of an affine matrix: negative means the faces turn inside out.</summary>
    public double Determinant
    {
        get
        {
            var e = _e;
            return e[0] * (e[5] * e[10] - e[9] * e[6]) - e[4] * (e[1] * e[10] - e[9] * e[2]) + e[8] * (e[1] * e[6] - e[5] * e[2]);
        }
    }
}
