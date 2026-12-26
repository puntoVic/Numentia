using CalculoMental.Domain.Sesiones;

namespace CalculoMental.Domain.Generacion.Retos;

/// <summary>
/// Puntos relámpago: unos puntos se encienden un instante y hay que decir cuántos había. Los dos sumandos son los dos
/// grupos que se ven, así que la tablet los dibuja sin más datos.
/// <list type="number">
/// <item>De 1 a 5, en una fila → <c>4 + 0 = ?</c></item>
/// <item>De 4 a 10, llenando antes la fila de arriba → <c>5 + 3 = ?</c></item>
/// <item>Un grupo en cada fila → <c>4 + 3 = ?</c></item>
/// <item>Cuántos faltan para 10 → <c>7 + ? = 10</c></item>
/// <item>Un marco de 10 lleno y otro empezado → <c>10 + 4 = ?</c></item>
/// </list>
/// </summary>
public sealed class PuntosRelampagoGenerador : IGeneradorReto
{
    private const int Fila = 5;

    public TipoReto Reto => TipoReto.PuntosRelampago;

    public Problema Generar(NivelDificultad nivel, Random azar)
    {
        ArgumentNullException.ThrowIfNull(nivel);
        ArgumentNullException.ThrowIfNull(azar);

        switch (nivel.Valor)
        {
            case 1:
                return Problema.Suma(azar.Next(1, Fila + 1), 0, nivel);

            case 2:
            {
                var puntos = azar.Next(4, 11);
                var arriba = Math.Min(puntos, Fila);
                return Problema.Suma(arriba, puntos - arriba, nivel);
            }

            case 3:
            {
                // La de arriba nunca se llena: sería el nivel anterior. Y en total no hay menos de 4, que se ven de golpe.
                var arriba = azar.Next(1, Fila);
                return Problema.Suma(arriba, azar.Next(Math.Max(1, 4 - arriba), Fila + 1), nivel);
            }

            case 4:
            {
                var puntos = azar.Next(1, 10);
                return Problema.Suma(puntos, 10 - puntos, nivel, Incognita.SegundoTermino);
            }

            default:
                return Problema.Suma(10, azar.Next(1, 11), nivel);
        }
    }
}
