using Gde.Countryside;
using Gde.Game;
using Godot;

namespace Gde.Cutscenes;

/// <summary>The props of a film from the model register; null leaves the plain shape.</summary>
internal static class FilmModels
{
    public static Node3D? Build(string kind) => kind switch
    {
        "koe" => ModelRegister.Animal(AnimalKind.Cow),
        "schaap" => Wrap(ModelRegister.Node(ModelRegister.Sheep)),
        "kat" => Wrap(ModelRegister.Node(ModelRegister.Cat())),
        "duif" => Wrap(ModelRegister.Node(ModelRegister.Pigeon)),
        "botsauto" => Wrap(ModelRegister.Node(ModelRegister.BumperCar(new Color(0.75f, 0.19f, 0.42f)))),
        // a size down, the cameras were set for a low trailer
        "frituuraanhanger" => Wrap(Scaled(ModelRegister.Node(ModelRegister.FryTrailer), 0.8f)),
        "stoptrein" => Wrap(ModelRegister.Extra("trein-gtw-car-kop", new Color(0.95f, 0.78f, 0.1f))),
        "luchtballon" => Wrap(ModelRegister.FilmBalloon()),
        "vliegtuig" => Wrap(ModelRegister.Extra("kist", new Color(0.93f, 0.93f, 0.9f))),
        "lijnvliegtuig" => Airliner(),
        _ => FilmVehicles.Id(kind) is { } id ? Wrap(ModelRegister.Vehicle(id)) : null,
    };

    // the passenger plane of Tureluur Air, the one Tammo sits in: white, a blue tail, a jet under each wing
    private static Node3D Airliner()
    {
        var plane = new Node3D();
        StandardMaterial3D Paint(uint rgb) => new() { AlbedoColor = new Color((rgb << 8) | 0xff), Roughness = 0.6f };
        var (white, blue, dark, grey) = (Paint(0xeceae4), Paint(0x2a4f7a), Paint(0x1c2028), Paint(0xb9bdc4));
        void Add(Mesh mesh, Material paint, Vector3 at, Vector3 turn = default, Vector3? scale = null)
        {
            var piece = new MeshInstance3D { Mesh = mesh, MaterialOverride = paint, Position = at, RotationDegrees = turn };
            if (scale is { } by) piece.Scale = by;
            plane.AddChild(piece);
        }
        static BoxMesh Box(float w, float h, float l) => new() { Size = new Vector3(w, h, l) };
        static CylinderMesh Tube(float front, float back, float length) => new() { TopRadius = front, BottomRadius = back, Height = length, RadialSegments = 14, Rings = 0 };
        // the fuselage along +Z, a round nose and a tail that runs to a point
        Add(Tube(1.4f, 1.4f, 19), white, new(0, 2.6f, 0), new(90, 0, 0));
        Add(new SphereMesh { Radius = 1.4f, Height = 2.8f, RadialSegments = 14, Rings = 8 }, white, new(0, 2.6f, 9.5f), scale: new(1, 1, 1.9f));
        Add(Tube(0.3f, 1.4f, 6), white, new(0, 2.9f, -12.4f), new(-90, -0, 0));
        // windows along both sides, the cockpit, and the stripe of the airline
        foreach (var side in new[] { -1f, 1f })
        {
            for (var z = -7.5f; z <= 7.5f; z += 0.9f) Add(Box(0.06f, 0.4f, 0.32f), dark, new(side * 1.39f, 3.0f, z));
            Add(Box(0.06f, 0.2f, 18.6f), blue, new(side * 1.385f, 2.35f, 0));
            // swept wings, an engine under each, the tail planes
            Add(Box(11.5f, 0.22f, 2.6f), grey, new(side * 6.4f, 2.0f, -1.0f), new(0, side * 17, 0));
            Add(Box(0.14f, 1.0f, 0.9f), blue, new(side * 11.9f, 2.5f, -2.9f));
            Add(Tube(0.68f, 0.55f, 2.9f), white, new(side * 4.6f, 1.25f, 0.5f), new(90, 0, 0));
            Add(Tube(0.55f, 0.55f, 0.1f), dark, new(side * 4.6f, 1.25f, 1.97f), new(90, 0, 0));
            Add(Box(4.4f, 0.16f, 1.5f), grey, new(side * 2.4f, 3.1f, -13.4f), new(0, side * 18, 0));
        }
        Add(Box(1.3f, 0.5f, 0.9f), dark, new(0, 3.45f, 10.6f), new(32, 0, 0));
        Add(Box(0.24f, 4.6f, 2.7f), blue, new(0, 5.4f, -12.6f), new(-28, 0, 0));
        // on its wheels
        foreach (var (x, z) in new[] { (0f, 8f), (-2f, -1.4f), (2f, -1.4f) })
        {
            Add(Box(0.14f, 1.1f, 0.14f), grey, new(x, 0.95f, z));
            Add(Tube(0.45f, 0.45f, 0.4f), dark, new(x, 0.45f, z), new(0, 0, 90));
        }
        return plane;
    }

    private static Node3D Scaled(Node3D node, float scale)
    {
        node.Scale = Vector3.One * scale;
        return node;
    }

    private static Node3D Wrap(Node3D child)
    {
        var node = new Node3D();
        node.AddChild(child);
        return node;
    }
}
