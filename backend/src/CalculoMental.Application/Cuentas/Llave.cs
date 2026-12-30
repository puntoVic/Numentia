using System.Text.RegularExpressions;

namespace CalculoMental.Application.Cuentas;

/// <summary>Lo que guarda el dispositivo para seguir dentro. El servidor solo tiene la huella del secreto.</summary>
public sealed partial record Llave(string Familia, string Sesion, string Secreto)
{
    /// <summary>Viene de fuera: nulo si no tiene exactamente la forma de una llave.</summary>
    public static Llave? Leer(string? texto) =>
        texto is not null && Forma().Match(texto) is { Success: true } m ? new(m.Groups[1].Value, m.Groups[2].Value, m.Groups[3].Value) : null;

    public override string ToString() => $"{Familia}.{Sesion}.{Secreto}";

    [GeneratedRegex(@"^([0-9a-f]{32})\.([0-9a-f]{16})\.([0-9a-f]{64})\z")]
    private static partial Regex Forma();
}
