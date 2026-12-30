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
        _ => FilmVehicles.Id(kind) is { } id ? Wrap(ModelRegister.Vehicle(id)) : null,
    };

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
