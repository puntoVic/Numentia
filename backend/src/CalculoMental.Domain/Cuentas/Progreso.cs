using System.Text.RegularExpressions;
using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Cuentas;

/// <summary>
/// Lo que ha conseguido un niño, tal como lo guarda la app y como va en el archivo de copia. El servidor no lo lee ni lo usa:
/// solo mira que tenga la forma y el tamaño que debe.
/// </summary>
public sealed partial class Progreso
{
    /// <summary>Hoy un niño que juega a todo tiene unos treinta.</summary>
    public const int MaximoDeDatos = 100;

    /// <summary>
    /// Más del doble de lo que ocupa quien juega diez partidas al día durante ocho semanas. Aunque cada letra se escribiera de la
    /// forma más larga, cabría en los 2 MB que admite Cosmos DB.
    /// </summary>
    public const int MaximoDeLetras = 300_000;

    public Progreso(string dibujo, IReadOnlyDictionary<string, string> datos)
    {
        ArgumentNullException.ThrowIfNull(dibujo);
        ArgumentNullException.ThrowIfNull(datos);

        if (!FormaDelDibujo().IsMatch(dibujo))
        {
            throw new ExcepcionDeDominio("Ese dibujo no tiene la forma esperada.");
        }

        // Los valores vienen de un JSON, donde puede haber un nulo aunque el tipo diga que no.
        if (datos.Count > MaximoDeDatos || datos.Any(d => d.Value is null || !FormaDeLaClave().IsMatch(d.Key)))
        {
            throw new ExcepcionDeDominio("El progreso tiene algo que no es de un niño.");
        }

        if (datos.Sum(d => (long)d.Key.Length + d.Value.Length) > MaximoDeLetras)
        {
            throw new ExcepcionDeDominio("El progreso ocupa demasiado.");
        }

        Dibujo = dibujo;
        Datos = datos;
    }

    public string Dibujo { get; }

    public IReadOnlyDictionary<string, string> Datos { get; }

    [GeneratedRegex(@"^[a-z]{1,20}\z")]
    private static partial Regex FormaDelDibujo();

    // La misma regla que la app: ni la lista de niños ni lo de otro, que empiezan por «nino».
    [GeneratedRegex(@"^(?!ninos?(?::|\z))[A-Za-z0-9_:-]{1,60}\z")]
    private static partial Regex FormaDeLaClave();
}
