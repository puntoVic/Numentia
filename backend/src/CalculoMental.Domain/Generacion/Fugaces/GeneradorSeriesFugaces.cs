using CalculoMental.Domain.Comun;

namespace CalculoMental.Domain.Generacion.Fugaces;

/// <summary>
/// Genera en memoria las series de «Números fugaces», como el resto de retos: no hay banco de series.
/// La dificultad la elige el niño (cuántos números y a qué velocidad). La velocidad solo cambia
/// cuánto tiempo se ve cada número en la tablet, así que aquí no interviene.
/// </summary>
public sealed class GeneradorSeriesFugaces
{
    public const int MaximoRondas = 10;

    private const int ReintentosAntiRepeticion = 20;

    public SerieFugaz Generar(int cantidad, Random azar)
    {
        ArgumentNullException.ThrowIfNull(azar);

        if (cantidad is < SerieFugaz.MinimoNumeros or > SerieFugaz.MaximoNumeros)
        {
            throw new ExcepcionDeDominio($"Una serie tiene entre {SerieFugaz.MinimoNumeros} y {SerieFugaz.MaximoNumeros} números.");
        }

        var numeros = new int[cantidad];
        numeros[0] = azar.Next(SerieFugaz.CifraMinima, SerieFugaz.CifraMaxima + 1);

        for (var i = 1; i < cantidad; i++)
        {
            // Una de las otras 8 cifras, todas con la misma probabilidad: nunca la anterior.
            var cifra = azar.Next(SerieFugaz.CifraMinima, SerieFugaz.CifraMaxima);
            numeros[i] = cifra >= numeros[i - 1] ? cifra + 1 : cifra;
        }

        return new SerieFugaz(numeros);
    }

    /// <summary>Todas las rondas de una partida, sin repetir serie.</summary>
    public IReadOnlyList<SerieFugaz> GenerarPartida(int cantidad, int rondas, Random azar)
    {
        if (rondas is < 1 or > MaximoRondas)
        {
            throw new ExcepcionDeDominio($"Una partida tiene entre 1 y {MaximoRondas} rondas.");
        }

        var partida = new List<SerieFugaz>(rondas);
        for (var ronda = 0; ronda < rondas; ronda++)
        {
            var serie = Generar(cantidad, azar);
            for (var i = 0; i < ReintentosAntiRepeticion && partida.Contains(serie); i++)
            {
                serie = Generar(cantidad, azar);
            }

            partida.Add(serie);
        }

        return partida;
    }
}
