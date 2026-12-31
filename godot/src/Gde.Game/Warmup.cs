using Gde.Countryside;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// What is built once behind the loading screen, so that its pipelines are there before somebody opens or meets it.
/// Every class with a small 3D picture is in <see cref="Views"/> (RulesCodeTests), and the vehicles come from the data:
/// a new weapon, vehicle family or side job is warmed without a line here.
/// </summary>
internal static class Warmup
{
    /// <summary>The small 3D pictures of shops, menus and the journal and the insides of the homes, each made when its turn comes.</summary>
    /// <param name="few">A phone: one of each kind of picture for its shaders; the rest is built when it is first opened.</param>
    public static IEnumerable<Func<Control>> Views(VehicleCatalog vehicles, IEnumerable<string> jobVehicles, IEnumerable<string> weapons, bool few = false)
    {
        // turning on its floor for one of every family and for the side jobs; of the others the mesh is built here too
        var turning = vehicles.All.GroupBy(s => s.Family).Select(g => g.First())
            .Concat(jobVehicles.Select(id => vehicles[id])).ToHashSet();
        foreach (var spec in few ? turning : vehicles.All.AsEnumerable())
            yield return () => new Ui.Shops.VehiclePreviewView(spec, TuningParts.None, still: !turning.Contains(spec));
        yield return () => new Ui.Shops.ItemPreviewView(GD.Load<Texture2D>(Ui.Shops.ShopArt.Folder + "eierbal.webp"));
        foreach (var weapon in few ? weapons.Take(1) : weapons)
        {
            yield return () => new Ui.Shops.WeaponView(weapon, false);
            yield return () => new Ui.Shops.WeaponView(weapon, true);
        }
        yield return () => new Business.PortraitPreview("tammo");
        // every implement and animal has a model of its own; one crop stands for all
        foreach (var key in few ? ["ploeg", "melkvee"] : (string[])["ploeg", "zaaimachine", "rooier", "cultivator", "spuit", "melkvee", "schapen", "kippen", "graan"])
            yield return () => new Business.FarmPreview(key);
        var figure = new Figure();
        yield return () => new Wardrobe.FigurePreview(figure);
        var rooms = Street.HomeRoomView.Rooms(((Wardrobe.IFigurePages)figure).Figure);
        foreach (var room in few ? rooms.Take(1) : rooms) yield return room;
    }

    /// <summary>
    /// What only comes into the world after it is bought or hired: the implements behind the tractor, the crops and the
    /// edge of a field, the herds and the line to drive along. One of each, drawn as their views draw them.
    /// </summary>
    public static IEnumerable<Node3D> Bought(Countryside.AnimalMeshes animals)
    {
        foreach (var task in Enum.GetValues<Gde.Economy.FarmTask>()) yield return Driving.TractorGearView.Model(task);
        foreach (var mesh in (Mesh?[])[Countryside.CropMeshes.Create("graan", 2), Countryside.CropMeshes.Mass("graan", 2)])
            if (mesh is not null) yield return One(mesh, false, false);
        foreach (var herd in (Mesh[])[ModelRegister.Herd(AnimalKind.Sheep), ModelRegister.Chicken, animals.Still(AnimalKind.Cow)])
            yield return One(herd, false, true);
        yield return One(Livelihood.FarmFieldView.Cell(), true, false);
        yield return new MeshInstance3D { Mesh = Livelihood.FieldWorkView.GuideLine(), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
    }

    private static MultiMeshInstance3D One(Mesh mesh, bool colours, bool shadows)
    {
        var many = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = colours, Mesh = mesh, InstanceCount = 1 };
        many.SetInstanceTransform(0, Transform3D.Identity);
        if (colours) many.SetInstanceColor(0, Colors.White);
        return new MultiMeshInstance3D
        {
            Multimesh = many,
            CastShadow = shadows ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off,
        };
    }

    // asked for every frame: made once
    private sealed class Figure : Wardrobe.IFigurePages
    {
        private Characters.PersonStyle? _style;

        Characters.PersonStyle Wardrobe.IFigurePages.Figure()
        {
            if (_style is not null) return _style;
            var catalog = Gde.Wardrobe.WardrobeCatalog.Load(GamePaths.DataSource("wardrobe"));
            return _style = Characters.PersonStyle.From(catalog, Gde.Wardrobe.Hero.Tammo, catalog.Data.DefaultWorn[Gde.Wardrobe.Heroes.Id(Gde.Wardrobe.Hero.Tammo)], null);
        }
    }
}
