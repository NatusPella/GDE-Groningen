using Gde.Core;

namespace Gde.Activities;

/// <summary>A photo taken from <c>(X, Y)</c>: the direction in the plane (radians, 0 east) and the horizontal angle of view.</summary>
public sealed record PhotoTaken(PlayerId Player, double X, double Y, double Heading, double Fov) : ICommand
{
    /// <summary>The distance from where the photo was taken.</summary>
    public double From(double x, double y) => Math.Sqrt((x - X) * (x - X) + (y - Y) * (y - Y));
}

// A landmark or work of art that stands in your photo counts as found, also from a distance (game/js/fotodoel.js).
public sealed partial class ActivitySystem
{
    public const double PhotoReach = 140, PhotoMin = 6, PhotoLeash = 100;
    /// <summary>A statue is small: it only counts from closer by.</summary>
    public const double ArtPhotoReach = 60;
    private const string Landmarks = "herkenningspunten", Art = "kunstwerken";

    public static bool InPhoto(double x, double y, double heading, double fov, double targetX, double targetY)
    {
        double dx = targetX - x, dy = targetY - y, d = Math.Sqrt(dx * dx + dy * dy);
        if (!(d >= PhotoMin && d <= PhotoReach)) return false;
        return (Math.Cos(heading) * dx + Math.Sin(heading) * dy) / d >= Math.Cos(Math.Clamp(fov, 0.1, 2.7) / 2) - 1e-9;
    }

    private void Photograph(PhotoTaken photo, SimContext context)
    {
        if (context.Find(photo.Player) is not { } player || !double.IsFinite(photo.Heading + photo.Fov)
            || !(player.Position.DistanceTo(new WorldPos(photo.X, photo.Y)) <= PhotoLeash)) return;
        var items = Items();
        for (var i = 0; i < items.Length; i++)
        {
            var item = items[i];
            if (item.Set is Landmarks or Art && !HasFound(player.Id, item.Set, item.Id)
                && InPhoto(photo.X, photo.Y, photo.Heading, photo.Fov, item.X, item.Y)
                && (item.Set == Landmarks || photo.From(item.X, item.Y) <= ArtPhotoReach)) Collect(player.Id, item, context);
        }
    }
}
