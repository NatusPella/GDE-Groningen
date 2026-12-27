using Gde.Core;

namespace Gde.Activities;

/// <summary>A photo taken from <c>(X, Y)</c>: the direction in the plane (radians, 0 east) and the horizontal angle of view.</summary>
public sealed record PhotoTaken(PlayerId Player, double X, double Y, double Heading, double Fov) : ICommand;

// A landmark that stands in your photo counts as found, also from a distance (game/js/fotodoel.js).
public sealed partial class ActivitySystem
{
    public const double PhotoReach = 140, PhotoMin = 6, PhotoLeash = 100;
    private const string Landmarks = "herkenningspunten";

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
            if (item.Set == Landmarks && !HasFound(player.Id, item.Set, item.Id)
                && InPhoto(photo.X, photo.Y, photo.Heading, photo.Fov, item.X, item.Y)) Collect(player.Id, item, context);
        }
    }
}
