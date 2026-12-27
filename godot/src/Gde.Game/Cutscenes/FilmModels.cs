using Gde.Countryside;
using Gde.Game;
using Gde.Game.Countryside;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Cutscenes;

/// <summary>
/// The props of a film that the game has a real model of: the vehicles of the traffic and the animals of the fields.
/// Null for everything else, which <see cref="PropShapes"/> draws.
/// </summary>
internal sealed class FilmModels(VehicleCatalog catalog)
{
    private readonly AnimalMeshes _animals = new(GamePaths.Asset("models", "dieren"));

    private static string? Vehicle(string kind) => kind switch
    {
        "auto" => "escapade", "politie" => "politie", "bakkie" => "laadbak", "bestelbus" => "klusbus", "kantoorwagen" => "bezorgbus",
        "limo" => "trekkerlimo", "snackwagen" => "fjordfrituur", "streekbus" => "streekbus", "tankwagen" => "tankwagen", "trekker" => "trekker",
        "scooter" => "snorscooter", "fiets" => "stadsfiets", _ => null,
    };

    public Node3D? Build(string kind)
    {
        if (kind is "koe" or "schaap")
            // the animals look along +X, a prop along +Z
            return Wrap(new MeshInstance3D { Mesh = _animals.Still(kind == "koe" ? AnimalKind.Cow : AnimalKind.Sheep), Rotation = new Vector3(0, -Mathf.Pi / 2, 0) });
        if (Vehicle(kind) is not { } id || catalog.All.FirstOrDefault(s => s.Id == id) is not { } spec) return null;
        var instance = new MeshInstance3D { Mesh = Models.Mesh(spec) };
        Models.Apply(instance, Models.DefaultPaint(spec));
        return Wrap(instance);
    }

    private static Node3D Wrap(Node3D child)
    {
        var node = new Node3D();
        node.AddChild(child);
        return node;
    }
}
